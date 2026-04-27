// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";

contract ParticipationNFT is ERC721, Ownable {
    uint256 private _nextId;

    constructor() ERC721("ParticipationNFT", "PNFT") Ownable(msg.sender) {
        _nextId = 1;
    }

    // Owner mints NFTs to users as proof of participation.
    function mint(address to) external onlyOwner returns (uint256) {
        uint256 tokenId = _nextId;
        _nextId += 1;
        _safeMint(to, tokenId);
        return tokenId;
    }
}
