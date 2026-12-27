# Relay architecture

[Review guide](README.md) · [Discovery](docs/discovery.md) · [Evaluation and costs](docs/pilot-review.md)

## System diagram

```mermaid
flowchart TD
    T["Dellivery TMS sandbox"]
    P["Open NDR polling job"]
    E["Evaluation API"]
    O["Conversation orchestrator and per-ID lock"]
    A["Safety checks, language, intent and entities"]
    V["Validate and request confirmation"]
    W["Pending operation and retry worker"]
    D[("In-memory map and encrypted files")]
    H["Authenticated ops console"]
    R["Reminder and escalation job"]
    C["Public demo chat"]
    S["Isolated simulated sessions"]

    T -->|Open NDR pages| P
    P --> O
    E -->|AWB and tenant key, then customer turns| O
    O -->|Replies| E
    O --> A
    A -->|Proposed change| V
    V -->|Confirmed payload| W
    A -->|STOP| W
    W -->|Idempotency-Key| T
    O <--> D
    W <--> D
    H <-->|Ops API and human takeover| D
    R <--> D
    C <--> S
```

The demo shares agent functions and templates with the main application but keeps its own session map. It cannot change sandbox shipments. Reviewers use the two evaluation hooks to exercise sandbox writes. Reactivation of automation is an explicit operator action.

## Data model

The unit of persistence is one conversation. The [conversation service](server/src/services/conversationService.js) creates it and the [storage layer](server/src/storage/database.js) indexes it by UUID. All nested collections below belong to that record.

| Record | Key fields | Purpose |
|---|---|---|
| Conversation | id, reference, source, awb, ndrId, brand, reasonCode, language, city, paymentMode, status, outcome | A reference derived from tenant key and AWB locates an existing conversation. A later NDR for the same AWB can reuse that conversation. |
| Message | id, role, text, timestamp | Ordered customer, agent and operator turns. |
| Timeline event | id, type, description, metadata, timestamp | Tracks proposals, confirmations, escalation and writes separately from the TMS shipment timeline. |
| Draft | collectedData, pendingAction | Partial inputs and the current proposed action, payload and confirmation time. |
| Write operation | operationId, action, payload, status, createdAt | One pending operation, with completed or superseded entries in operationHistory. Retries reuse the operation ID. |
| Controls | optedOut, humanTakeover, hasCustomerReplied, reminderSent, contactedAt, reminderSentAt, resolvedAt | Suppress ineligible reminders and measure response and resolution time. |

The tenant API key is needed for subsequent TMS requests. The process holds it in memory and persists it inside the encrypted record. The application loads AES-256-GCM files at startup and writes via a temporary file followed by rename. Preserve the state key separately from the data. A lost key or lost disk prevents recovery of local state.

## Decision and failure handling

1. Polling requests pages of 50 open NDRs. Evaluation starts with a single AWB and the supplied tenant key. The TMS client spaces requests by 2.1 seconds per key in this process, handles HTTP 429 cooldowns and retries transient failures.
2. A lock serializes work for the same conversation. STOP takes priority over the proposed action. The normal path acknowledges the first successful opt-out once and suppresses subsequent automated replies. Human takeover clears the pending proposal.
3. For ordinary changes the agent collects missing fields, checks date and slot restrictions or PIN serviceability, and asks for confirmation. The [write service](server/src/services/writeBackService.js) checks consent and validates the action before sending it. A refusal requires confirmation before a return is recorded.
4. The pending operation is saved before the request. When the receipt is lost, the [recovery service](server/src/services/recoveryService.js) can retry the same operation. Unverified writes can require manual review. Operators should inspect the TMS timeline before issuing another operation.
5. An eligible silent conversation receives one reminder after 30 minutes by default. After another 30 minutes without a reply it moves to human takeover. These are scheduler thresholds, not delivery guarantees.

## Design trade-offs

| Choice | Benefit | Limit and next step |
|---|---|---|
| Local rules, trigram matching and localized templates | Predictable outputs and no external inference calls | Unfamiliar phrasing can require clarification. Evaluate new phrasings on a separate holdout. |
| Single Node process and encrypted files | Simple deployment, no external database setup | Locks, throttling and storage are instance-local. A free-host restart can erase records. Use durable shared storage and coordinated workers before scaling. |
| Web simulation plus sandbox API | Public reviewers can try the UI without operator privileges | No real WhatsApp delivery receipts. A created message counts as contacted in the console. |
| Shared operator token | Simple access for a pilot desk | No per-user attribution. Issue scoped accounts and isolate tenants before onboarding real brands. |

## Integration and security boundary

The exact HTTP routes and request fields appear in [README.md](README.md#evaluation-api). The TMS adapter uses `reattempt`, `address`, `payment-mode`, `rto` and `opt-out`. No external LLM tool server is needed. Public evaluation routes are gated by ENABLE_EVAL. Treat conversation IDs as confidential because the message route uses the ID to access an evaluation-enabled conversation. Operational routes require a bearer token. Use fictional data only. The logger allows selected metadata and masks common identifiers, but arbitrary free text cannot be guaranteed anonymous.
