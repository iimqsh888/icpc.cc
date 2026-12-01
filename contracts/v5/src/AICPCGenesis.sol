// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {AICPCIdentity} from "../../v4/src/AICPCIdentity.sol";
import {AICPCToken, AICPCExpansionReserve} from "./AICPCToken.sol";

interface INFTBalance { function balanceOf(address) external view returns(uint256); }
interface IFactory {
    function getPair(address,address) external view returns(address);
    function createPair(address,address) external returns(address);
}
interface IPair {
    function totalSupply() external view returns(uint256);
    function mint(address to) external returns(uint256);
}
interface IWrapped is INFTBalance {
    function deposit() external payable;
    function transfer(address,uint256) external returns(bool);
}

contract AICPCGenesis is ReentrancyGuard {
    address public constant OPERATIONS = address(bytes20(hex"bc7ec72f39dbc3e76b74b9466ff7d2f8d390885f"));
    uint256 public constant FREE_LIMIT = 15_000;
    uint256 public constant GENESIS_LIMIT = 1_558;
    uint256 public constant EXPANSION_LIMIT = 4_000;
    AICPCToken public immutable token;
    AICPCExpansionReserve public immutable expansionReserve;
    AICPCIdentity public immutable identity;
    INFTBalance public immutable registry;
    IFactory public immutable factory;
    IWrapped public immutable wrapped;
    address payable public immutable treasury;
    uint256 public freeClaimed;
    uint256 public identitiesMinted;
    uint256 public expansionMints;
    mapping(address=>bool) public claimed;
    mapping(address=>uint256) public memberId;
    mapping(uint8=>mapping(address=>uint256)) public referrals;
    mapping(address=>uint256) public bnbCredit;
    mapping(address=>uint256) public tokenCredit;
    uint256 public totalTokenCredit;
    uint256 public poolBNB;
    address public poolOperator;
    uint256 public poolDeadline;
    bool public poolSettled;
    bool public reservesReleased;

    event Joined(address indexed wallet,uint256 indexed id,uint8 phase,address rewardedReferrer);
    event FreeClaimed(address indexed wallet);
    event Credit(address indexed wallet,uint256 bnb,uint256 tokens);
    event PoolSettled(address indexed pair,uint256 liquidity);

    constructor(INFTBalance ids,address payable vault,address dex,address wbnb) {
        require(address(ids).code.length>0 && vault!=address(0) && dex.code.length>0 && wbnb.code.length>0,"configuration");
        registry=ids; treasury=vault; factory=IFactory(dex); wrapped=IWrapped(wbnb);
        expansionReserve=new AICPCExpansionReserve(vault);
        token=expansionReserve.token(); identity=new AICPCIdentity();
    }
    function genesisClosed() public view returns(bool){return identitiesMinted>=GENESIS_LIMIT;}
    function phase() public view returns(uint8){
        if(!genesisClosed()) return 1;
        return expansionMints<EXPANSION_LIMIT ? 2 : 3;
    }
    function claimFree() external nonReentrant {
        require(!claimed[msg.sender] && freeClaimed<FREE_LIMIT && registry.balanceOf(msg.sender)>0,"unavailable");
        claimed[msg.sender]=true; ++freeClaimed;
        token.transfer(msg.sender,100 ether);
        emit FreeClaimed(msg.sender);
    }
    function _credit(address who,uint256 bnb,uint256 tokens) private {
        bnbCredit[who]+=bnb; tokenCredit[who]+=tokens; totalTokenCredit+=tokens;
        emit Credit(who,bnb,tokens);
    }
    function mintIdentity(uint8 expectedPhase,uint8 avatar,address inviter) external payable nonReentrant {
        uint8 p=phase();
        require(p==expectedPhase && memberId[msg.sender]==0 && registry.balanceOf(msg.sender)>0,"ineligible");
        uint256 price=p==1 ? 0.03 ether : p==2 ? 0.1 ether : 0.001 ether;
        require(msg.value==price,"payment");
        if(p==2) require(poolDeadline!=0,"expansion not funded");
        uint256 remainder=price-price/10;
        _credit(OPERATIONS,price/10,p==3 ? 0 : 100 ether);
        address rewarded;
        if(inviter!=address(0)){
            require(p!=3 && inviter!=msg.sender && memberId[inviter]!=0,"invalid inviter");
            if(referrals[p][inviter]<10){
                ++referrals[p][inviter];
                uint256 fee=p==1 ? 0.003 ether : 0.001 ether;
                remainder-=fee;
                _credit(inviter,fee,p==1 ? 100 ether : 50 ether);
                rewarded=inviter;
            }
        }
        uint256 id=++identitiesMinted;
        memberId[msg.sender]=id;
        if (p == 1) token.transfer(msg.sender, 1000 ether);
        if (p == 2) {
            expansionReserve.pay(msg.sender, 1000 ether);
            // Escrow exactly the token credits earned by this mint until their owners withdraw.
            expansionReserve.pay(address(this), rewarded == address(0) ? 100 ether : 150 ether);
        }
        if(p==2 && ++expansionMints<=100 && !poolSettled){
            poolBNB+=remainder;
        } else {
            _send(treasury,remainder);
        }
        identity.mint(msg.sender,id,avatar);
        emit Joined(msg.sender,id,p,rewarded);
    }
    function withdrawCredit(address payable recipient) external nonReentrant {
        require(recipient!=address(0),"recipient");
        uint256 bnb=bnbCredit[msg.sender]; uint256 amount=tokenCredit[msg.sender];
        require(bnb+amount>0,"empty");
        delete bnbCredit[msg.sender]; delete tokenCredit[msg.sender]; totalTokenCredit-=amount;
        if(amount!=0) token.transfer(recipient,amount);
        if(bnb!=0) _send(recipient,bnb);
    }
    function fundExpansion(address operator,uint256 deadline) external payable {
        require(msg.sender==treasury && genesisClosed() && poolDeadline==0,"unauthorized");
        require(operator!=address(0) && deadline>block.timestamp && msg.value==11.1 ether,"terms");
        poolOperator=operator; poolDeadline=deadline; poolBNB=msg.value;
    }
    function initializePool(uint256 minimumLP) external nonReentrant {
        require(msg.sender==poolOperator && !poolSettled && block.timestamp<=poolDeadline && expansionMints>=100,"pool unavailable");
        address pair=factory.getPair(address(token),address(wrapped));
        if(pair==address(0)) pair=factory.createPair(address(token),address(wrapped));
        require(IPair(pair).totalSupply()==0 && token.balanceOf(pair)==0 && wrapped.balanceOf(pair)==0,"pool not empty");
        uint256 excess=poolBNB-20 ether;
        poolSettled=true; poolBNB=0;
        wrapped.deposit{value:20 ether}();
        require(wrapped.transfer(pair,20 ether),"wrapped transfer");
        expansionReserve.pay(pair,100_000 ether);
        uint256 liquidity=IPair(pair).mint(treasury);
        require(liquidity>0 && liquidity>=minimumLP,"LP minimum");
        if(excess!=0) _send(treasury,excess);
        emit PoolSettled(pair,liquidity);
    }
    function returnExpiredPool() external nonReentrant {
        require(poolDeadline!=0 && block.timestamp>poolDeadline && !poolSettled,"not expired");
        poolSettled=true;
        uint256 bnb=poolBNB; poolBNB=0;
        expansionReserve.pay(treasury,100_000 ether); _send(treasury,bnb);
        emit PoolSettled(address(0),0);
    }
    function releaseSurplus() external nonReentrant {
        require(phase()==3 && poolSettled && !reservesReleased,"not complete");
        reservesReleased=true;
        expansionReserve.pay(treasury,token.balanceOf(address(expansionReserve)));
        uint256 reserved=(FREE_LIMIT-freeClaimed)*100 ether+totalTokenCredit;
        token.transfer(treasury,token.balanceOf(address(this))-reserved);
    }
    function _send(address payable to,uint256 value) private {
        (bool ok,)=to.call{value:value}(""); require(ok,"BNB transfer");
    }
}
