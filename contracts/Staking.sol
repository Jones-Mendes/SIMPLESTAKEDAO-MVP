// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./interfaces/IRewardToken.sol";

interface AggregatorV3Interface {
    function decimals() external view returns (uint8);
    function latestRoundData()
        external
        view
        returns (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        );
}

contract Staking is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct StakeInfo {
        uint256 amount;
        uint256 rewardStored;
        uint256 lastUpdated;
    }

    IRewardToken public immutable rewardToken;
    AggregatorV3Interface public immutable priceFeed;

    uint256 public baseRewardRate;
    mapping(address => StakeInfo) public stakes;

    event Staked(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event RewardClaimed(address indexed user, uint256 amount);
    event BaseRewardRateUpdated(uint256 newRate);

    constructor(address token, address feed) Ownable(msg.sender) {
        require(token != address(0), "token=0");
        require(feed != address(0), "feed=0");
        rewardToken = IRewardToken(token);
        priceFeed = AggregatorV3Interface(feed);
        baseRewardRate = 1e10;
    }

    // ReentrancyGuard protects stake/withdraw/claim from reentry on transfers.
    function stake(uint256 amount) external nonReentrant {
        require(amount > 0, "amount=0");
        _updateReward(msg.sender);
        StakeInfo storage info = stakes[msg.sender];
        info.amount += amount;
        IERC20(address(rewardToken)).safeTransferFrom(msg.sender, address(this), amount);
        emit Staked(msg.sender, amount);
    }

    function withdraw(uint256 amount) external nonReentrant {
        require(amount > 0, "amount=0");
        _updateReward(msg.sender);
        StakeInfo storage info = stakes[msg.sender];
        require(info.amount >= amount, "insufficient");
        info.amount -= amount;
        IERC20(address(rewardToken)).safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }

    function claimReward() external nonReentrant {
        _updateReward(msg.sender);
        uint256 reward = stakes[msg.sender].rewardStored;
        require(reward > 0, "no reward");
        stakes[msg.sender].rewardStored = 0;
        rewardToken.mint(msg.sender, reward);
        emit RewardClaimed(msg.sender, reward);
    }

    function pendingReward(address user) external view returns (uint256) {
        return stakes[user].rewardStored + _earned(user);
    }

    // Owner can adjust base rewards if needed.
    function setBaseRewardRate(uint256 newRate) external onlyOwner {
        require(newRate > 0, "rate=0");
        baseRewardRate = newRate;
        emit BaseRewardRateUpdated(newRate);
    }

    function _updateReward(address user) internal {
        StakeInfo storage info = stakes[user];
        if (info.lastUpdated == 0) {
            info.lastUpdated = block.timestamp;
            return;
        }
        uint256 earned = _earned(user);
        if (earned > 0) {
            info.rewardStored += earned;
        }
        info.lastUpdated = block.timestamp;
    }

    function _earned(address user) internal view returns (uint256) {
        StakeInfo storage info = stakes[user];
        if (info.amount == 0 || info.lastUpdated == 0) {
            return 0;
        }
        uint256 timeDelta = block.timestamp - info.lastUpdated;
        uint256 price = _getEthPrice();
        uint256 priceScale = 10 ** uint256(priceFeed.decimals());
        uint256 stakeTime = Math.mulDiv(info.amount, timeDelta, 1);
        uint256 scaledRate = baseRewardRate * price;
        return Math.mulDiv(stakeTime, scaledRate, priceScale * 1e18);
    }

    function _getEthPrice() internal view returns (uint256) {
        (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        ) = priceFeed.latestRoundData();
        require(answer > 0, "bad price");
        require(startedAt != 0 && updatedAt != 0 && answeredInRound >= roundId, "stale price");
        return uint256(answer);
    }
}
