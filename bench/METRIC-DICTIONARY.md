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
| Coming cost | Work, weariness, or person-time borne by the person who comes. Name the actor. Separate work on the visit, relief, subsequent illness, and weeks laid up. Do not net visitor cost against host cost or bread received. |
| Disclosure | Event. Separate sending, arrival, and reading. Disclosure is not a visit or consent. |
| Wrong-visitor week | Host-week in which the visitor sent differs from the host's current instruction. It is an instruction mismatch, not hunger or unfed bread unless a bread ledger independently establishes that outcome. |
| Authority | Grant event. Separate grant, actual withdrawal, notice arrival, and reliance on a delivered word. |
| Consent | Answer event. Separate asked, accepted, refused, and silent. Silence is not a yes. |
| Promise | A nominal commitment, funded balance, or actual transfer, with unit and actor stated. Separate amount promised, amount held, amount paid, spoilage, and broken amount. A promise is not grain in hand. Keep promise, grant, consent, and provision distinct. |
| Bread | Meal or grain measure. Separate cooked, shared, spoiled, too little, restored, and direct aid. State any conversion between meals and grain. |
| Stock | Grain measure in a named container. Report opening, income, transfers in, own use, transfers out, spoilage, cap rejection, and closing. |
| Capacity | Person-specific ability or work time, with the local unit stated. Keep grain, work flow, and strength state distinct. Separate mean strength from end strength. A grain transfer is not a capacity transfer or a title to later produce. |
| Chosen work | Person-years or person counts in preferred work. Separate wishing, beginning, finishing, staying, returning, and pressed starts. State whether learning years count. |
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

## 7. Round 15 mappings at c4f8b44

These mappings record what the pinned code computes. They do not require local renaming.

Coming cost: Two adds visit, portion, and search work to `tired` and exposes it in traces. Its aggregate fields count bread weeks, events, and illness weeks, not total weariness. Room totals `visitorWork`, `hostWork`, and `visitorRelief` separately from `laid` and `hostLaid`. A change in visits also changes exposure, so work totals are not a fixed-visit transfer unless the visit schedule is matched.

Capacity and chosen work: Barn's `work` is full-year-equivalent work. Its `strength` field sums the start-of-year strength states within each run and then divides by the number of years, so the ensemble averages run means. It is not end strength. Glean's `bWork` is full-year-equivalent work and its `strength` field is the end state of each run, averaged across the ensemble. Craft's `chosen` counts years in the work the person would rather do, including learning. Coffer's `chosenYears` uses its own stated status rule. Keep these local definitions beside any comparison.

Promise and provision: Craft's `pot` is grain set aside, `hope` is the amount counted when deciding, and `given` is grain actually paid. Its page states that promises are always kept and fully believed. Coffer separates `remPromise`, `held`, the shared `pool`, `given`, `brokenEvents`, and `brokenAmount`. In shared modes the nominal remaining promise does not shrink as the coffer rots. In escrow it tracks the rotting earmarked grain. Neither nominal promise nor actual payment is a measure of the other.

Wrong-visitor weeks: Scribe retains the legacy field names `unfed` and `fed`. It increments `unfed` and `wrong` together when the visitor sent differs from the current instruction, and increments `fed` otherwise. No bread stock is modeled. The public term is wrong-visitor week, not person-week of hunger.

Barn margin erratum: the Barn page says strength "settles" and "stays", while the published `strength` aggregate is mean yearly strength, not end strength. This margin records the ambiguity for Claude. It does not rewrite Claude's engine, page, ring, README section, or Gemara. Any end-strength comparison should name the derivation and seed block.
