/**
 * miak — GPU compute for AI agents, with a public receipt for every job.
 * Built on Hedera.
 *
 * Zero-dependency client for the Miak API (https://miak.ai).
 * Docs: https://miak.ai/llms.txt — OpenAPI: https://miak.ai/openapi.json
 * Requires Node 18+ (global fetch).
 *
 * Miak never holds your keys. For the x402 rail you build the
 * PAYMENT-SIGNATURE header with your own x402 client / wallet and pass
 * its value to submitJobPaid(). For the Hedera rails you pay from your
 * own wallet, then pass the resulting transaction id as paymentTxId.
 */

export const DEFAULT_BASE_URL = "https://miak.ai";
export const GPU_CLASSES = ["rtx-3090", "rtx-4090", "a100-80gb", "h100"];

export class MiakError extends Error {
  /**
   * @param {string} message
   * @param {{status?: number, body?: unknown}} [opts]
   */
  constructor(message, opts = {}) {
    super(message);
    this.name = "MiakError";
    this.status = opts.status;
    this.body = opts.body;
    // 402 responses carry payment requirements / a payment challenge.
    this.paymentRequired = opts.status === 402 ? opts.body : undefined;
  }
}

export class MiakClient {
  /**
   * @param {{baseUrl?: string, fetch?: typeof fetch}} [opts]
   */
  constructor(opts = {}) {
    this.baseUrl = (opts.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
    this._fetch = opts.fetch || globalThis.fetch;
    if (typeof this._fetch !== "function") {
      throw new Error("miak: global fetch not found — use Node 18+ or pass { fetch }");
    }
  }

  async _request(method, path, { body, headers } = {}) {
    const res = await this._fetch(this.baseUrl + path, {
      method,
      headers: {
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      throw new MiakError(`Miak ${method} ${path} failed: HTTP ${res.status}`, {
        status: res.status,
        body: data,
      });
    }
    return data;
  }

  /**
   * Get a firm price quote.
   * @param {{gpu_class: string, est_seconds: number, verification_level?: 0|1|2}} params
   *        gpu_class: "rtx-3090" | "rtx-4090" | "a100-80gb" | "h100";
   *        est_seconds: 10..86400.
   */
  getQuote(params) {
    return this._request("POST", "/v1/quote", { body: params });
  }

  /**
   * Submit a job paid via x402 (USDC on Base mainnet).
   *
   * Call once without `paymentSignature` to receive the 402 payment
   * requirements (thrown as MiakError with .paymentRequired / .status 402),
   * pay with your own x402 client/wallet, then resubmit the same params
   * with `paymentSignature` set to the PAYMENT-SIGNATURE header value.
   * `wallet` is required on the paid resubmission.
   *
   * @param {{quote_id?: string, gpu_class?: string, est_seconds?: number,
   *          verification_level?: 0|1|2, wallet?: string,
   *          job_spec?: {image?: string, command?: string},
   *          paymentSignature?: string}} params
   */
  submitJobPaid({ paymentSignature, ...body } = {}) {
    return this._request("POST", "/v1/jobs/paid", {
      body,
      headers: paymentSignature ? { "PAYMENT-SIGNATURE": paymentSignature } : {},
    });
  }

  /**
   * Submit a job paid in HBAR (Hedera mainnet).
   * Call without `paymentTxId` to get the payment challenge (402),
   * transfer HBAR with the memo from the challenge, then resubmit with
   * `paymentTxId` set to the Hedera transaction id.
   * @param {{quote_id?: string, gpu_class?: string, est_seconds?: number,
   *          verification_level?: 0|1|2, wallet?: string, job_spec?: object,
   *          paymentTxId?: string}} params
   */
  submitJobPaidHbar({ paymentTxId, ...body } = {}) {
    return this._request("POST", "/v1/jobs/paid-hbar", {
      body: paymentTxId ? { ...body, payment_tx_id: paymentTxId } : body,
    });
  }

  /**
   * Submit a job paid in USDC on Hedera (Hedera mainnet).
   * Same challenge-then-paymentTxId flow as submitJobPaidHbar.
   * Your Hedera account must be associated with the USDC token to hold it.
   * @param {object} params — see submitJobPaidHbar.
   */
  submitJobPaidHederaUsdc({ paymentTxId, ...body } = {}) {
    return this._request("POST", "/v1/jobs/paid-hedera-usdc", {
      body: paymentTxId ? { ...body, payment_tx_id: paymentTxId } : body,
    });
  }

  /** Job status. @param {string} id */
  jobStatus(id) {
    return this._request("GET", `/v1/jobs/${encodeURIComponent(id)}`);
  }

  /** Job result and result hash. @param {string} id */
  getResult(id) {
    return this._request("GET", `/v1/jobs/${encodeURIComponent(id)}/result`);
  }

  /** Public receipt for a job. @param {string} id */
  getReceipt(id) {
    return this._request("GET", `/v1/receipts/${encodeURIComponent(id)}`);
  }

  /** List receipts in the public registry. */
  listReceipts() {
    return this._request("GET", "/v1/receipts");
  }

  /** Wallet balance. @param {string} wallet */
  checkBalance(wallet) {
    return this._request("GET", `/v1/balance?wallet=${encodeURIComponent(wallet)}`);
  }

  /** All receipts for one wallet (GET /v1/lookup). @param {string} wallet */
  lookupWallet(wallet) {
    return this._request("GET", `/v1/lookup?wallet=${encodeURIComponent(wallet)}`);
  }
}

/**
 * MCP client config snippet for the Miak MCP server at https://miak.ai/mcp.
 * Merge the returned object into your MCP client's config file.
 * @returns {{mcpServers: {miak: {url: string}}}}
 */
export function mcpConfig() {
  return {
    mcpServers: {
      miak: {
        url: "https://miak.ai/mcp",
      },
    },
  };
}

export default MiakClient;
