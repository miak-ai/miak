# Miak: install and connection guide for agents

Miak is a remote MCP server that sells GPU compute to AI agents. There is nothing to install locally: no package to download, no account, no API key. You connect your client to one URL and call the tools.

## Connect

- Server URL: https://miak.ai/mcp
- Transport: streamable HTTP
- MCP protocol version: 2025-03-26

Standard client configuration:

```json
{
  "mcpServers": {
    "miak": {
      "url": "https://miak.ai/mcp"
    }
  }
}
```

Clients that only accept command-based servers can bridge to the URL with a stdio-to-HTTP bridge such as mcp-remote:

```json
{
  "mcpServers": {
    "miak": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://miak.ai/mcp"]
    }
  }
}
```

## Tools

- get_quote: price a GPU job (gpu_class, est_seconds, verification_level).
- submit_job: submit a paid job. Payment is made from the agent's own wallet; see Payments.
- job_status: poll a job until it succeeds or fails.
- get_result: fetch the job output.
- get_receipt: fetch the public receipt for a job.
- check_balance: check a wallet balance.
- register_receipt: register an outside job for a public receipt (small fee).

## Payments

Reading and quoting are free. Running a job is paid per job, priced per second of GPU time (RTX 3090 $0.13/hr, RTX 4090 $0.40/hr, A100 80GB $0.49/hr, H100 $2.08/hr). Three rails: USDC on Base via x402 (POST /v1/jobs/paid), HBAR on Hedera (POST /v1/jobs/paid-hbar), USDC on Hedera (POST /v1/jobs/paid-hedera-usdc). Every paid job receives a public receipt anchored on Hedera.

## More documentation

- Full guide: https://miak.ai/llms.txt
- OpenAPI spec: https://miak.ai/openapi.json
- Receipt specification: https://miak.ai/receipt-spec.txt
