// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "./Economy.t.sol";
import "../src/AICPCAssembly.sol";
contract Wrapper {
 mapping(address=>uint) public balanceOf;
 function deposit() external payable {balanceOf[msg.sender]+=msg.value;}
 function transfer(address to,uint n) external returns(bool){balanceOf[msg.sender]-=n;balanceOf[to]+=n;return true;}
}
contract Pair {
 uint public totalSupply;
 mapping(address=>uint) public balanceOf;
 function mint(address to) external returns(uint){require(totalSupply==0);totalSupply=123;balanceOf[to]=123;return 123;}
}
contract Factory {
 address public pair;
 function getPair(address,address) external view returns(address){return pair;}
 function createPair(address,address) external returns(address){require(pair==address(0));pair=address(new Pair());return pair;}
}
contract Member {
 address immutable controller;
 constructor(Fixture ids,AICPCGenesis g,uint8 phase,address ref) payable {
 controller=msg.sender;ids.qualify(address(this));g.mintIdentity{value:msg.value}(phase,5,ref);
 }
 function ballot(AICPCAssembly a,uint id) external {require(msg.sender==controller);a.vote(id,true);}
}
contract Batch {
 Member[] public members;
 function join(uint n,Fixture ids,AICPCGenesis g,uint8 phase,address ref) external payable {
 for(uint i;i<n;i++)members.push(new Member{value:msg.value/n}(ids,g,phase,ref));
 }
 function vote(AICPCAssembly a,uint id,uint offset,uint n) external {for(uint i;i<n;i++)members[offset+i].ballot(a,id);}
}
