// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {IERC165} from "@openzeppelin/contracts/utils/introspection/IERC165.sol";

interface IERC5192 is IERC165 {
    event Locked(uint256 tokenId);
    event Unlocked(uint256 tokenId);
    function locked(uint256 tokenId) external view returns (bool);
}

contract AICPCIdentity is ERC721, IERC5192 {
    using Strings for uint256;

    uint8 public constant AVATAR_COUNT = 19;
    address public immutable genesisMinter;

    mapping(uint256 tokenId => uint8 avatar) private avatars;

    event AvatarAssigned(uint256 indexed tokenId, uint8 avatar);

    error Unauthorized();
    error NonTransferable();
    error InvalidAvatar();

    constructor() ERC721("AICPC Genesis Identity", "AICPC-ID") {
        genesisMinter = msg.sender;
    }

    function mint(address account, uint256 tokenId, uint8 avatar) external {
        if (msg.sender != genesisMinter) revert Unauthorized();
        if (avatar >= AVATAR_COUNT) revert InvalidAvatar();

        avatars[tokenId] = avatar;
        _safeMint(account, tokenId);
        emit Locked(tokenId);
        emit AvatarAssigned(tokenId, avatar);
    }

    function avatarOf(uint256 tokenId) public view returns (uint8) {
        _requireOwned(tokenId);
        return avatars[tokenId];
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        uint8 avatar = avatarOf(tokenId);
        (string memory label, string memory glyph, string memory category) = _avatarDetails(avatar);
        string memory image = Base64.encode(bytes(string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">',
            '<rect width="320" height="320" fill="#c8fa45"/>',
            '<text x="160" y="177" text-anchor="middle" dominant-baseline="middle" font-size="125">',
            glyph,
            '</text><text x="160" y="278" text-anchor="middle" font-size="22" ',
            'font-family="sans-serif" font-weight="bold">AICPC GENESIS</text></svg>'
        )));

        bytes memory metadata = abi.encodePacked(
            '{"name":"AICPC Genesis Identity #', tokenId.toString(),
            '","description":"Permanent, non-transferable AICPC Genesis identity.",',
            '"image":"data:image/svg+xml;base64,', image,
            '","attributes":[{"trait_type":"Avatar category","value":"', category,
            '"},{"trait_type":"Avatar","value":"', label,
            '"},{"trait_type":"Symbol","value":"', glyph, '"}]}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(metadata));
    }

    function _avatarDetails(uint8 avatar)
        private pure returns (string memory label, string memory glyph, string memory category)
    {
        if (avatar == 0) return ("Masculine", unicode"🤷‍♂️", "Masculine");
        if (avatar == 1) return ("Feminine", unicode"🤷‍♀️", "Feminine");

        string[17] memory names = [
            "Cat", "Dog", "Ox", "Horse", "Fish", "Sheep", "Turtle", "Eagle", "Pig",
            "Elephant", "Bee", "Lobster", "Deer", "Butterfly", "Unicorn", "Dragon", "Whale"
        ];
        string[17] memory glyphs = [
            unicode"🐈", unicode"🐕", unicode"🐂", unicode"🐎", unicode"🐟", unicode"🐑",
            unicode"🐢", unicode"🦅", unicode"🐖", unicode"🐘", unicode"🐝", unicode"🦞",
            unicode"🦌", unicode"🦋", unicode"🦄", unicode"🐉", unicode"🐳"
        ];
        return (names[avatar - 2], glyphs[avatar - 2], "Gender-neutral");
    }

    function locked(uint256 tokenId) external view returns (bool) {
        _requireOwned(tokenId);
        return true;
    }

    function supportsInterface(bytes4 interfaceId)
        public view override(ERC721, IERC165) returns (bool)
    {
        return interfaceId == type(IERC5192).interfaceId || super.supportsInterface(interfaceId);
    }

    function approve(address, uint256) public pure override {
        revert NonTransferable();
    }

    function setApprovalForAll(address, bool) public pure override {
        revert NonTransferable();
    }

    function _update(address to, uint256 tokenId, address auth)
        internal override returns (address)
    {
        if (_ownerOf(tokenId) != address(0)) revert NonTransferable();
        return super._update(to, tokenId, auth);
    }
}
