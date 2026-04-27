// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "./interfaces/IRewardToken.sol";

contract SimpleToken is ERC20, Ownable, IRewardToken {
    constructor() ERC20("SimpleToken", "STK") Ownable(msg.sender) {}

    // Only the owner can mint, used for rewards and initial distribution.
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
