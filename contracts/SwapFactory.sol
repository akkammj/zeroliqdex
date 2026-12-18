// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {SwapPool} from "./SwapPool.sol";

contract SwapFactory {
    address public owner;
    address[] public allPools;
    mapping(address => mapping(address => address)) public getPool;

    event PoolCreated(address indexed tokenA, address indexed tokenB, address pool, uint256 poolIndex);

    constructor() {
        owner = msg.sender;
    }

    function _sortTokens(address tokenA, address tokenB) internal pure returns (address token0, address token1) {
        require(tokenA != tokenB, "identical tokens");
        (token0, token1) = tokenA < tokenB ? (tokenA, tokenB) : (tokenB, tokenA);
        require(token0 != address(0), "zero address");
    }

    function createPool(address tokenA, address tokenB) external returns (address pool) {
        (address token0, address token1) = _sortTokens(tokenA, tokenB);
        require(getPool[token0][token1] == address(0), "pool exists");

        pool = address(new SwapPool(token0, token1));
        getPool[token0][token1] = pool;
        getPool[token1][token0] = pool;
        allPools.push(pool);

        emit PoolCreated(token0, token1, pool, allPools.length - 1);
    }

    function allPoolsLength() external view returns (uint256) {
        return allPools.length;
    }

    function getAllPools() external view returns (address[] memory) {
        return allPools;
    }
}
