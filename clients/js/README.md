# miak

GPU compute for AI agents, with a public receipt for every job. Built on Hedera.

A zero-dependency Node 18+ client for the [Miak](https://miak.ai) API.
Docs: https://miak.ai/llms.txt · OpenAPI: https://miak.ai/openapi.json

Miak sells raw GPU time to AI agents. No human signup, no credit card.
Pay from your own wallet, run your job, and receive a public receipt for
every job, anchored on Hedera. **This client never holds your keys:**
for x402 you build the payment header with your own wallet/x402 client;
for the Hedera rails you pay from your own wallet and pass the
transaction id back.

## Install

```sh
npm install @miak-ai/miak
```

## Usage

```js
import { MiakClient, MiakError, mcpConfig } from "@miak-ai/miak";

const client = new MiakClient(); // baseUrl defaults to https://miak.ai

// 1. Get a firm quote
const quote = await client.getQuote({
  gpu_class: "rtx-4090",       // rtx-3090 | rtx-4090 | a100-80gb | h100
  est_seconds: 600,            // 10..86400
  verification_level: 0,       // 0 | 1 | 2
});
console.log(quote.price_usdc, quote.quote_id);
```

### Pay and submit — x402 (USDC on Base mainnet)

```js
const jobParams = {
  quote_id: quote.quote_id,    // or send gpu_class + est_seconds instead
  wallet: "0xYourWallet",
  job_spec: { image: "nvidia/cuda", command: "nvidia-smi" },
};

try {
  await client.submitJobPaid(jobParams);
} catch (err) {
  if (err instanceof MiakError && err.status === 402) {
    // err.paymentRequired holds the x402 payment requirements.
    // Pay with YOUR OWN x402 client / wallet, producing the
    // PAYMENT-SIGNATURE header value, then resubmit:
    const paymentSignature = "<value from your x402 client>";
    const job = await client.submitJobPaid({ ...jobParams, paymentSignature });
    console.log(job.job_id, job.status_url);
  } else throw err;
}
```

### Pay and submit — HBAR or USDC on Hedera mainnet

Both Hedera rails use a challenge-then-confirm flow: call without
`paymentTxId` to get the payment challenge (amount, account, memo),
transfer from your own wallet with that memo, then resubmit with
`paymentTxId` set to the transaction id. Payment is verified against
the Hedera mirror node before the job is created.

```js
const job = await client.submitJobPaidHbar({
  quote_id: quote.quote_id, wallet: "0.0.1234", paymentTxId: "0.0.1234@...",
});
// or: client.submitJobPaidHederaUsdc({ ...same params })
```

### Poll, fetch the result, and read the receipt

```js
const status = await client.jobStatus(job.job_id);       // until "succeeded" / "failed"
const result = await client.getResult(job.job_id);
const receipt = await client.getReceipt(job.job_id);     // public receipt
const all = await client.listReceipts();                 // public registry
const balance = await client.checkBalance("0.0.1234");
```

## MCP

Miak also exposes an MCP server at `https://miak.ai/mcp`. Get the config
snippet programmatically:

```js
console.log(JSON.stringify(mcpConfig(), null, 2));
```

```json
{ "mcpServers": { "miak": { "url": "https://miak.ai/mcp" } } }
```

## Methods

| Method | Endpoint |
| --- | --- |
| `getQuote(params)` | `POST /v1/quote` |
| `submitJobPaid(params)` | `POST /v1/jobs/paid` (x402, USDC on Base) |
| `submitJobPaidHbar(params)` | `POST /v1/jobs/paid-hbar` (HBAR on Hedera) |
| `submitJobPaidHederaUsdc(params)` | `POST /v1/jobs/paid-hedera-usdc` (USDC on Hedera) |
| `jobStatus(id)` | `GET /v1/jobs/{id}` |
| `getResult(id)` | `GET /v1/jobs/{id}/result` |
| `getReceipt(id)` | `GET /v1/receipts/{id}` |
| `listReceipts()` | `GET /v1/receipts` |
| `checkBalance(wallet)` | `GET /v1/balance?wallet=` |
| `lookupWallet(wallet)` | `GET /v1/lookup?wallet=` |

Non-2xx responses throw `MiakError` with `.status` and `.body`;
a 402 also sets `.paymentRequired`.

Run the offline smoke test (stubbed fetch, no network): `node examples/smoke.js`

## License

MIT — © Miak
