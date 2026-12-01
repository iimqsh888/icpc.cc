// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "../src/AICPCGenesis.sol";

interface Vm { function deal(address,uint256) external; function prank(address) external; }
contract Fixture is INFTBalance {
    mapping(address=>uint256) public balanceOf;
    function qualify(address a) external { balanceOf[a]=1; }
}
contract PhaseHarness is AICPCGenesis {
    constructor(Fixture f,address payable t) AICPCGenesis(f,t,address(f),address(f)) {}
    function seedBoundary(uint256 minted,uint256 expanded) external {
        identitiesMinted=minted; expansionMints=expanded;
    }
}
contract EconomyTest {
    Vm constant vm=Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    Fixture ids;
    PhaseHarness g;
    address referrer=address(0x123);
    receive() external payable {}
    function setUp() public {
        ids=new Fixture(); g=new PhaseHarness(ids,payable(address(this)));
        vm.deal(address(this),100 ether);
    }
    function mint(address user,uint8 p,address ref,uint256 price) private {
        ids.qualify(user); vm.deal(user,price); vm.prank(user);
        g.mintIdentity{value:price}(p,5,ref);
    }
    function testBudgetAndReferralCap() public {
        require(g.token().totalSupply()==13_370_000 ether);
        mint(referrer,1,address(0),0.03 ether);
        for(uint160 i=1;i<=11;++i) mint(address(1000+i),1,referrer,0.03 ether);
        require(g.referrals(1,referrer)==10 && g.bnbCredit(referrer)==0.03 ether);
        require(g.tokenCredit(referrer)==1000 ether);
        require(g.tokenCredit(g.OPERATIONS())==1200 ether && g.bnbCredit(g.OPERATIONS())==0.036 ether);
        vm.prank(referrer); g.withdrawCredit(payable(referrer));
        require(g.token().balanceOf(referrer)==2000 ether && g.bnbCredit(referrer)==0);
    }
    function testExpansionMatchAndIndependentFreePool() public {
        mint(referrer,1,address(0),0.03 ether);
        g.seedBoundary(1558,0);
        g.fundExpansion{value:11.1 ether}(address(this),block.timestamp+1 days);
        for(uint160 i=1;i<=100;++i) mint(address(2000+i),2,referrer,0.1 ether);
        require(g.referrals(2,referrer)==10);
        require(g.poolBNB()==20.09 ether);
        vm.prank(referrer); g.claimFree();
        require(g.claimed(referrer));
    }
    function testGovernanceOnly() public {
        g.seedBoundary(5558,4000);
        mint(referrer,3,address(0),0.001 ether);
        require(g.bnbCredit(g.OPERATIONS())==0.0001 ether && g.totalTokenCredit()==0);
        require(g.token().balanceOf(referrer)==0 && g.memberId(referrer)!=0);
        vm.deal(referrer,0.001 ether); vm.prank(referrer);
        (bool ok,)=address(g).call{value:0.001 ether}(abi.encodeCall(g.mintIdentity,(3,5,address(0))));
        require(!ok);
    }
}