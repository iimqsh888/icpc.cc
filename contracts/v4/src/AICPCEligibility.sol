// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IAICPCEligibility} from "./IAICPCEligibility.sol";

interface INFTBalance {
    function balanceOf(address account) external view returns (uint256);
}

/// @notice Checks the official Agent ID balance for the participating wallet.
/// @dev The registry is selected once at deployment.
contract AICPCEligibility is IAICPCEligibility {
    INFTBalance public immutable agentRegistry;
    error InvalidConfiguration();

    constructor(INFTBalance registry) {
        if (address(registry).code.length == 0) revert InvalidConfiguration();
        agentRegistry = registry;
    }

    function eligibilityOf(address account) external view returns (bool) {
        return account != address(0) && agentRegistry.balanceOf(account) > 0;
    }
}
