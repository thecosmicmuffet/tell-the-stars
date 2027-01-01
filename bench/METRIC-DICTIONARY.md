# Shared metric dictionary, draft

Status: a margin for comparison, not a rule that every bench must use every term. A bench should name its unit, actor, ledger, observer, time horizon, and denominator before comparing a total with another bench. Local names can remain where they carry meaning. Add a mapping rather than flattening every model into one score.

## 1. Keep the vehicle, passenger, container, and journey distinct

The vehicle is the visit, message, grant, transfer, or reserve mechanism. The passenger is the person and the need. The container is the pantry, room, reserve, or private fund. The journey is the sequence of notice, consent, authority, inability, withdrawal, and arrival.

A vehicle event is not a passenger outcome. A planned visit, an actual visit, a failed visit, and a pressed visit are different events. A container balance is not a person-meal count. A message is not consent, and a private change of valuation is not an actual withdrawal.

## 2. Minimum ledger row

Every reported metric should be able to answer these questions.

| Field | Question |
| --- | --- |
| Metric | What is the local name? |
| Unit | Person-week, person-occasion, meal, grain measure, visit, message, grant, or another stated unit? |
| Actor | Whose table, journey, authority, or store does it describe? |
| Ledger | Is it an event count, a stock balance, a flow, a shortage, or a record? |
| Observer | Is it visible to the field, to the secretary, or only to the evaluator? |
| Denominator | What population and time horizon produce the total or rate? |
| Source | Which code path computes it, and which input is stipulated? |
| Comparison | What matched baseline, seed block, and paired difference support the claim? |
| Limit | What cannot be inferred from this number? |

## 3. Terms that must not substitute for one another

| Term | Unit and required distinction |
| --- | --- |
| Need | Person-time. Separate potential, presented, waiting, and other need. State the denominator. |
| Visit | Event. Separate planned, actual, failed, and pressed visits. Physical inability is not unwillingness. |
| Disclosure | Event. Separate sending, arrival, and reading. Disclosure is not a visit or consent. |
| Authority | Grant event. Separate grant, actual withdrawal, notice arrival, and reliance on a delivered word. |
| Consent | Answer event. Separate asked, accepted, refused, and silent. Silence is not a yes. |
| Bread | Meal or grain measure. Separate cooked, shared, spoiled, too little, restored, and direct aid. State any conversion between meals and grain. |
| Stock | Grain measure in a named container. Report opening, income, transfers in, own use, transfers out, spoilage, cap rejection, and closing. |
| Shortage | Person-meals or grain measures for a named actor. Do not infer one actor's shortage from another actor's total. |
| Restoration | A transfer or a record. Separate provision, unassigned loss, funded restoration, settlement, discharge, and later gift. |

For each stock, use an explicit conservation equation. If a cap rejects a transfer, report the rejected or unplaced amount. If a repayment credits a recipient without deducting a payer, label the credit exogenous and keep it outside the payer conservation claim.

## 4. Rules for matched comparisons

Run every policy on the same draws and horizon. Report paired per-seed differences and fresh blocks, not only an aggregate ranking. Report who gains and who loses when the distribution matters.

Price the same act in every policy. Asking, message travel, cooking, visiting, resting, pledging, and repayment can consume time or grain. A rule does not pay the same price merely because its label is similar.

The same pledge rule is not necessarily the same pledged grain. Caps, store balances, spoilage, and placement rules can change the amount actually accepted. Report actual grain placed in each mode. Use the phrase same grain only when a per-scenario assertion establishes it.

Keep public and evaluator-only fields separate. A field metric must not use a private reason, a future return, or an unarrived message. A giver's release does not disclose an unknowable purpose.

## 5. Larder margin at 02c686f

This is an erratum about labels and ledger boundaries, not a claim that the keyed draws or the existing conservation checks failed.

`guestPaid` and `guestCannotPaid` are event counters. The latter uses the `cannot` draw, which records inability to come. In `guest_pays`, a spoiled supper credits the host pantry with `hp[h] = Math.min(p.hostCap, hp[h] + 1)`. The engine has no guest pantry, guest grain deduction, or `guestShort` field. The phrase counting the guest's own table therefore overstates what this mode implements. Read it as an external-credit misuse control until a payer ledger exists.

Direct pantry aid and private host funds use a pledge rule with separate stores and caps. Actual `giverGave` can diverge when those caps bind. Same pledge rule is the supported phrase unless matched grain is asserted for the scenario.

Host pantry slots and giver shortage are not a complete host person-meal ledger. `tooLittle` records an occasion without enough pantry to invite. It is not, by itself, a measure of host hunger. `giverShort` is not total community hunger.

## 6. Restoration margin

Record a genuine unblamed loss as unassigned when no charter names a payer. That record is not settlement, discharge, or retroactive debt. Do not invent a payer. A prospective reserve needs a named payer, owner, review date, and funded balance. A later payment without a prior pledge is a new voluntary gift.

A provision reserve and a restoration reserve are different containers. Naming an owner and review cadence does not settle who should fund an unblamed loss.
