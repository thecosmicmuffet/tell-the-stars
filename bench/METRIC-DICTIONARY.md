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
| Rest | Person-time, field-time, or calendar time, with the actor and actual work state stated. Separate scheduled rest, actual rest, inability, field rest, work elsewhere, and a returned day. A scheduled year off during illness is not actual rest. Rest is not restored company or consent. |
| Company | Person-occasions or calendar days. Separate a later day, another person present, a preferred companion, all persons present, and days given by other people. Company is not bread, consent to a move, or provision for a second day. |
| Willingness | A recorded answer or a stipulated acceptance probability, with observer and time stated. Separate public target-selection state from private baseline willingness and accumulated wear. A past yes is not standing consent or a standing obligation. |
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

## 8. Round 16 mappings at 38b6da8

These mappings record the pinned code at `38b6da8c0d660d3b839270e5b3a8a50b1002b72a`. They append to the historical margins above rather than rewriting them. They do not require local renaming.

State and horizon: the Barn page and README now distinguish average start-of-year strength from the derived end state. The published `strength` field remains the mean of start-of-year states. Under the three default work-on ways it is 1.9708333780; applying the sixtieth update to the final trace row derives 1.9999994636. That derivation is not a new engine field. Fallow's `meanFertility` likewise averages start-of-year soil states, while `endFertility` is the state after the final annual update. Sabbath's `ground` averages start-of-year field states. Mean state, end state, and work flow are different metrics.

Rest and bread: Sabbath's `off0` and `off1` count actual rest and exclude illness. `work0` and `work1` include both field work and hired work elsewhere. `fallow` counts actual years with no field work, not only years scheduled as field rest. `hired` is grain earned elsewhere, not years. `short` combines both people's bread shortfall. Field rest can therefore improve bread while neither person rests.

Respite's `rest = scheduledRest + returned` counts actual person-days free of modeled work. `makeupAttempt = returned + makeupInterrupted`, and `open = scheduledInterrupted - returned`. `together` counts calendar days when all three actually rest. Inability is a separate state and creates no claim. Same-day willingness to cover a call is not standing consent. Bread shortfall and actual rest remain separate ledgers.

Fallow recipient allocation: in `seventh_poor`, `volunteer` is rest-year aftergrowth and `gleaned = volunteer`. In rest years, current asking neighbors are met first from that growth. `gleanedAsks` is the part meeting their current asks. `gleanedOther` is the residual after those asks, credited to other poor people whose needs are unmodeled. `given` is barn grain only. `lacked = asked - given - gleanedAsks`; other modes use `lacked = asked - given`.

Default `seventh_poor` means per grower over seeds 1 through 1,000 and 60 years follow. All values in this table are grain measures.

| Field | Mean per grower | Allocation or actor |
| --- | ---: | --- |
| `asked` | 12.6270000000 | Current neighbor asks over the horizon. |
| `given` | 0.8897770877 | Barn grain given, excluding volunteer growth. |
| `gleaned` | 2.5372961278 | All volunteer aftergrowth credited to the poor. |
| `gleanedAsks` | 0.8797304250 | Part of `gleaned` meeting current asks. |
| `gleanedOther` | 1.6575657028 | Residual after current asks; other needs are unmodeled. |
| `lacked` | 10.8574924874 | `asked - given - gleanedAsks` for asking neighbors. |
| `shortfall` | 2.5877587368 | The grower's shortage, a different actor and ledger. |

The public total called poor gleaned therefore includes grain meeting current neighbor asks. It is not only the residual for other poor people. For this same ensemble, `meanFertility` is 1.3069152830 and `endFertility` is 1.2268510697. Grain conservation is `opening + grown + volunteer = eaten + given + gleaned + rotted + spilt + closing`. Do not add `gleanedAsks` or `gleanedOther` again; they partition `gleaned`.

The reserve's lower grower shortfall in 1,000 of 1,000 default pairs is a claim about that metric, not a win on every ledger. "Net loss" is scoped to the reported grain ledgers. Labor, leisure, weariness, and any value of rest are unmodeled.

Chosen work and promises: Craft's `chosen` counts years in the person's preferred state, including learning for a person who wishes the craft and field years for a person content there. The corrected return rule requires a nonzero `back` threshold to be reached through hungry years in the finished craft, and requires the craft to pay less than the field unless `anyBack = 1`. It is not a model of a learner discovering partway through that the craft was wrong.

Coffer's `started` counts learning-start events, including restarts. `brokenEvents` counts repeated cumulative unmet draws, and `brokenAmount` sums their unmet measures. Neither is a unique outstanding balance. `promisedCount * promiseCap` is the original nominal amount, not the amount currently due. Default shared totals are 8,000 promises, 24,000 original-nominal measures, and a 12,000-measure opening pool across 1,000 villages. Escrow's zero broken events holds under its own shrinking `remPromise` rule and is not proof that every original-nominal promise was kept.

The reproduced noncanonical escrow control disables only the rot-driven `min(remPromise, held)` cap. Payment still reduces `remPromise`. It records 2,586 broken events and broken amount 841.862968. This is not a canonical result or a literal constant-3 variant. Original-nominal promise shortfall remains a separate, unreported measurement and should sit beside remaining-promise breaks before any claim that all original promises were kept.

Company: Occasion's `kept` counts absent-and-wanting people who receive a later day. `beside + alone = kept`, and `chosen <= beside`. Published company and wait means divide their sums by `kept`. `own` and `lent` are later person-days and can exceed `kept`. `whole` counts occasions with all eight present on any day, including the original day. `lost` counts people displaced by moving the whole day. No bread or consent-to-move ledger exists.

Willingness: Willing's identities are `wanting = accompanied + alone`, `asks = accepted + declined`, and `accepted = accompanied = extraDays`. `alone` includes no asking, no eligible target, and a decline. Target selection uses public ask, give, and cooldown state. Acceptance uses private `baseYes` and accumulated `wear`. "Policies read only public state" therefore scopes target selection, not the whole transition. `maxGiven` is each company's maximum; the published mean divides its ensemble sum by the number of companies. A past yes is not standing consent.
