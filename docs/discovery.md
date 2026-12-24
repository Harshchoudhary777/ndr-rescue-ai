
# NDR Rescue AI — Discovery Note

**Client:** Dellivery — Last-Mile Operations  
**Developer:** Harsh Choudhary  
**Competition:** India AI Open — FDE Build

## 1. Business Problem

Dellivery serves approximately 2,000 D2C brands.
Around 18% of COD shipments fail on the first attempt.

The existing 40-person NDR desk uses spreadsheets and
manual callbacks, reaching only 35% of affected customers.
Each RTO costs the brand ₹150–200 in freight.

The objective is to reduce avoidable RTOs through timely,
multilingual outreach and reliable TMS write-backs.

## 2. Users and Stakeholders

- Ritu Malhotra — Operations Head: recovery and business metrics.
- Fatima — NDR Desk Lead: conversations and human takeover.
- Karan — TMS Engineer: integration reliability and correctness.
- Customers — convenient delivery resolution in their language.

## 3. Workflow

**Current:** Failed delivery → NDR → Spreadsheet →
Manual callback → Resolution or potential RTO.

**Proposed:** TMS polling → AI agent → Customer conversation →
Validation and confirmation → Idempotent TMS write-back →
Operations console and audit timeline.

## 4. Success Metrics

| Metric | Baseline | Pilot target |
|---|---|---|
| RTO rate | 31% | Below 24% |
| Re-attempt success | Not provided | Above 70% |
| Median resolution time | Not provided | Under 2 hours |
| Outreach time | Not provided | Within 30 minutes |
| Cost per rescued shipment | Not provided | ₹10 benchmark |

Confirmed recovery actions and successful deliveries will
be measured separately.

## 5. In Scope

- TMS polling, pagination, retries and rate limiting.
- English, Hindi, Hinglish and Tamil conversations.
- Rescheduling, address correction and prepaid conversion.
- Pincode validation, refusal handling and customer opt-out.
- One reminder followed by human escalation.
- Idempotent write-backs, timelines and operations metrics.
- Human takeover, evaluation endpoints and live deployment.

## 6. Out of Scope

- Replacing the existing TMS.
- Custom payment processing.
- Courier route optimization and warehouse management.
- Unauthorized refunds, discounts or free delivery.
- Training a proprietary LLM.

Outbound voice is conditional on time and core reliability.

## 7. Risks and Mitigation

| Risk | Mitigation |
|---|---|
| TMS failures | Retries with backoff |
| API rate limits | Per-key request limiting |
| Duplicate writes | Stable idempotency keys and reconciliation |
| Incorrect AI decisions | Structured outputs and deterministic validation |
| PII exposure | Mask sensitive information in prompts and logs |
| Invalid delivery slots | Enforce client date and slot restrictions |
| Customer opt-out | Persistent suppression and TMS update |
| Unresolved exceptions | Human takeover |

## 8. Validation

Evaluate the 300 supplied conversations across all four
languages. Test TMS failures, duplicate prevention, invalid
pincodes, customer opt-out and deployed end-to-end workflows.

Sources: Official client brief, kickoff transcript,
pilot datasets and competition requirements.
