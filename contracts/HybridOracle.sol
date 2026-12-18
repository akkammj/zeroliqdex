// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {AggregatorV3Interface} from "@chainlink/src/v0.8/shared/interfaces/AggregatorV3Interface.sol";

interface IFallbackOracle {
    function getPrice() external view returns (int256);
}

contract HybridOracle {
    AggregatorV3Interface public immutable priceFeed;
    IFallbackOracle public immutable fallbackOracle;
    uint256 public maxStaleness;
    address public owner;

    event MaxStalenessChanged(uint256 oldValue, uint256 newValue);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    constructor(address _priceFeed, address _fallbackOracle, uint256 _maxStaleness) {
        priceFeed = AggregatorV3Interface(_priceFeed);
        fallbackOracle = IFallbackOracle(_fallbackOracle);
        maxStaleness = _maxStaleness;
        owner = msg.sender;
    }

    function setMaxStaleness(uint256 _v) external onlyOwner {
        emit MaxStalenessChanged(maxStaleness, _v);
        maxStaleness = _v;
    }

    function isChainlinkFresh() public view returns (bool) {
        try priceFeed.latestRoundData() returns (
            uint80 roundId,
            int256 answer,
            uint256,
            uint256 updatedAt,
            uint80 answeredInRound
        ) {
            if (answer <= 0) return false;
            if (updatedAt == 0) return false;
            if (answeredInRound < roundId) return false;
            if (block.timestamp - updatedAt > maxStaleness) return false;
            return true;
        } catch {
            return false;
        }
    }

    function getPrice() external view returns (int256) {
        if (isChainlinkFresh()) {
            (, int256 answer, , , ) = priceFeed.latestRoundData();
            return answer;
        }
        int256 fb = fallbackOracle.getPrice();
        require(fb > 0, "no valid price");
        return fb;
    }
}
