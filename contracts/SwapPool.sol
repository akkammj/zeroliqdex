// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

contract SwapPool {
    using SafeERC20 for IERC20;

    IERC20 public immutable tokenA;
    IERC20 public immutable tokenB;

    uint256 public reserveA;
    uint256 public reserveB;

    uint256 public totalShares;
    mapping(address => uint256) public shares;

    address public owner;
    address public feeRecipient;
    uint256 public feeRate = 30;
    uint256 public constant FEE_SCALE = 10000;

    event LiquidityAdded(address indexed provider, uint256 amountA, uint256 amountB, uint256 sharesMinted);
    event LiquidityRemoved(address indexed provider, uint256 amountA, uint256 amountB, uint256 sharesBurned);
    event Swapped(address indexed user, address tokenIn, uint256 amountIn, uint256 amountOut);
    event FeeRateChanged(uint256 newFeeRate);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    constructor(address _tokenA, address _tokenB) {
        tokenA = IERC20(_tokenA);
        tokenB = IERC20(_tokenB);
        owner = msg.sender;
        feeRecipient = msg.sender;
    }

    function setFeeRate(uint256 _feeRate) external onlyOwner {
        require(_feeRate <= 200, "fee too high");
        feeRate = _feeRate;
        emit FeeRateChanged(_feeRate);
    }

    function setFeeRecipient(address _feeRecipient) external onlyOwner {
        require(_feeRecipient != address(0), "invalid address");
        feeRecipient = _feeRecipient;
    }

    function addLiquidity(uint256 amountA, uint256 amountB) external returns (uint256 mintedShares) {
        require(amountA > 0 && amountB > 0, "amounts must be > 0");

        if (totalShares == 0) {
            mintedShares = _sqrt(amountA * amountB);
        } else {
            uint256 sharesFromA = amountA * totalShares / reserveA;
            uint256 sharesFromB = amountB * totalShares / reserveB;
            mintedShares = sharesFromA < sharesFromB ? sharesFromA : sharesFromB;
        }
        require(mintedShares > 0, "insufficient liquidity minted");

        tokenA.safeTransferFrom(msg.sender, address(this), amountA);
        tokenB.safeTransferFrom(msg.sender, address(this), amountB);

        reserveA += amountA;
        reserveB += amountB;
        shares[msg.sender] += mintedShares;
        totalShares += mintedShares;

        emit LiquidityAdded(msg.sender, amountA, amountB, mintedShares);
    }

    function removeLiquidity(uint256 sharesToBurn) external returns (uint256 amountA, uint256 amountB) {
        require(sharesToBurn > 0, "shares must be > 0");
        require(shares[msg.sender] >= sharesToBurn, "insufficient shares");

        amountA = sharesToBurn * reserveA / totalShares;
        amountB = sharesToBurn * reserveB / totalShares;

        shares[msg.sender] -= sharesToBurn;
        totalShares -= sharesToBurn;
        reserveA -= amountA;
        reserveB -= amountB;

        tokenA.safeTransfer(msg.sender, amountA);
        tokenB.safeTransfer(msg.sender, amountB);

        emit LiquidityRemoved(msg.sender, amountA, amountB, sharesToBurn);
    }

    function getAmountOut(uint256 amountIn, bool inputIsA) public view returns (uint256 amountOut) {
        require(amountIn > 0, "amount must be > 0");
        require(reserveA > 0 && reserveB > 0, "no liquidity");

        uint256 amountInAfterFee = amountIn * (FEE_SCALE - feeRate) / FEE_SCALE;

        if (inputIsA) {
            amountOut = reserveB * amountInAfterFee / (reserveA + amountInAfterFee);
        } else {
            amountOut = reserveA * amountInAfterFee / (reserveB + amountInAfterFee);
        }
    }

    function swap(uint256 amountIn, bool inputIsA, uint256 minAmountOut) external returns (uint256 amountOut) {
        require(amountIn > 0, "amount must be > 0");

        uint256 fee = amountIn * feeRate / FEE_SCALE;
        uint256 amountInAfterFee = amountIn - fee;

        if (inputIsA) {
            amountOut = reserveB * amountInAfterFee / (reserveA + amountInAfterFee);
            require(amountOut >= minAmountOut, "slippage too high");
            require(amountOut < reserveB, "insufficient reserve");

            tokenA.safeTransferFrom(msg.sender, address(this), amountIn);
            if (fee > 0) {
                tokenA.safeTransfer(feeRecipient, fee);
            }
            reserveA += amountInAfterFee;
            reserveB -= amountOut;
            tokenB.safeTransfer(msg.sender, amountOut);
        } else {
            amountOut = reserveA * amountInAfterFee / (reserveB + amountInAfterFee);
            require(amountOut >= minAmountOut, "slippage too high");
            require(amountOut < reserveA, "insufficient reserve");

            tokenB.safeTransferFrom(msg.sender, address(this), amountIn);
            if (fee > 0) {
                tokenB.safeTransfer(feeRecipient, fee);
            }
            reserveB += amountInAfterFee;
            reserveA -= amountOut;
            tokenA.safeTransfer(msg.sender, amountOut);
        }

        emit Swapped(msg.sender, inputIsA ? address(tokenA) : address(tokenB), amountIn, amountOut);
    }

    function _sqrt(uint256 x) internal pure returns (uint256 y) {
        if (x == 0) return 0;
        uint256 z = (x + 1) / 2;
        y = x;
        while (z < y) {
            y = z;
            z = (x / z + z) / 2;
        }
    }
}
