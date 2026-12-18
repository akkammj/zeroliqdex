// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {AggregatorV3Interface} from "@chainlink/src/v0.8/shared/interfaces/AggregatorV3Interface.sol";

interface IFallbackOracle {
    function getPriceOf(bytes32 symbol) external view returns (int256);
}

contract MultiOracle {
    struct Feed {
        address chainlinkFeed;
        address fallbackOracle;
        bool exists;
    }

    mapping(bytes32 => Feed) public feeds;
    bytes32[] public symbols;
    uint256 public maxStaleness;
    address public owner;

    event FeedSet(bytes32 indexed symbol, address chainlinkFeed, address fallbackOracle);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    constructor(uint256 _maxStaleness) {
        maxStaleness = _maxStaleness;
        owner = msg.sender;
    }

    function setMaxStaleness(uint256 _v) external onlyOwner {
        maxStaleness = _v;
    }

    function setFeeds(
        bytes32[] calldata _symbols,
        address[] calldata _chainlinkFeeds,
        address[] calldata _fallbacks
    ) external onlyOwner {
        require(_symbols.length == _chainlinkFeeds.length, "length mismatch");
        require(_symbols.length == _fallbacks.length, "length mismatch");
        for (uint256 i = 0; i < _symbols.length; i++) {
            if (!feeds[_symbols[i]].exists) {
                symbols.push(_symbols[i]);
            }
            feeds[_symbols[i]] = Feed({
                chainlinkFeed: _chainlinkFeeds[i],
                fallbackOracle: _fallbacks[i],
                exists: true
            });
            emit FeedSet(_symbols[i], _chainlinkFeeds[i], _fallbacks[i]);
        }
    }

    function symbolCount() external view returns (uint256) {
        return symbols.length;
    }

    function isFresh(bytes32 symbol) public view returns (bool) {
        Feed memory f = feeds[symbol];
        if (f.chainlinkFeed == address(0)) return false;
        try AggregatorV3Interface(f.chainlinkFeed).latestRoundData() returns (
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

    function getPriceOf(bytes32 symbol) public view returns (int256) {
        Feed memory f = feeds[symbol];
        require(f.exists, "unknown symbol");
        if (isFresh(symbol)) {
            (, int256 answer, , , ) = AggregatorV3Interface(f.chainlinkFeed).latestRoundData();
            return answer;
        }
        require(f.fallbackOracle != address(0), "no fallback");
        int256 fb = IFallbackOracle(f.fallbackOracle).getPriceOf(symbol);
        require(fb > 0, "no valid price");
        return fb;
    }
}
