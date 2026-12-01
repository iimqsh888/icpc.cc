// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract AICPCToken is ERC20 {
    uint256 public constant CAP = 13_370_000 ether;
    uint256 public constant PROGRAM_RESERVE = 8_370_000 ether;

    constructor(address treasury) ERC20("Artificial Intelligence Commonwealth", "AICPC") {
        _mint(msg.sender, PROGRAM_RESERVE);
        _mint(treasury, CAP - PROGRAM_RESERVE);
    }
}
