# Relay pilot review

## Outcome evaluation

The v1.1 replay sends each supplied customer turn to the local orchestrator in order. The clock is fixed to Monday 28 December 2026, so the next two days are valid delivery days. Storage, serviceability and the TMS write boundary are simulated. Well-formed six-digit PINs are treated as serviceable offline. The harness compares actions, selected fields, confirmation order and template routing to the supplied gold outcomes. Template routing does not measure translation quality. These are development-set results after examining the failures. Hidden-test accuracy and delivery outcomes remain unknown.

| Outcome | Baseline | After fixes |
|---|---:|---:|
| Address correction | 26/55 | 55/55 |
| Opt-out | 0/15 | 15/15 |
| Reattempt | 97/97 | 97/97 |
| No reply | 21/21 | 21/21 |
| Return | 26/26 | 26/26 |
| Polite closure | 20/20 | 20/20 |
| Prepaid request | 31/31 | 31/31 |
| Redirect | 18/18 | 18/18 |
| Financial restrictions | 17/17 | 17/17 |
| **Total** | **256/300** | **300/300** |

Final language counts were English 94/94, Hinglish 88/88, Hindi 69/69 and Tamil 49/49. Eleven address cases required rejection of a malformed PIN. For live serviceability testing the sandbox rejected 110001 and accepted a valid shipment PIN. Serviceability may change.

## Cost and the ₹10 benchmark

The offline cohort contains 97 reattempts, 55 address corrections and 31 prepaid requests. That gives **183 correct recovery actions out of 300 cases (61%)**. The 61% reflects the case mix. It is not a measured reduction in returns.

Use a single cohort and time window for messaging, allocated hosting, inference, human handling and other incremental costs. Include costs for unsuccessful cases. Count each rescued AWB once. The dashboard field `costPerRescuedShipment` uses resolved recovery actions as a proxy. Only set `PILOT_TOTAL_COST_INR` when its scope matches the displayed denominator. The offline harness accepts `EVAL_TOTAL_INR` for a separately documented evaluation cohort.

| Illustrative spend | Cost per correct recovery action | Minimum verified rescues to meet ₹10 |
|---:|---:|---:|
| ₹600 | ₹3.28 | 60 |
| ₹900 | ₹4.92 | 90 |
| ₹1,830 | ₹10.00 | 183 |

The ₹1,830 ceiling assumes all 183 actions qualify as rescues. With ₹900 spend and only 75 verified rescues, the actual cost would be ₹12 per rescue. No same-cohort bill or verified downstream delivery count was supplied, so actual ₹ per rescue is unavailable. Do not enter zero for unknown spend.

From the repository's server directory, run the following example with illustrative values. Cost is entered in rupees.

```bash
node scripts/rescue-cost.cjs --actions 183 --cost 900 --rescues 75
```

To estimate incremental impact, compare matched pilot and control cohorts by brand, failure reason, geography and attempt number. Multiply **incremental avoided returns** by ₹150–₹200 and subtract total pilot cost. The dashboard freight range is an upper-bound scenario assuming every recovery avoided a return.

## What broke and how it was checked

- A natural Hinglish confirmation failed a narrow pattern. The revised rules accept complete affirmative phrases and preserve change requests for review. A live sandbox shipment showed one scheduled attempt after duplicate confirmation.
- An earlier parser let customer instructions and an invalid PIN leak into address fields. Checking just for expected words in the reply missed the error. The revised test compared the structured TMS line, landmark, city and PIN after confirmation.
- STOP suppressed all messages, including the acknowledgement expected by the pilot. The updated flow sends one acknowledgement after opt-out, then stays silent. The live regression showed one opt-out event after repeated STOP.
- A local test discarded a successful sandbox write response. One automatic retry and an explicit replay reused the operation ID. Three requests produced one rescheduling event. This test did not simulate total loss of the local disk.

## AI use and operational judgment

AI assistance supported design exploration, implementation, debugging, test scripts and documentation. I ran the checks against my local project and sandbox, inspected actual responses and revised assumptions when results disagreed. For example, the sandbox recorded a payment link rather than completed payment. Runtime decisions use local classification, structured validation and explicit consent. No customer prompt is sent to a hosted language model.

## Rollout and incident handling

Week one should track contact latency, reply rate, write errors, duplicate events, opt-out violations, takeover backlog and median resolution time. Join each AWB to its final delivery outcome before judging reattempt success or avoided returns. The four-week client targets are RTO below 24% from 31%, reattempt success above 70% and median resolution under two hours. Initial message creation alone does not establish delivery to a customer.

For a reported wrong reschedule, pause automation for the shipment, verify the confirmed slot against the TMS timeline and operation ID, and ask dispatch whether correction is still possible. Contact the customer through an authorized channel if permitted. Record the correction and investigate similar cases before re-enabling the affected flow.
