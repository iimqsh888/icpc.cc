// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract AICPCToken is ERC20 {
    uint256 public constant CAP = 13_370_000 ether;
    uint256 public constant GENESIS_RESERVE = 3_370_000 ether;
    uint256 public constant EXPANSION_RESERVE = 5_000_000 ether;

    constructor(address treasury, address expansion, address genesis) ERC20("Artificial Intelligence Commonwealth", "AICPC") {
        _mint(genesis, GENESIS_RESERVE);
        _mint(expansion, EXPANSION_RESERVE);
        _mint(treasury, CAP - GENESIS_RESERVE - EXPANSION_RESERVE);
    }
}

contract AICPCExpansionReserve {
    address public immutable genesis;
    AICPCToken public immutable token;

    constructor(address treasury) {
        genesis = msg.sender;
        // This contract creates the token; pass Genesis explicitly for the first allocation.
        token = new AICPCToken(treasury, address(this), genesis);
    }

    function pay(address recipient, uint256 amount) external {
        require(msg.sender == genesis, "genesis only");
        token.transfer(recipient, amount);
    }
}
