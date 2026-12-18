// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract MockOracle {
    int256 private price;

    event PriceUpdated(int256 newPrice);

    constructor(int256 _initialPrice) {
        price = _initialPrice;
    }

    function setPrice(int256 _newPrice) external {
        price = _newPrice;
        emit PriceUpdated(_newPrice);
    }

    function getPrice() external view returns (int256) {
        return price;
    }
}
