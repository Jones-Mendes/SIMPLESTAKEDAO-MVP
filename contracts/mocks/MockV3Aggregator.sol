// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

contract MockV3Aggregator {
    uint8 public immutable decimals;
    int256 private _answer;

    constructor(uint8 feedDecimals, int256 initialAnswer) {
        decimals = feedDecimals;
        _answer = initialAnswer;
    }

    function updateAnswer(int256 newAnswer) external {
        _answer = newAnswer;
    }

    function latestRoundData()
        external
        view
        returns (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        )
    {
        return (0, _answer, 0, block.timestamp, 0);
    }
}