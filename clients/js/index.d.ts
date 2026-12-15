export declare const DEFAULT_BASE_URL: string;
export declare const GPU_CLASSES: string[];

export declare class MiakError extends Error {
  status?: number;
  body?: unknown;
  /** Payment requirements / challenge body when status is 402. */
  paymentRequired?: unknown;
}

export interface QuoteParams {
  gpu_class: "rtx-3090" | "rtx-4090" | "a100-80gb" | "h100";
  est_seconds: number; // 10..86400
  verification_level?: 0 | 1 | 2;
}

export interface JobSpec {
  image?: string;
  command?: string;
  [key: string]: unknown;
}

export interface PaidJobParams {
  quote_id?: string;
  gpu_class?: string;
  est_seconds?: number;
  verification_level?: 0 | 1 | 2;
  wallet?: string;
  job_spec?: JobSpec;
}

export interface X402JobParams extends PaidJobParams {
  /** Value for the PAYMENT-SIGNATURE header, built by your own x402 client/wallet. */
  paymentSignature?: string;
}

export interface HederaJobParams extends PaidJobParams {
  /** Hedera transaction id, after paying the challenge from your own wallet. */
  paymentTxId?: string;
}

export declare class MiakClient {
  constructor(opts?: { baseUrl?: string; fetch?: typeof fetch });
  baseUrl: string;
  getQuote(params: QuoteParams): Promise<any>;
  submitJobPaid(params: X402JobParams): Promise<any>;
  submitJobPaidHbar(params: HederaJobParams): Promise<any>;
  submitJobPaidHederaUsdc(params: HederaJobParams): Promise<any>;
  jobStatus(id: string): Promise<any>;
  getResult(id: string): Promise<any>;
  getReceipt(id: string): Promise<any>;
  listReceipts(): Promise<any>;
  checkBalance(wallet: string): Promise<any>;
  lookupWallet(wallet: string): Promise<any>;
}

export declare function mcpConfig(): { mcpServers: { miak: { url: string } } };
export default MiakClient;
