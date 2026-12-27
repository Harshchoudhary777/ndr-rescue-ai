# Relay · NDR Rescue AI

[Try a customer conversation](https://relay-ndr-rescue-ai.onrender.com/demo.html) · [Operations console](https://relay-ndr-rescue-ai.onrender.com/) · [Service health](https://relay-ndr-rescue-ai.onrender.com/api/health) · [Discovery note](docs/discovery.md)

Relay helps a last-mile operations team handle failed deliveries. Customers can propose a new slot, fix an address, request online payment or confirm a return. The team can review the shipment timeline, step in and resume automation.

[Architecture diagram, data model and trade-offs](ARCHITECTURE.md) · [Environment template](server/.env.example) · [AI usage log](#ai-usage-log)

## Test logins

| Reviewer path | Access |
|---|---|
| [Public customer chat](https://relay-ndr-rescue-ai.onrender.com/demo.html) | No login. The landing page also offers **Explore customer demo**. This is simulation mode. |
| Hosted evaluation endpoints | No dashboard token. Use your own sandbox AWB and TMS key for the first request, then the returned conversation ID. |
| Operations console | Operator token required. No shared public operator password. For local testing, use the OPS_TOKEN generated in the setup below. |

## Feature status

| Area | Status and scope |
|---|---|
| Discovery | [Pilot scope, metrics and risks](docs/discovery.md) |
| TMS | Sandbox polling, pagination, retries, rate limiting and idempotent writes implemented. |
| Conversation and outcomes | English, Hinglish, Hindi and Tamil. Reschedule, correct address, request prepaid, confirm RTO, opt out, remind and escalate. |
| Operations | Protected filters, timelines, metrics, takeover, operator replies and resume. |
| Safety | Input checks, metadata allowlist, PII masking, restricted-promise checks and encrypted state. |
| Evaluation and cost | Offline replay and configurable cost model. Verified delivery costs require downstream data. |
| Extras | Serviceability checks and Hindi/Tamil script replies implemented. Per-brand policy configuration and outbound voice are outside this build. |

## Review in two minutes

1. Open the **customer demo** without signing in. Use fictional data. Choose Customer unreachable, then enter `Bhai kal subah delivery kar dena` on a day when tomorrow is a valid delivery day. Check the proposed date and slot before replying `Haan bhai confirm kar do`. Sundays are excluded.
2. Start another chat and try a change of address. Inspect the decision and activity timeline. The public demo simulates shipment changes and uses separate sessions. Demo interactions do not populate the operations dashboard.
3. For sandbox writes use the evaluation endpoints below. The dashboard requires a private operator token. A reviewer can also run an isolated console locally with their own sandbox tenant and locally generated operator token.

## How a decision reaches the TMS

| Stage | Implementation | Responsibility |
|---|---|---|
| Intake | [Polling job](server/src/jobs/ndrPollingJob.js) | Page through open NDRs and check the tenant-specific shipment reference before starting a conversation. |
| Understanding | [Agent engine](server/src/agents/agentEngine.js) | Detect language, classify intent, extract entities and ask for clarification when uncertain. |
| Decision | [Orchestrator](server/src/services/orchestratorService.js) | Apply opt-out and safety rules, maintain conversation state and request confirmation for a proposed change. |
| Validation | [Validation](server/src/services/validationService.js) | Enforce IST delivery windows, check address fields and query PIN serviceability. |
| Write-back | [Write service](server/src/services/writeBackService.js) | Persist the operation and reuse its ID when retrying a write. |
| Exceptions | [Takeover](server/src/services/humanTakeoverService.js) · [Reminders](server/src/jobs/reminderJob.js) | Pause automation during takeover. For eligible silent customers, send one reminder and escalate after a further delay. |

The runtime uses local rules, character-trigram similarity and language-specific templates. A similarity match can trigger clarification. It cannot authorize a shipment change. No third-party LLM key is required.

## Run locally

Use Node.js 22.12 or compatible Node 22, npm and a sandbox account. Run the following from the repository root on a fresh checkout.

```bash
cd server
npm ci
cp -n .env.example .env
openssl rand -hex 32
openssl rand -hex 32
```

Use the two independently generated values for `OPS_TOKEN` and `STATE_KEY` respectively. Keep them private. To obtain a tenant, use the [TMS sandbox](https://d2fx6o52qv8n2b.cloudfront.net/) endpoint `POST /v1/sandbox/tenants` with JSON `{"name":"Relay review"}`. Keep the returned API key out of source control.

| Setting | Value |
|---|---|
| TMS_BASE_URL | Keep the sandbox URL in the template |
| TMS_API_KEY, TMS_TENANT_ID | Your own tenant credentials |
| ENABLE_EVAL | Set to `true` for evaluation |
| POLL_TMS | Set to `true` for automated intake, or leave off for focused API tests |
| DATA_DIR | Private writable directory for encrypted local state |
| PILOT_TOTAL_COST_INR | Optional documented cost for the exact analytics cohort. Leave blank if unknown. |

Run `npm run dev` from `server/`. Open [the local dashboard](http://localhost:5000/) with your operator token or [the local demo](http://localhost:5000/demo.html). On Render, use root directory `server`, build `npm ci`, start `npm start`, health path `/api/health` and environment variables set in the service.

## Evaluation API

Use the deployment origin **https://relay-ndr-rescue-ai.onrender.com** and JSON content type. Never send an ops token as a TMS key. Use a fresh sandbox AWB for each independent scenario.

| POST path | JSON request | Response |
|---|---|---|
| `/api/eval/conversations` | `{"awb":"<sandbox AWB>","tms_api_key":"<sandbox key>"}` | `conversation_id` and `messages` |
| `/api/eval/conversations/{id}/messages` | `{"text":"Please deliver tomorrow morning"}` | `messages`, an array of objects with a `text` field |

Check the proposed action first. After confirmation, query the sandbox shipment and inspect its timeline. An HTTP 200 alone does not establish that a shipment changed. A prepaid request may produce `PAYMENT_LINK_SENT` and `PREPAID_PENDING`. Payment settlement is a separate event.

## Reproduce the evaluation

Run from `server/`. Supply your own copy of the official pilot pack v1.1. Reading ZIP files requires Python 3. A path to the extracted JSONL also works.

```bash
node scripts/relay-eval.cjs /path/to/dellivery_pack_v1.1.zip
node scripts/rescue-cost.cjs
```

The supplied development set improved from **256/300 to 300/300** after address parsing and one-time opt-out acknowledgement changes. The replay simulates TMS operations. [Evaluation, economics, AI use and limitations](docs/pilot-review.md) explain how to interpret these results.

## Deployment boundaries

The public web chat is a simulation. The evaluator talks to the hosted sandbox. Authenticated operators can take control of sandbox conversations. There is no real WhatsApp transport, payment processor or outbound voice integration. The current single-process deployment uses encrypted files and in-process locks. A free-host restart can discard local history and interrupt reminders. Use durable shared state, worker coordination and delivery receipts before a production rollout.

## AI usage log

| Work | How I used ChatGPT and Codex | How I checked the result |
|---|---|---|
| Discovery and design | Organized the kickoff constraints and explored workflow and storage trade-offs. | Compared the scope with the pilot brief and kept shipment actions behind validation and consent. |
| Implementation | Drafted Node services, multilingual rules, UI components and error-handling paths with AI assistance. | Exercised live sandbox workflows and inspected TMS status and timeline changes. |
| Debugging | Investigated rejected Hinglish confirmations, contaminated address fields and lost write responses. | Replayed the failing turns, compared individual address fields and verified a single rescheduling event after retries. |
| Evaluation and reporting | Built the offline harness, analyzed failure groups and prepared documentation. | Reran the same 300 supplied cases after fixes. Recorded simulated dependencies and separate live checks in the [pilot review](docs/pilot-review.md). |

AI assisted development. The deployed classifier runs locally. I used the TMS record to verify actions, including the distinction between a payment link being sent and a payment being settled.

## Repository authorship

This project was developed individually by Harsh Choudhary.
The first 13 commits inherited a previously configured Git
identity on my development machine. I corrected the local
Git configuration after noticing the mismatch.

A .mailmap entry records the attribution correction while
preserving the original commit history for review.
