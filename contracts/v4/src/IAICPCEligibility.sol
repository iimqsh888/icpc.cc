// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IAICPCEligibility {
    function eligibilityOf(address account) external view returns (bool eligible);
}
