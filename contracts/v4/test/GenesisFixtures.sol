// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IAICPCEligibility} from "../src/IAICPCEligibility.sol";
import {AICPCToken} from "../src/AICPCToken.sol";

interface IGenesisActions {
    function claimFree() external;
    function mintIdentity(uint8 avatar) external payable;
}

interface IVoting { function vote(uint256 id, bool support) external; }

contract TestParticipant {
    function vote(IVoting gov, uint256 id) external { gov.vote(id, true); }
    constructor(MockNFTCollection registry, IGenesisActions genesis, uint8 avatar, bool paid) payable {
        registry.setBalance(address(this), 1);
        if (paid) genesis.mintIdentity{value: msg.value}(avatar);
        else genesis.claimFree();
    }
}
contract PoolFiller {
    TestParticipant[] public members;
    function voteBatch(IVoting gov, uint256 id,uint256 offset,uint256 count) external {
        for(uint256 i=offset;i<offset+count;++i) members[i].vote(gov,id);
    }
    function fill(MockNFTCollection registry, IGenesisActions genesis, uint256 start, uint256 count, bool paid) external payable {
        uint256 price = paid ? 0.03 ether : 0;
        require(msg.value == count * price);
        for (uint256 i = start; i < start + count; ++i) {
            TestParticipant member = new TestParticipant{value: price}(registry, genesis, uint8(i % 19), paid);
            if (paid) members.push(member);
        }
    }
}

contract MockNFTCollection {
    mapping(address => uint256) public balanceOf;
    function setBalance(address holder, uint256 balance) external { balanceOf[holder] = balance; }
}
