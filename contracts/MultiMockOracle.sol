// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract MultiMockOracle {
    mapping(bytes32 => int256) private prices;
    address public owner;

    event PricesUpdated(uint256 count);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function setPrices(bytes32[] calldata symbols, int256[] calldata values) external onlyOwner {
        require(symbols.length == values.length, "length mismatch");
        for (uint256 i = 0; i < symbols.length; i++) {
            prices[symbols[i]] = values[i];
        }
        emit PricesUpdated(symbols.length);
    }

    function getPriceOf(bytes32 symbol) external view returns (int256) {
        return prices[symbol];
    }
}
