// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface IOracle {
    function getPrice() external view returns (int256);
}

interface IMultiOracle {
    function getPriceOf(bytes32 symbol) external view returns (int256);
}

contract PerpEngineV2 {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;

    address public owner;
    address public feeRecipient;
    uint256 public maxLeverage = 20;
    uint256 public feeRate = 10;
    uint256 public constant FEE_SCALE = 10000;

    uint256 public totalLiquidity;
    uint256 public totalShares;
    mapping(address => uint256) public shares;

    uint256 public maxFundingRate = 10;
    uint256 public fundingInterval = 8 hours;

    uint256 public constant FUNDING_SCALE = 1000;
    uint256 public constant PERCENT_SCALE = 10000;

    struct Market {
        address oracle;
        bytes32 symbol;
        bool active;
        uint256 longOpenInterest;
        uint256 shortOpenInterest;
        int256 cumulativeFundingRate;
        uint256 lastFundingTime;
    }

    uint256 public marketCount;
    mapping(uint256 => Market) public markets;

    struct Position {
        uint256 collateral;
        uint256 size;
        uint256 entryPrice;
        int256 entryFunding;
        bool isLong;
        bool isOpen;
    }

    struct TakeProfit {
        uint256 price;
        uint256 sizePercent;
        uint256 newStopLoss;
        bool triggered;
    }

    mapping(address => mapping(uint256 => Position)) public positions;
    mapping(address => mapping(uint256 => TakeProfit[])) public takeProfits;
    mapping(address => mapping(uint256 => uint256)) public stopLossPrice;

    event MarketAdded(uint256 indexed marketId, address oracle);
    event PositionOpened(address indexed user, uint256 indexed marketId, uint256 collateral, uint256 leverage, bool isLong, uint256 entryPrice);
    event PositionClosed(address indexed user, uint256 indexed marketId, uint256 exitPrice, uint256 payout);
    event PositionLiquidated(address indexed user, uint256 indexed marketId, address indexed liquidator, uint256 exitPrice);
    event MaxLeverageChanged(uint256 newMaxLeverage);
    event LiquidityAdded(address indexed provider, uint256 amount, uint256 sharesMinted);
    event LiquidityRemoved(address indexed provider, uint256 amount, uint256 sharesBurned);
    event FundingUpdated(uint256 indexed marketId, int256 fundingDelta, int256 cumulativeFundingRate);
    event TakeProfitsSet(address indexed user, uint256 indexed marketId, uint256 count);
    event StopLossSet(address indexed user, uint256 indexed marketId, uint256 price);
    event TakeProfitTriggered(address indexed user, uint256 indexed marketId, uint256 index, uint256 exitPrice, uint256 sizeClosed, uint256 payout);
    event StopLossTriggered(address indexed user, uint256 indexed marketId, uint256 exitPrice, uint256 payout);
    event TpSlCleared(address indexed user, uint256 indexed marketId);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    constructor(address _token, address _initialOracle) {
        token = IERC20(_token);
        owner = msg.sender;
        feeRecipient = msg.sender;
        _addMarket(_initialOracle);
    }

    function setFeeRate(uint256 _feeRate) external onlyOwner {
        require(_feeRate <= 500, "fee too high");
        feeRate = _feeRate;
    }

    function setFeeRecipient(address _feeRecipient) external onlyOwner {
        require(_feeRecipient != address(0), "invalid address");
        feeRecipient = _feeRecipient;
    }

    function _takeFee(uint256 amount) internal returns (uint256 net) {
        if (feeRate == 0 || amount == 0) {
            return amount;
        }
        uint256 fee = amount * feeRate / FEE_SCALE;
        if (fee > 0) {
            token.safeTransfer(feeRecipient, fee);
        }
        return amount - fee;
    }

    function _addMarket(address _oracle) internal returns (uint256 marketId) {
        marketId = marketCount;
        markets[marketId] = Market({
            oracle: _oracle,
            symbol: bytes32(0),
            active: true,
            longOpenInterest: 0,
            shortOpenInterest: 0,
            cumulativeFundingRate: 0,
            lastFundingTime: block.timestamp
        });
        marketCount++;
        emit MarketAdded(marketId, _oracle);
    }

    function addMarket(address _oracle) external onlyOwner returns (uint256 marketId) {
        marketId = _addMarket(_oracle);
    }

    function addMarkets(address _oracle, bytes32[] calldata _symbols)
        external
        onlyOwner
        returns (uint256 firstMarketId)
    {
        require(_oracle != address(0), "zero oracle");
        require(_symbols.length > 0, "empty list");
        firstMarketId = marketCount;
        for (uint256 i = 0; i < _symbols.length; i++) {
            uint256 id = _addMarket(_oracle);
            markets[id].symbol = _symbols[i];
        }
    }

    function setMarketOracle(uint256 marketId, address _oracle, bytes32 _symbol) external onlyOwner {
        require(marketId < marketCount, "invalid market");
        require(_oracle != address(0), "zero oracle");
        markets[marketId].oracle = _oracle;
        markets[marketId].symbol = _symbol;
    }

    function marketSymbol(uint256 marketId) external view returns (bytes32) {
        require(marketId < marketCount, "invalid market");
        return markets[marketId].symbol;
    }

    function setMarketActive(uint256 marketId, bool active) external onlyOwner {
        require(marketId < marketCount, "invalid market");
        markets[marketId].active = active;
    }

    function setMaxLeverage(uint256 _maxLeverage) external onlyOwner {
        require(_maxLeverage > 0, "leverage must be > 0");
        maxLeverage = _maxLeverage;
        emit MaxLeverageChanged(_maxLeverage);
    }

    function setMaxFundingRate(uint256 _maxFundingRate) external onlyOwner {
        maxFundingRate = _maxFundingRate;
    }

    function setFundingInterval(uint256 _fundingInterval) external onlyOwner {
        require(_fundingInterval > 0, "interval must be > 0");
        fundingInterval = _fundingInterval;
    }

    function addLiquidity(uint256 amount) external {
        require(amount > 0, "amount must be > 0");

        uint256 sharesToMint;
        if (totalShares == 0 || totalLiquidity == 0) {
            sharesToMint = amount;
        } else {
            sharesToMint = amount * totalShares / totalLiquidity;
        }

        token.safeTransferFrom(msg.sender, address(this), amount);
        shares[msg.sender] += sharesToMint;
        totalShares += sharesToMint;
        totalLiquidity += amount;

        emit LiquidityAdded(msg.sender, amount, sharesToMint);
    }

    function removeLiquidity(uint256 sharesToBurn) external {
        require(sharesToBurn > 0, "shares must be > 0");
        require(shares[msg.sender] >= sharesToBurn, "insufficient shares");

        uint256 amount = sharesToBurn * totalLiquidity / totalShares;
        require(totalLiquidity >= amount, "insufficient pool");

        shares[msg.sender] -= sharesToBurn;
        totalShares -= sharesToBurn;
        totalLiquidity -= amount;

        token.safeTransfer(msg.sender, amount);

        emit LiquidityRemoved(msg.sender, amount, sharesToBurn);
    }

    function getFundingRate(uint256 marketId) public view returns (int256) {
        Market storage m = markets[marketId];
        uint256 totalOI = m.longOpenInterest + m.shortOpenInterest;
        if (totalOI == 0) {
            return 0;
        }

        if (m.longOpenInterest >= m.shortOpenInterest) {
            uint256 imbalance = m.longOpenInterest - m.shortOpenInterest;
            uint256 rate = imbalance * maxFundingRate / totalOI;
            return int256(rate);
        } else {
            uint256 imbalance = m.shortOpenInterest - m.longOpenInterest;
            uint256 rate = imbalance * maxFundingRate / totalOI;
            return -int256(rate);
        }
    }

    function updateFunding(uint256 marketId) public {
        Market storage m = markets[marketId];
        uint256 elapsed = block.timestamp - m.lastFundingTime;
        if (elapsed == 0) {
            return;
        }

        int256 currentRate = getFundingRate(marketId);
        int256 fundingDelta = currentRate * int256(elapsed) / int256(fundingInterval);

        m.cumulativeFundingRate += fundingDelta;
        m.lastFundingTime = block.timestamp;

        emit FundingUpdated(marketId, fundingDelta, m.cumulativeFundingRate);
    }

    function _getPrice(uint256 marketId) internal view returns (uint256) {
        require(markets[marketId].active, "market not active");
        bytes32 sym = markets[marketId].symbol;
        int256 rawPrice = sym == bytes32(0)
            ? IOracle(markets[marketId].oracle).getPrice()
            : IMultiOracle(markets[marketId].oracle).getPriceOf(sym);
        require(rawPrice > 0, "invalid price");
        return uint256(rawPrice);
    }

    function _computePnl(Position memory pos, uint256 currentPrice) internal pure returns (int256) {
        if (pos.isLong) {
            return int256(pos.size) * (int256(currentPrice) - int256(pos.entryPrice)) / int256(pos.entryPrice);
        } else {
            return int256(pos.size) * (int256(pos.entryPrice) - int256(currentPrice)) / int256(pos.entryPrice);
        }
    }

    function _computeFunding(Position memory pos, uint256 marketId) internal view returns (int256) {
        int256 fundingDiff = markets[marketId].cumulativeFundingRate - pos.entryFunding;
        int256 fundingCost = int256(pos.size) * fundingDiff / int256(FUNDING_SCALE);
        if (pos.isLong) {
            return -fundingCost;
        } else {
            return fundingCost;
        }
    }

    function openPosition(uint256 marketId, uint256 collateral, uint256 leverage, bool isLong) external {
        require(marketId < marketCount && markets[marketId].active, "invalid market");
        require(collateral > 0, "collateral must be > 0");
        require(leverage > 0 && leverage <= maxLeverage, "invalid leverage");
        require(!positions[msg.sender][marketId].isOpen, "position already open");

        updateFunding(marketId);

        token.safeTransferFrom(msg.sender, address(this), collateral);
        uint256 netCollateral = _takeFee(collateral);

        uint256 price = _getPrice(marketId);
        uint256 size = netCollateral * leverage;

        positions[msg.sender][marketId] = Position({
            collateral: netCollateral,
            size: size,
            entryPrice: price,
            entryFunding: markets[marketId].cumulativeFundingRate,
            isLong: isLong,
            isOpen: true
        });

        if (isLong) {
            markets[marketId].longOpenInterest += size;
        } else {
            markets[marketId].shortOpenInterest += size;
        }

        emit PositionOpened(msg.sender, marketId, collateral, leverage, isLong, price);
    }

    function setTakeProfits(
        uint256 marketId,
        uint256[] calldata prices,
        uint256[] calldata sizePercents,
        uint256[] calldata newStopLosses
    ) external {
        require(positions[msg.sender][marketId].isOpen, "no open position");
        require(
            prices.length == sizePercents.length && prices.length == newStopLosses.length,
            "length mismatch"
        );

        delete takeProfits[msg.sender][marketId];

        uint256 totalPercent;
        for (uint256 i = 0; i < prices.length; i++) {
            require(sizePercents[i] > 0 && sizePercents[i] <= PERCENT_SCALE, "invalid percent");
            totalPercent += sizePercents[i];
            require(totalPercent <= PERCENT_SCALE, "percents exceed 100%");
            takeProfits[msg.sender][marketId].push(TakeProfit({
                price: prices[i],
                sizePercent: sizePercents[i],
                newStopLoss: newStopLosses[i],
                triggered: false
            }));
        }

        emit TakeProfitsSet(msg.sender, marketId, prices.length);
    }

    function setStopLoss(uint256 marketId, uint256 price) external {
        require(positions[msg.sender][marketId].isOpen, "no open position");
        stopLossPrice[msg.sender][marketId] = price;
        emit StopLossSet(msg.sender, marketId, price);
    }

    function clearTpSl(uint256 marketId) external {
        delete takeProfits[msg.sender][marketId];
        stopLossPrice[msg.sender][marketId] = 0;
        emit TpSlCleared(msg.sender, marketId);
    }

    function getTakeProfits(address user, uint256 marketId) external view returns (TakeProfit[] memory) {
        return takeProfits[user][marketId];
    }

    function _settle(address user, uint256 marketId, uint256 sizeToClose, uint256 exitPrice) internal returns (uint256 payout) {
        Position storage pos = positions[user][marketId];
        uint256 originalSize = pos.size;
        require(sizeToClose > 0 && sizeToClose <= originalSize, "invalid size");

        uint256 collateralPortion = pos.collateral * sizeToClose / originalSize;

        Position memory tempPos = Position({
            collateral: collateralPortion,
            size: sizeToClose,
            entryPrice: pos.entryPrice,
            entryFunding: pos.entryFunding,
            isLong: pos.isLong,
            isOpen: true
        });

        int256 pnl = _computePnl(tempPos, exitPrice);
        int256 funding = _computeFunding(tempPos, marketId);
        int256 netPnl = pnl + funding;

        int256 payoutSigned = int256(collateralPortion) + netPnl;
        if (payoutSigned < 0) {
            payoutSigned = 0;
        }
        payout = uint256(payoutSigned);

        if (netPnl >= 0) {
            uint256 gain = uint256(netPnl);
            require(totalLiquidity >= gain, "insufficient liquidity");
            totalLiquidity -= gain;
        } else {
            uint256 deduction = uint256(-netPnl);
            if (deduction >= collateralPortion) {
                totalLiquidity += collateralPortion;
            } else {
                totalLiquidity += deduction;
            }
        }

        if (pos.isLong) {
            markets[marketId].longOpenInterest -= sizeToClose;
        } else {
            markets[marketId].shortOpenInterest -= sizeToClose;
        }

        pos.size -= sizeToClose;
        pos.collateral -= collateralPortion;

        if (pos.size == 0) {
            delete positions[user][marketId];
            delete takeProfits[user][marketId];
            stopLossPrice[user][marketId] = 0;
        }

        if (payout > 0) {
            uint256 netPayout = _takeFee(payout);
            token.safeTransfer(user, netPayout);
            payout = netPayout;
        }

        return payout;
    }

    struct LimitOrder {
        uint256 collateral;
        uint256 leverage;
        bool isLong;
        uint256 triggerPrice;
        bool active;
    }

    mapping(address => mapping(uint256 => LimitOrder[])) public limitOrders;

    event LimitOrderPlaced(address indexed user, uint256 indexed marketId, uint256 index, uint256 collateral, uint256 leverage, bool isLong, uint256 triggerPrice);
    event LimitOrderCancelled(address indexed user, uint256 indexed marketId, uint256 index);
    event LimitOrderExecuted(address indexed user, uint256 indexed marketId, uint256 index, uint256 entryPrice);

    function placeLimitOrder(uint256 marketId, uint256 collateral, uint256 leverage, bool isLong, uint256 triggerPrice) external {
        require(marketId < marketCount && markets[marketId].active, "invalid market");
        require(collateral > 0, "collateral must be > 0");
        require(leverage > 0 && leverage <= maxLeverage, "invalid leverage");
        require(triggerPrice > 0, "invalid trigger price");
        require(!positions[msg.sender][marketId].isOpen, "position already open");

        token.safeTransferFrom(msg.sender, address(this), collateral);

        limitOrders[msg.sender][marketId].push(LimitOrder({
            collateral: collateral,
            leverage: leverage,
            isLong: isLong,
            triggerPrice: triggerPrice,
            active: true
        }));

        emit LimitOrderPlaced(msg.sender, marketId, limitOrders[msg.sender][marketId].length - 1, collateral, leverage, isLong, triggerPrice);
    }

    function cancelLimitOrder(uint256 marketId, uint256 index) external {
        LimitOrder storage ord = limitOrders[msg.sender][marketId][index];
        require(ord.active, "not active");
        ord.active = false;
        token.safeTransfer(msg.sender, ord.collateral);
        emit LimitOrderCancelled(msg.sender, marketId, index);
    }

    function getLimitOrders(address user, uint256 marketId) external view returns (LimitOrder[] memory) {
        return limitOrders[user][marketId];
    }

    function checkAndExecuteLimitOrders(address user, uint256 marketId) external {
        if (positions[user][marketId].isOpen) {
            return;
        }
        LimitOrder[] storage orders = limitOrders[user][marketId];
        uint256 price = _getPrice(marketId);
        for (uint256 i = 0; i < orders.length; i++) {
            if (!orders[i].active) {
                continue;
            }
            bool hit = orders[i].isLong ? price <= orders[i].triggerPrice : price >= orders[i].triggerPrice;
            if (hit) {
                orders[i].active = false;
                uint256 collateral = orders[i].collateral;
                uint256 leverage = orders[i].leverage;
                bool isLong = orders[i].isLong;

                updateFunding(marketId);
                uint256 size = collateral * leverage;

                positions[user][marketId] = Position({
                    collateral: collateral,
                    size: size,
                    entryPrice: price,
                    entryFunding: markets[marketId].cumulativeFundingRate,
                    isLong: isLong,
                    isOpen: true
                });

                if (isLong) {
                    markets[marketId].longOpenInterest += size;
                } else {
                    markets[marketId].shortOpenInterest += size;
                }

                emit PositionOpened(user, marketId, collateral, leverage, isLong, price);
                emit LimitOrderExecuted(user, marketId, i, price);
                return;
            }
        }
    }

    function closePosition(uint256 marketId) external {
        require(positions[msg.sender][marketId].isOpen, "no open position");
        updateFunding(marketId);
        uint256 exitPrice = _getPrice(marketId);
        uint256 sizeToClose = positions[msg.sender][marketId].size;
        uint256 payout = _settle(msg.sender, marketId, sizeToClose, exitPrice);
        emit PositionClosed(msg.sender, marketId, exitPrice, payout);
    }

    function checkAndExecute(address user, uint256 marketId) external {
        Position storage pos = positions[user][marketId];
        if (!pos.isOpen) {
            return;
        }

        updateFunding(marketId);
        uint256 price = _getPrice(marketId);

        uint256 sl = stopLossPrice[user][marketId];
        if (sl > 0) {
            bool slHit = pos.isLong ? price <= sl : price >= sl;
            if (slHit) {
                uint256 payout = _settle(user, marketId, pos.size, price);
                emit StopLossTriggered(user, marketId, price, payout);
                return;
            }
        }

        TakeProfit[] storage tps = takeProfits[user][marketId];
        for (uint256 i = 0; i < tps.length; i++) {
            if (tps[i].triggered) {
                continue;
            }
            bool tpHit = pos.isLong ? price >= tps[i].price : price <= tps[i].price;
            if (tpHit) {
                tps[i].triggered = true;
                uint256 closeSize = pos.size * tps[i].sizePercent / PERCENT_SCALE;
                if (closeSize > pos.size) {
                    closeSize = pos.size;
                }
                uint256 cachedNewStopLoss = tps[i].newStopLoss;
                uint256 payout = 0;
                if (closeSize > 0) {
                    payout = _settle(user, marketId, closeSize, price);
                }
                if (cachedNewStopLoss > 0 && positions[user][marketId].isOpen) {
                    stopLossPrice[user][marketId] = cachedNewStopLoss;
                    emit StopLossSet(user, marketId, tps[i].newStopLoss);
                }
                emit TakeProfitTriggered(user, marketId, i, price, closeSize, payout);
                return;
            }
        }
    }

    function isLiquidatable(address user, uint256 marketId) public view returns (bool) {
        Position memory pos = positions[user][marketId];
        if (!pos.isOpen) {
            return false;
        }
        uint256 currentPrice = _getPrice(marketId);
        int256 pnl = _computePnl(pos, currentPrice);
        int256 funding = _computeFunding(pos, marketId);
        return (int256(pos.collateral) + pnl + funding) <= 0;
    }

    function liquidate(address user, uint256 marketId) external {
        Position memory pos = positions[user][marketId];
        require(pos.isOpen, "no open position");

        updateFunding(marketId);

        uint256 currentPrice = _getPrice(marketId);
        int256 pnl = _computePnl(pos, currentPrice);
        int256 funding = _computeFunding(pos, marketId);
        require((int256(pos.collateral) + pnl + funding) <= 0, "not liquidatable");

        delete positions[user][marketId];
        delete takeProfits[user][marketId];
        stopLossPrice[user][marketId] = 0;
        if (pos.isLong) {
            markets[marketId].longOpenInterest -= pos.size;
        } else {
            markets[marketId].shortOpenInterest -= pos.size;
        }
        totalLiquidity += pos.collateral;

        emit PositionLiquidated(user, marketId, msg.sender, currentPrice);
    }
}
