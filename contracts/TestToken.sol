// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract TestToken is ERC20 {
    uint256 public maxMint;

    constructor(string memory name, string memory symbol, uint256 initialSupply, uint256 _maxMint) ERC20(name, symbol) {
        _mint(msg.sender, initialSupply * 10 ** decimals());
        maxMint = _maxMint;
    }

    function mint(address to, uint256 amount) external {
        require(amount <= maxMint * 10 ** decimals(), "exceeds max mint");
        _mint(to, amount);
    }
}
