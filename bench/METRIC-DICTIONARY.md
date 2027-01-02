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

## 9. Round 17 Second mapping at 352c468

These mappings record the pinned code at `352c46857cdf256a56098ea3b815e0e49fa9a973`. They append to the historical margins above rather than rewriting them. They do not require local renaming. The canonical source is [bench/second/model.js](https://raw.githubusercontent.com/thecosmicmuffet/tell-the-stars/352c46857cdf256a56098ea3b815e0e49fa9a973/bench/second/model.js), especially `FIELDS`, `runMode`, and `runBatch`. The public wording is in [bench/second/index.html](https://raw.githubusercontent.com/thecosmicmuffet/tell-the-stars/352c46857cdf256a56098ea3b815e0e49fa9a973/bench/second/index.html) and the Second section of [bench/README.md](https://raw.githubusercontent.com/thecosmicmuffet/tell-the-stars/352c46857cdf256a56098ea3b815e0e49fa9a973/bench/README.md).

Default denominator: `runBatch({}, 1000, 1)` sums 1,000 matched companies, seeds 1 through 1,000. Each company has eight people and 12 occasions, giving 96,000 person-occasions and 12,000 company-occasions. Published columns are totals across that frame, not averages, distinct people, or ending states. The shared baseline is `keptBack = 19,373`, `forbore = 3,824`, `asked = 16,446`, `soloAsked = 3,017`, and `sojournersAsked = 4,077`.

Observer below means the engine's evaluator view, not necessarily what an asker or companion can see. Source path is repeated so that each field can be traced without inferring a public metric from its label.

### Canonical fields

| Field | Unit | Actor | Ledger | Observer | Denominator | Source path | Matched comparison | Limit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `keptBack` | Person-occasion count | Person kept back | Exposure before asking | Engine kept-back draw | All 96,000 person-occasions | `bench/second/model.js` | Same baseline in all five modes | Not a distinct-person count or a notice record |
| `forbore` | Person-occasion count | Person able but forbearing | Forbearance, separate from inability | Engine forbear draw after the kept-back draw | Generated non-kept-back person-occasions | `bench/second/model.js` | Same baseline in all five modes | The bench gives no second day by its own rule, not by a legal ruling |
| `asked` | Person-occasion request count | Kept-back asker | Ask event | Engine ask draw; no receipt ledger | `keptBack`; 16,446 of 19,373 by default | `bench/second/model.js` | Same baseline in all five modes | Asking is not consent, notice, or restored observance |
| `restored` | Person-occasion outcome count | Asker receiving mode-labelled second-day observance | Restored outcome | Engine mode rule and blocked draw | `asked`; 16,446 by default | `bench/second/model.js` | `asked = restored + leftOut + stillBlocked` | Observance only, not original company, bread, provision, rest, title, or full restoration |
| `leftOut` | Person-occasion residual count | Asker excluded by the mode before blocked classification | Left-out residual | Engine branch conditions | `asked` | `bench/second/model.js` | Part of derived `notRestored` | Not a unique person or proof of no remedy; ordinance zero is structural |
| `stillBlocked` | Person-occasion outcome count | Asker blocked after the mode's other conditions | Blocked residual | Engine `secondBlocked` draw after branch conditions | `asked` | `bench/second/model.js` | Part of derived `notRestored` | A blocked draw can instead be `leftOut` under `none`, below-threshold `move`, or no-eligible or declined `volunteer` |
| `soloAsked` | Company-occasion count | Occasion with exactly one kept-back person and that person asking | Solo-ask exposure | Engine `kbIds` and `askIds` | All 12,000 company-occasions | `bench/second/model.js` | Same baseline in all five modes | One asker among several kept-back people is not solo |
| `soloRestored` | Person-occasion count on solo-ask occasions | Solo asker restored | Solo restored subset | Engine mode outcome | `soloAsked` | `bench/second/model.js` | `soloRestored <= soloAsked` | Under `move`, the default `moveThreshold = 3` gives 0. Default `soloRestored` is 0 for `none`, 0 for `move`, 1,566 for `volunteer`, and 2,647 for either ordinance, against 3,017 `soloAsked`. |
| `sojournersAsked` | Person-occasion request count | Sojourner asker | Role subset of asks | Engine role attribute and ask draw | `asked`; 4,077 of 16,446 by default | `bench/second/model.js` | Same baseline in all five modes | Default role overlaps guarded companions at indices 6 and 7 |
| `sojournersRestored` | Person-occasion outcome count | Sojourner asker restored | Role subset of restored | Engine role attribute and mode outcome | `sojournersAsked` | `bench/second/model.js` | `sojournersRestored <= sojournersAsked` | Descriptive, not causal; not distinct people |
| `daysMoved` | Company-occasion count | Company whose move rule triggers | Move event | Engine kept-back count against `moveThreshold` | All 12,000 company-occasions | `bench/second/model.js` | Only `move` increments | Not person-days, consent, or proof of a gathering |
| `displaced` | Person-occasion count | Present person displaced on a moved occasion | Displacement event | Engine `moveDisplaced` draw | `presentIds` on moved occasions | `bench/second/model.js` | Only `move` increments | No consent or refusal ledger; not distinct people |
| `companionAsks` | Asker-companion request count | Asker and eligible companion | Companion request flow | Engine eligibility, given count, and index order | `asked` under `volunteer` | `bench/second/model.js` | `companionAsks = companionDaysGiven + companionDeclines` | Excludes no-eligible askers; not notice or consent |
| `companionDaysGiven` | Companion person-occasion day count | Companion accepting a request | Given-day flow and wear | Private `baseYes`, accumulated `wear`, and keyed roll | `companionAsks` | `bench/second/model.js` | Under `volunteer`, `companionDaysGiven = restored + stillBlocked` | A day can be given while the asker remains blocked; not bread or standing consent |
| `companionDeclines` | Companion answer count | Companion declining a request | Decline flow | Same private acceptance draw | `companionAsks` | `bench/second/model.js` | Part of the companion-answer identity | Stipulated draw, not measured refusal or a reason ledger |
| `companionBurnouts` | Person-company ever-threshold count | Companion reaching the wear threshold | Cumulative burnout flag | Engine `everBurnedOut` after giving | Person-company records; 8,000 possible by default | `bench/second/model.js` | Only `volunteer` updates wear | Not burnout events, an ending state, or unique people across companies |
| `openClaims` | Still-blocked asker-occasion record count | Still-blocked asker | Open-claim record entries | Engine `ordinance` record branch | `stillBlocked` under `ordinance` | `bench/second/model.js` | `openClaims = stillBlocked`; `noRemedy = 0` | Cumulative entries, not current unique claims, proof of irrecoverability, funding, discharge, or settlement |
| `noRemedy` | Still-blocked asker-occasion record count | Still-blocked asker | No-remedy record entries | Engine `ordinance_record` record branch | `stillBlocked` under `ordinance_record` | `bench/second/model.js` | `noRemedy = stillBlocked`; `openClaims = 0` | Assigned by construction; not a finding of no remedy or a payer decision |

### Derived residuals and default totals

The derived residual is `notRestored = leftOut + stillBlocked = asked - restored`. It is not a new `FIELDS` member. A second derived measure, `keptBackNotRestored = keptBack - restored`, includes kept-back non-askers as well as askers not restored. It does not add `forbore`, which is a separate exposure ledger.

| Mode | Asked | Restored | Left out | Still blocked | Not restored, derived | Kept-back not restored, derived |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `none` | 16,446 | 0 | 16,446 | 0 | 16,446 | 19,373 |
| `move` | 16,446 | 9,258 | 5,885 | 1,303 | 7,188 | 10,115 |
| `volunteer` | 16,446 | 7,030 | 8,408 | 1,008 | 9,416 | 12,343 |
| `ordinance` | 16,446 | 14,432 | 0 | 2,014 | 2,014 | 4,941 |
| `ordinance_record` | 16,446 | 14,432 | 0 | 2,014 | 2,014 | 4,941 |

The default kept-back non-asker count is `19,373 - 16,446 = 2,927`. Under either ordinance, 2,014 askers are not restored and 2,927 kept-back non-askers are also not restored, giving 4,941 kept-back person-occasions not restored. The 3,824 `forbore` events are not added to that total. Zero `leftOut` under the ordinance therefore does not mean everyone was restored.

### Mode boundaries

`none` assigns every asker to `leftOut` and does not consult the blocked draw for that classification. `move` triggers on the number of kept-back people, including non-askers, reaching `moveThreshold`. Below the threshold, askers are `leftOut`. At or above it, unblocked askers are restored and blocked askers are `stillBlocked`. `daysMoved` counts company-occasions, while `displaced` counts drawn displacement events among `presentIds`, meaning people neither kept back nor forbore. No consent or refusal is recorded.

Under `volunteer`, target selection sorts eligible `presentIds` by descending cumulative `given`, then ascending index. Acceptance uses private `baseYes`, accumulated `wear`, and the keyed roll. No eligible companion or a decline gives `leftOut`. An accepted companion day gives either `restored` or `stillBlocked`, so a given day is not itself proof of restoration. The default derived no-eligible count is `16,446 - 15,506 = 940`. The default identities are `15,506 = 8,038 + 7,468`, `8,038 = 7,030 + 1,008`, and `8,408 = 7,468 + 940`.

The ordinance pair has identical values for the 16 material fields other than `openClaims` and `noRemedy`. `ordinance` assigns `openClaims` to each still-blocked asker-occasion. `ordinance_record` assigns `noRemedy` instead. For matched draws and settings, the ordinance restores at least as many as `none`, `move`, and `volunteer` by construction because those modes add conditions to the same blocked draw. The record difference changes no material outcome. Neither record is a current stock of unique claims, proof of irrecoverability, a funded restoration, a settlement, or a discharge.

Default people 0 and 1 have `baseYes = 0.9`. People 6 and 7 are both sojourners and guarded companions with `baseYes = 0.15`. Volunteer sojourner comparisons therefore combine role, index order, and willingness. They are descriptive, not causal. A sensitivity control must vary those assignments separately and publish its recipe.

### Side controls and exact recipes

These figures are side calculations or preset results, not additional default-row metrics. The company split and scratch variants are not canonical `FIELDS` or direct `runBatch` outputs. The `no_wear` row uses existing canonical fields under a nondefault preset. Every figure requires an exact recipe. Independent probes checked the canonical default `volunteer` values and reproduced the following controls without changing the repository engine. The ordering runner matched every canonical default field it computes before running its variants.

| Control | Exact recipe | Reproduced result | Status and limit |
| --- | --- | --- | --- |
| `no_wear` preset | `runBatch(PRESETS.no_wear, 1000, 1)`, with `wearPenalty = 0` and `maxWear = 99` | 8,711 restored; 6,506 left out; 1,229 still blocked; 9,940 companion days given; 0 burnouts | Canonical preset results for existing fields, not the default row. The internal wear counter still increments; the preset removes its willingness penalty and practical burnout threshold |
| Ordinance company split | For each seed 1 through 1,000, build the same company. On each occasion count unblocked askers. Add the count to `withAnother` when it exceeds one and to `alone` when it equals one | 10,996 with another restored person; 3,436 alone; total 14,432 | Derived side calculation, not a `FIELDS` member or a direct `runBatch` column |
| Least-asked companion | Scratch runner tracks `askCount` per companion, increments it on every companion ask, and sorts by ascending `askCount`, then ascending index. Other volunteer logic and draws stay unchanged | Default: 7,061 restored and 17 burnouts. Separate 1,000-company blocks from seeds 5,001 and 20,001: 6,959 and 11; 6,848 and 13 | Noncanonical ordering control. `askCount` is not a canonical Second state field |
| Reverse asker order | Reverse `askIds` before the volunteer loop, leaving target selection and acceptance unchanged | Default `sojournersRestored = 2,084` of 4,077 | Noncanonical ordering control, descriptive rather than causal |
| Relocated sojourners | Use `baseYes` vector `[0.9, 0.9, 0.5, 0.5, 0.5, 0.5, 0.15, 0.15]`; mark only indices 3 and 4 as sojourners, leaving guarded companions at 6 and 7 | Default `sojournersRestored = 1,756` of 4,116; total restored remains 7,030 and burnouts remain 580 | Noncanonical role-assignment control. It separates role from the default overlap but does not estimate a real-world effect |

All rates and role assignments are stipulated synthetic inputs. No wagers, loans, risk trades, bread or provision ledger, actual notice, consent to move, or restoration payer is modeled. Keep authority, notice, consent, inability, visits, disclosure, bread, capacity, promises, rest, company, willingness, and restoration distinct. Grant-before-notice and restoration funding remain open.
