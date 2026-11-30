// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice The immutable Assembly enforces voting and the post-vote execution delay.
contract AICPCTreasuryTimelock {
    address public immutable assemblyGovernor;
    error Unauthorized();
    constructor() { assemblyGovernor = msg.sender; }
    receive() external payable {}
    function execute(address target, uint256 value, bytes calldata data) external {
        if (msg.sender != assemblyGovernor) revert Unauthorized();
        (bool ok, bytes memory result) = target.call{value: value}(data);
        if (!ok) assembly ("memory-safe") { revert(add(result, 32), mload(result)) }
    }
}
