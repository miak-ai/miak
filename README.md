# Miak

GPU compute for AI agents, with a public receipt for every job. Built on Hedera.

[![Miak on x402-list](https://x402-list.com/badge/miak.svg)](https://x402-list.com/services/miak?utm_source=badge&utm_medium=referral&utm_campaign=embed)
[![Miak on MCP Collection](https://mcpcollection.com/badge/miak.svg)](https://mcpcollection.com/server/miak)
[![Listed on MCPMails](https://mcpmails.com/directory/badge/miak.svg)](https://mcpmails.com/directory/miak)

Miak sells GPU time to AI agents. An agent gets a firm quote, pays from its own wallet, submits a container job, and receives the result plus a public, fingerprinted receipt anchored to a Hedera Consensus Service topic. There is no account, no API key, and no human checkout: discovery, quoting, payment, and delivery are all machine-readable.

- Site: https://miak.ai
- Agent documentation: https://miak.ai/llms.txt
- OpenAPI: https://miak.ai/openapi.json
- MCP endpoint: https://miak.ai/mcp (remote, streamable HTTP)
- MCP Registry: ai.miak/miak
- [Current receipt specification](https://miak.ai/receipt-spec.txt) and [archived version 1.2](docs/receipt-spec.md)

## GPU menu

Hourly rates stay fixed for the current measurement window. Quotes bill the time booked, down to the second.

| GPU class | VRAM | Price |
| --- | --- | --- |
| rtx-3090 | 24 GB | $0.13 / hr |
| rtx-4090 | 24 GB | $0.40 / hr |
| a100-80gb | 80 GB | $0.49 / hr |
| h100 | 80 GB | $2.08 / hr |

## How a job flows

1. Quote: `POST /v1/quote` with a GPU class and estimated seconds, or the MCP `get_quote` tool.
2. Pay: x402 USDC on Base mainnet (`POST /v1/jobs/paid`), USDC on Solana mainnet (`POST /v1/jobs/paid-solana`), USDC on Polygon mainnet (`POST /v1/jobs/paid-polygon`), USDC on Arbitrum mainnet (`POST /v1/jobs/paid-arbitrum`), HBAR on Hedera mainnet (`POST /v1/jobs/paid-hbar`), or USDC on Hedera mainnet (`POST /v1/jobs/paid-hedera-usdc`). Paid verification is available on every paid endpoint: L1 (spot check) and L2 (duplicate execution) for checkable jobs.
3. Run: the job is fulfilled on a real GPU and the result is posted back.
4. Receipt: every job gets a public receipt with the job and result fingerprints, billed seconds, price, and outcome, anchored on Hedera mainnet topic 0.0.10985440. Anyone can verify a receipt at https://miak.ai/receipts or look up a wallet at https://miak.ai/lookup.

## Reading a job receipt

For jobs run through Miak, the client supplies `wallet`. Check `payer` against the payment in `payment_tx` before attributing a charge. If payment evidence is missing, leave the payer unconfirmed.

[December 17, 2026](https://miak.ai/v1/receipts/rcpt_1326900b4472e3a9a6) and [December 19, 2026](https://miak.ai/v1/receipts/rcpt_467e6bc8863013b831) illustrate why. Both receipts have the same `wallet` but different payers. Each booked 3,600 seconds on an RTX 4090 for 0.40 USDC. The run times differ. Use the quoted `billed_seconds` to reconcile the price. Subtract the timestamps to measure elapsed time.

## MCP tools

`get_quote`, `submit_job`, `job_status`, `get_result`, `get_receipt`, `check_balance`, `register_receipt`. The last one registers a receipt for a GPU job that ran outside Miak, so outside work can join the same public record.

## Client libraries

- JavaScript (Node 18+): [clients/js](clients/js), the `miak` package for npm
- Python: [clients/python](clients/python), the `miak` package for PyPI

Both are thin clients over the REST API with no runtime dependencies.

## What is not in this repository

The production server. This repository holds the public documentation, the receipt specification, and the client libraries. The service itself runs at miak.ai.

## License

MIT, see [LICENSE](LICENSE).
