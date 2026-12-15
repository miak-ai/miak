"""Miak API client.

GPU compute for AI agents, with a public receipt for every job.
Built on Hedera. Docs: https://miak.ai/llms.txt

Miak never holds your keys. For the x402 rail you build the
PAYMENT-SIGNATURE header with your own x402 client / wallet and pass
its value to submit_job_paid(). For the Hedera rails you pay from
your own wallet, then pass the resulting transaction id as
payment_tx_id.
"""

from __future__ import annotations

from typing import Any, Optional

import httpx

DEFAULT_BASE_URL = "https://miak.ai"
GPU_CLASSES = ("rtx-3090", "rtx-4090", "a100-80gb", "h100")


class MiakError(Exception):
    """Raised on any non-2xx Miak response."""

    def __init__(self, message: str, status: Optional[int] = None, body: Any = None):
        super().__init__(message)
        self.status = status
        self.body = body
        # 402 responses carry payment requirements / a payment challenge.
        self.payment_required = body if status == 402 else None


class MiakClient:
    """Sync client for the Miak API (https://miak.ai)."""

    def __init__(self, base_url: str = DEFAULT_BASE_URL, timeout: float = 30.0,
                 client: Optional[httpx.Client] = None):
        self.base_url = base_url.rstrip("/")
        self._client = client or httpx.Client(timeout=timeout)

    def close(self) -> None:
        self._client.close()

    def __enter__(self) -> "MiakClient":
        return self

    def __exit__(self, *exc: Any) -> None:
        self.close()

    # -- internals ---------------------------------------------------------
    def _request(self, method: str, path: str, **kwargs: Any) -> Any:
        resp = self._client.request(method, self.base_url + path, **kwargs)
        try:
            data: Any = resp.json()
        except ValueError:
            data = resp.text
        if resp.status_code >= 400:
            raise MiakError(
                f"Miak {method} {path} failed: HTTP {resp.status_code}",
                status=resp.status_code,
                body=data,
            )
        return data

    # -- API ---------------------------------------------------------------
    def get_quote(self, gpu_class: str, est_seconds: int,
                  verification_level: int = 0) -> Any:
        """Get a firm price quote. est_seconds must be 10..86400."""
        return self._request("POST", "/v1/quote", json={
            "gpu_class": gpu_class,
            "est_seconds": est_seconds,
            "verification_level": verification_level,
        })

    def submit_job_paid(self, payment_signature: Optional[str] = None,
                        **job: Any) -> Any:
        """Submit a job paid via x402 (USDC on Base mainnet).

        Call once without payment_signature to receive the 402 payment
        requirements (raised as MiakError with .payment_required), pay
        with your own x402 client/wallet, then resubmit the same job
        params with payment_signature set to the PAYMENT-SIGNATURE
        header value. ``wallet`` is required on the paid resubmission.
        Job params: quote_id, or gpu_class + est_seconds, plus wallet
        and job_spec ({"image": ..., "command": ...}).
        """
        headers = {"PAYMENT-SIGNATURE": payment_signature} if payment_signature else {}
        return self._request("POST", "/v1/jobs/paid", json=job, headers=headers)

    def submit_job_paid_hbar(self, payment_tx_id: Optional[str] = None,
                             **job: Any) -> Any:
        """Submit a job paid in HBAR (Hedera mainnet).

        Call without payment_tx_id to get the payment challenge (402),
        transfer HBAR with the memo from the challenge, then resubmit
        with payment_tx_id set to the Hedera transaction id.
        """
        if payment_tx_id:
            job["payment_tx_id"] = payment_tx_id
        return self._request("POST", "/v1/jobs/paid-hbar", json=job)

    def submit_job_paid_hedera_usdc(self, payment_tx_id: Optional[str] = None,
                                    **job: Any) -> Any:
        """Submit a job paid in USDC on Hedera (Hedera mainnet).

        Same challenge-then-payment_tx_id flow as submit_job_paid_hbar.
        Your Hedera account must be associated with the USDC token.
        """
        if payment_tx_id:
            job["payment_tx_id"] = payment_tx_id
        return self._request("POST", "/v1/jobs/paid-hedera-usdc", json=job)

    def job_status(self, job_id: str) -> Any:
        """Job status."""
        return self._request("GET", f"/v1/jobs/{job_id}")

    def get_result(self, job_id: str) -> Any:
        """Job result and result hash."""
        return self._request("GET", f"/v1/jobs/{job_id}/result")

    def get_receipt(self, receipt_id: str) -> Any:
        """Public receipt for a job."""
        return self._request("GET", f"/v1/receipts/{receipt_id}")

    def list_receipts(self) -> Any:
        """List receipts in the public registry."""
        return self._request("GET", "/v1/receipts")

    def check_balance(self, wallet: str) -> Any:
        """Wallet balance."""
        return self._request("GET", "/v1/balance", params={"wallet": wallet})

    def lookup_wallet(self, wallet: str) -> Any:
        """All receipts for one wallet (GET /v1/lookup)."""
        return self._request("GET", "/v1/lookup", params={"wallet": wallet})


def mcp_config() -> dict:
    """MCP client config snippet for the Miak MCP server.

    Merge the returned dict into your MCP client's config file.
    """
    return {"mcpServers": {"miak": {"url": "https://miak.ai/mcp"}}}
