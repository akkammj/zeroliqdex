// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {AggregatorV3Interface} from "@chainlink/src/v0.8/shared/interfaces/AggregatorV3Interface.sol";

contract ChainlinkOracle {
    AggregatorV3Interface public immutable priceFeed;
    uint256 public maxStaleness;

    constructor(address _priceFeed, uint256 _maxStaleness) {
        priceFeed = AggregatorV3Interface(_priceFeed);
        maxStaleness = _maxStaleness;
    }

    function getPrice() external view returns (int256) {
        (
            uint80 roundId,
            int256 answer,
            ,
            uint256 updatedAt,
            uint80 answeredInRound
        ) = priceFeed.latestRoundData();

        require(answer > 0, "invalid price");
        require(updatedAt > 0, "round not complete");
        require(answeredInRound >= roundId, "stale price");
        require(block.timestamp - updatedAt <= maxStaleness, "price too old");

        return answer;
    }
}
