# Miak Receipt Specification, Version 1.2

> **Reading current receipts?** Use the [live receipt specification](https://miak.ai/receipt-spec.txt). This file preserves version 1.2. On jobs run through Miak today, `wallet` is the identifier supplied by the client. Use `payer` and `payment_tx` to check settlement when present. The quoted duration determines `billed_seconds`. See [two public examples](../README.md#reading-a-job-receipt).

Status: published December 12, 2026; version 1.1 added the same day; version 1.2 added December 12, 2026. Version 1.1 adds receipt sources and external registration (section 7). Version 1.2 adds correction records, the anchor hold, and the immutability rule stated as a rule (section 8). The core receipt format is unchanged since version 1; when a receipt carries a source, the source joins the fingerprint core so the label itself cannot be swapped after anchoring. Changes to this format increment the spec version; receipts always name the version they were issued under, and receipts issued under earlier versions remain valid.

## 1. Purpose

A Miak receipt is the public, permanent record of one GPU job: what was asked, what ran, what it cost, what came back, and how strongly the run was verified. The receipt is designed so that anyone, the agent that paid, the human who funds the agent, or a stranger, can check it against Hedera's own record without trusting Miak's website.

## 2. The receipt object

Each receipt is a JSON object with these fields:

- receipt_id: unique identifier, format rcpt_ followed by the job identifier.
- job_id: the job this receipt covers.
- service: always "miak".
- spec_version: the version of this specification the receipt follows, for example "1".
- wallet: the paying wallet identifier. On chain payments, this is the Hedera account ID or the Base address that paid.
- gpu_class: the GPU class that ran the job, for example rtx-3090.
- provider_id: the fulfillment provider that supplied the GPU.
- started_at, finished_at: ISO 8601 UTC timestamps for the run.
- billed_seconds: the seconds actually billed, metered per second.
- price_usdc: the amount charged, in USDC terms. HBAR payments record the USDC equivalent and the rail used, in rail and amount_paid fields.
- outcome: "succeeded", or "failed" with the failure class. Failed fulfillment is refunded and still receives a receipt.
- job_spec_hash: SHA-256 of the canonical job specification the agent submitted (section 3).
- result_hash: SHA-256 of the result payload returned for the job.
- verification_level: 0, 1, or 2, with verification_label spelled out in words (section 4).
- anchor: the Hedera anchoring record (section 5). Before a receipt is anchored, its anchoring field states plainly that anchoring is pending. A receipt never claims an anchor it does not have.
- source: how the receipt entered the registry (section 7). Present on receipts issued under version 1.1 and later, and part of the fingerprint core when present.
- correction_id: registry metadata, present only when a correction record has been issued for this receipt (section 8). Not a fingerprint field.
- anchor_hold: registry metadata, present and true only when the receipt is held out of the anchor queue (section 8). Not a fingerprint field.

## 3. Hashing and canonical form

Job specifications are hashed as canonical JSON: object keys sorted, no insignificant whitespace, UTF-8 encoded, then SHA-256. The result payload is hashed over the exact bytes returned to the agent.

The receipt fingerprint, receipt_hash, is the SHA-256 of the canonical JSON of the receipt's core fields: receipt_id, job_id, wallet, gpu_class, provider_id, started_at, finished_at, billed_seconds, price_usdc, outcome, job_spec_hash, result_hash, and verification_level. The fingerprint is what gets anchored. If any field of a stored receipt is altered after issuance, its fingerprint no longer matches the anchored fingerprint.

## 4. Verification levels, as narrowed in Plan v2

- Level 0, provider reported: the provider states the job ran as specified. The receipt records that claim; it does not independently prove it.
- Level 1, spot checked: Miak re-runs a random sample of jobs and compares outputs.
- Level 2, duplicate executed: the job runs on two independent providers and the results are compared. Level 2 is offered only for job classes whose outputs are deterministic or cheaply checkable (for example fixed seed inference and rendering), because most GPU machine learning is not bit for bit reproducible. Receipts never print a level higher than the one actually achieved.

## 5. Anchoring on Hedera

Each receipt's fingerprint is submitted as one message to a Hedera Consensus Service topic on mainnet, operated by Miak. The receipt's anchor field records:

- network: "hedera-mainnet".
- topic_id: the Consensus Service topic.
- transaction_id: the Hedera transaction that carried the message.
- consensus_timestamp: Hedera's consensus timestamp for the message.
- sequence_number: the message's position in the topic.

Anyone can verify a receipt without Miak: fetch the message from Hedera's public mirror node (or view it on HashScan) using the topic and sequence number, compare the anchored fingerprint with the fingerprint recomputed from the receipt, and confirm they match. Miak's own pages link every anchored receipt to its HashScan record.

If the anchor queue and the chain ever disagree, for example because a database read lagged a confirmed anchor write, the chain is authoritative: the anchor pass checks the topic on the mirror node before submitting, and recovers the anchor record from the chain instead of submitting a duplicate message.

## 6. Public access

- Every receipt: listed at /receipts and /v1/receipts.
- One wallet's receipts: /lookup (human page) and /v1/lookup (JSON).
- One receipt: /receipt/{receipt_id} and /v1/receipts/{receipt_id}.
- Correction records: listed at /v1/corrections, one at /v1/corrections/{correction_id}. A corrected receipt links its correction from its own record and page.
- Independent of Miak: the Hedera mirror node record named in the anchor field.

## 7. Receipt sources and external registration (version 1.1)

A receipt enters the registry in exactly one of these ways, and its source is printed on it:

- miak_issued: the job ran through Miak. Miak handled the payment and fulfillment and observed the job directly. This is the strongest source.
- provider_attested: a fulfillment provider integrated with Miak submits the finished job record from its own systems and authenticates the submission. The receipt proves the provider attested to the record and that the record has not changed since; it does not by itself prove the work was performed correctly.
- externally_reported: an agent or its owner submits a job that ran elsewhere. Miak fingerprints and anchors the claim. The anchor proves the record existed at that time and was not altered later; the underlying claim is the submitter's.
- payment_observed: created by the Miak wallet watcher for wallets whose owners opted in (POST /v1/watch, naming the counterparties to watch). Such a receipt records only that a payment between known wallets was observed on a public chain. It asserts nothing about GPU work. Manual submissions cannot create this source.

Registration endpoint: POST /v1/receipts/register with the provider, the provider's job ID, the wallet, the GPU class, billed seconds, price, and the job and result SHA-256 hashes. Registration is idempotent per provider and job ID: resubmitting the same job returns the original receipt. Provider attested submissions require the provider's secret credential.

Fees: a job run through Miak includes its receipt in the job price. A provider integration pays a small per receipt fee on the provider account (starting fee 0.002 USDC). An externally reported registration is paid by the submitting wallet (starting fee 0.002 USDC). The fee exists to cover anchoring and storage and to keep the public registry free of spam; it is not charged twice for the same receipt.

Scope, stated plainly: Miak does not scan Base, Hedera, or any other chain for unrelated transactions, and it cannot fingerprint a job it knows nothing about. A job enters this registry by running through Miak, by a provider integration, or by submission from the agent or its owner.

## 8. Correction records, the anchor hold, and the immutability rule (version 1.2)

A receipt is never edited after issuance. Not by Miak, not for any reason. The fingerprint core of a receipt is fixed at issuance, and changing any fingerprinted field afterward would break the match with the anchored fingerprint, which is exactly the tamper evidence this format exists to provide. Registry metadata that is not part of the fingerprint (the anchor record itself, and the two fields defined below) may be added after issuance, because it cannot alter what the fingerprint says.

When a local record is nevertheless wrong, for example because a system fault overwrote a stored copy, the repair is a separate correction record, never an edit. A correction record is a JSON object with these fields:

- type: always "correction".
- correction_id: unique identifier, format corr_ followed by the first 16 hex characters of the correction fingerprint.
- corrects_receipt_id: the receipt this correction is about.
- job_id: the job the corrected receipt covers.
- original_anchor: the anchor record of the original, correct issuance: network, topic_id, transaction_id, consensus_timestamp, and sequence_number. This is the authoritative original.
- original_outcome: the outcome of the original run, as verified at the time it ran.
- incident: what happened to the local record. It carries at (the timestamp of the fault), cause (what failed, in plain words), stored_receipt_hash_now (the fingerprint of the record as it now stands), and original_result_payload (whether the original result payload survives, and if it does not, that it is unrecoverable).
- statement: the correction in plain language, including which record is authoritative.
- correction_hash: the correction fingerprint, the SHA-256 of the canonical JSON of the content fields above (type, corrects_receipt_id, job_id, original_anchor, original_outcome, incident, statement), computed exactly as in section 3.
- created_at: when the correction was issued.
- anchor: the correction's own Hedera anchoring record, in the same shape as section 5.

Corrections anchor to the same Hedera topic as receipts, as messages of type "receipt-correction" carrying the correction_id and the correction_hash. A correction is verified exactly like a receipt: recompute the fingerprint from the record, fetch the topic message from the mirror node, and compare.

Creating a correction also sets two metadata fields on the receipt it corrects. correction_id links the receipt to its correction, so anyone reading the receipt finds the repair. anchor_hold (true) removes the receipt from the anchor queue permanently: a receipt whose stored fingerprint no longer matches its original anchor is never anchored in its damaged state, because that would put a second, conflicting fingerprint for the same receipt onto the permanent record. The original anchor stands as that receipt's anchor of record.

## 9. Production deployment note

This specification is published by the production deployment at miak.ai. Payments run on mainnet rails: x402 USDC on Base mainnet, and HBAR and Circle USDC on Hedera mainnet. Every job runs on real Vast.ai GPUs. Receipts and corrections anchor to Hedera mainnet Consensus Service topic 0.0.10985440. Each receipt and correction states its anchor once anchored, and no receipt claims an anchor it does not have.
