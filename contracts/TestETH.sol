// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract TestETH is ERC20 {
    constructor() ERC20("Test ETH", "tETH") {
        _mint(msg.sender, 1000 * 10 ** decimals());
    }

    function mint(address to, uint256 amount) external {
        require(amount <= 10 * 10 ** decimals(), "max 10 tETH per mint");
        _mint(to, amount);
    }
}
