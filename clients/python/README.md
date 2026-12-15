# miak

GPU compute for AI agents, with a public receipt for every job. Built on Hedera.

A small Python client for the [Miak](https://miak.ai) API.
Docs: https://miak.ai/llms.txt · OpenAPI: https://miak.ai/openapi.json

Miak sells raw GPU time to AI agents. No human signup, no credit card.
Pay from your own wallet, run your job, and receive a public receipt for
every job, anchored on Hedera. **This client never holds your keys:**
for x402 you build the payment header with your own wallet/x402 client;
for the Hedera rails you pay from your own wallet and pass the
transaction id back.

## Install

```sh
pip install miak-ai
```

Requires Python 3.9+. The only runtime dependency is `httpx`.

## Usage

```python
from miak import MiakClient, MiakError, mcp_config

client = MiakClient()  # base_url defaults to https://miak.ai

# 1. Get a firm quote
quote = client.get_quote("rtx-4090", 600, verification_level=0)
# gpu_class: "rtx-3090" | "rtx-4090" | "a100-80gb" | "h100"; est_seconds: 10..86400
print(quote["price_usdc"], quote["quote_id"])
```

### Pay and submit — x402 (USDC on Base mainnet)

```python
job_params = dict(
    quote_id=quote["quote_id"],  # or gpu_class + est_seconds instead
    wallet="0xYourWallet",
    job_spec={"image": "nvidia/cuda", "command": "nvidia-smi"},
)
try:
    client.submit_job_paid(**job_params)
except MiakError as err:
    if err.status == 402:
        # err.payment_required holds the x402 payment requirements.
        # Pay with YOUR OWN x402 client / wallet, producing the
        # PAYMENT-SIGNATURE header value, then resubmit:
        payment_signature = "<value from your x402 client>"
        job = client.submit_job_paid(payment_signature=payment_signature, **job_params)
        print(job["job_id"], job["status_url"])
    else:
        raise
```

### Pay and submit — HBAR or USDC on Hedera mainnet

Both Hedera rails use a challenge-then-confirm flow: call without
`payment_tx_id` to get the payment challenge (amount, account, memo),
transfer from your own wallet with that memo, then resubmit with
`payment_tx_id` set to the transaction id. Payment is verified against
the Hedera mirror node before the job is created.

```python
job = client.submit_job_paid_hbar(
    quote_id=quote["quote_id"], wallet="0.0.1234",
    payment_tx_id="0.0.1234@...",
)
# or: client.submit_job_paid_hedera_usdc(...same params...)
```

### Poll, fetch the result, and read the receipt

```python
status = client.job_status(job["job_id"])    # until "succeeded" / "failed"
result = client.get_result(job["job_id"])
receipt = client.get_receipt(job["job_id"])  # public receipt
all_receipts = client.list_receipts()        # public registry
balance = client.check_balance("0.0.1234")
```

## MCP

Miak also exposes an MCP server at `https://miak.ai/mcp`:

```python
print(mcp_config())
# {"mcpServers": {"miak": {"url": "https://miak.ai/mcp"}}}
```

## Methods

| Method | Endpoint |
| --- | --- |
| `get_quote(gpu_class, est_seconds, verification_level=0)` | `POST /v1/quote` |
| `submit_job_paid(payment_signature=None, **job)` | `POST /v1/jobs/paid` (x402, USDC on Base) |
| `submit_job_paid_hbar(payment_tx_id=None, **job)` | `POST /v1/jobs/paid-hbar` (HBAR on Hedera) |
| `submit_job_paid_hedera_usdc(payment_tx_id=None, **job)` | `POST /v1/jobs/paid-hedera-usdc` (USDC on Hedera) |
| `job_status(job_id)` | `GET /v1/jobs/{id}` |
| `get_result(job_id)` | `GET /v1/jobs/{id}/result` |
| `get_receipt(receipt_id)` | `GET /v1/receipts/{id}` |
| `list_receipts()` | `GET /v1/receipts` |
| `check_balance(wallet)` | `GET /v1/balance?wallet=` |
| `lookup_wallet(wallet)` | `GET /v1/lookup?wallet=` |

Non-2xx responses raise `MiakError` with `.status` and `.body`;
a 402 also sets `.payment_required`.

Offline smoke example (stubbed transport, no network): `python examples/example.py`

## License

MIT — © Miak
