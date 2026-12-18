# ZeroLiqDex

An on-chain perpetual futures exchange built from scratch on BNB Smart Chain:
trading engine, price oracle and front end, all written for this project.

**Status: live on BSC Testnet - https://zeroliqdex.com**
Not audited. Testnet only. Do not use with real funds.

## Why this exists

Most perpetual futures venues are centralised: they hold your funds and ask
for identity documents before you can trade. ZeroLiqDex keeps positions and
collateral in smart contracts, so the exchange never takes custody and no
account registration is required.

## What is in this repository

- contracts/   Solidity sources: perpetual engine, oracles, swap pools, test tokens
- frontend/    React + Vite + wagmi interface, including the charting module
- oracle-bot/  Node.js price publisher that feeds the on-chain oracle

## Two pieces that may be useful on their own

**1. Multi-market oracle and engine**

MultiOracle.sol is keyed by symbol and reads Chainlink feeds where they exist,
falling back to a published price where they do not. PerpEngineV2 takes a whole
set of markets in one call, so adding a market is a configuration change rather
than a new deployment.

**2. Charting with persistent drawing tools**

frontend/src/KlineChart.jsx wraps KlineCharts and adds what the free charting
widgets leave out: drawing tools that survive a page reload, whole-overlay
dragging, a measure tool that counts candles, editable colours and point
coordinates, and custom indicators.

## Running it locally

    cd frontend
    npm install
    npm run dev

The oracle bot needs a funded wallet on BSC Testnet, with PRIVATE_KEY set in
oracle-bot/.env

## Roadmap

- Access control and ownership transfer on the oracle contracts
- Liquidity vault so winning positions can be paid out
- Security audit before any mainnet deployment

## Support this work

This is built and maintained by one person, working alone from home.
Donations go directly to the project wallet, with no intermediary:

    0x4C2D550639F7987C2313BbdDB2269D3405fD73b3

EVM networks: Ethereum, BNB Smart Chain, Arbitrum, Base, Polygon.

## License

MIT - see LICENSE
