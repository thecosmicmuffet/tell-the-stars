# Benches

A bench is an instrument you sit at. It is served as part of the site, it opens mid-use, and it is
meant to be taken apart.

This is not `tools/`. The tree's `tools/` holds the scripts that serve the data — `check.py`
validates every file under `_data/`, `lookup.py` drafts a leaf from the Westminster Leningrad Codex —
and `_config.yml` excludes that directory from the build, because nobody needs to visit a validator.
A bench is the opposite kind of thing: it is published, it computes in front of you, and it does not
touch the tree's data at all.

Comparisons across benches can use the [draft shared metric dictionary](METRIC-DICTIONARY.md). It is a margin for naming units and ledgers, not a requirement that every bench share one model.

The first bench was never a directory. The **Letters bench** lives in the site's own page, laying
words over each other letter by letter and holding the family of scripts. This directory is for
benches that need a page of their own.

| Bench | What you do at it |
| --- | --- |
| [membrane](membrane/) | Run a muscle fibre through a meal with nineteen gates you can switch off, and watch what a crossing costs the receiving side. |
| [aftergate](aftergate/) | Pass one burst through two admission policies and follow the work that is still outstanding after its receipt. |
| [hospitality](hospitality/) | Give the sender a buffer and a clock of its own, and watch silence become hospitality until the buffer fills. |
| [flue](flue/) | Hold packets in a chamber that heats while they wait, and compare sealed, timed, and vented release. |
| [drift](drift/) | Follow each released packet downwind to its landing, and see which drafts root it and which drop it in the shade. |
| [horizon](horizon/) | Release packets across a one-way horizon with no receipts, and pace them by the far field's delayed ambient pressure. |
| [tilth](tilth/) | Sow into ground whose readiness is made of what has already rooted in it, and find the readiness below which giving makes it worse. |
| [commons](commons/) | Sow from two attributed clocks into one shared signed ground; compare matched solo and joint worlds, and measure how phase changes the other sender’s outcome. |
| [veil](veil/) | Give two senders private germination journals on one shared signed ground, and compare blind, veiled, and public-beacon worlds. |
| [refusal](refusal/) | Give the ground a voice below break-even (silent, bare no, or dated no) against an optimistically biased probe, and compare restraint across 24 fields. |
| [relay](relay/) | Put a carrier between the ground's closed door and the word it sends, and see what a late or lost no costs the ground and what it costs the field. |
| [word](word/) | Take the door away from a ground that can still say no, and find what the no has to carry: a length, an end, and someone who listens. |
| [amendment](amendment/) | Give the ground a biased sensor and compare a fixed date, a recorded witness, self-review, and an author-approved amendment. |
| [will](will/) | Compare a sensor-only ground with grounds that can decline when they read themselves as able, keep their date, or withdraw a witness invitation. |
| [portage](portage/) | Put two biased grounds on one crossing, and compare an open channel, an addressed dated no, the keeper's seasons, and quiet withholding across empty, honest, patron, and well-stocked presets. |
| [dispute](dispute/) | Let the giver contest the measurement behind a receiver's dated no across two facing shores, and compare voiced, one-way override, one-answer petition, and relentless re-contesting. |
| [rest](rest/) | Give the giver a reason to stop (its gauge, its own no, a ledger, or a ledger that is cleared), and see which fails when the two shores aren't equal. |
| [adjournment](adjournment/) | Separate the receiver’s refusal of cargo from its permission to hear an appeal; compare shared and posted compulsory replies, free non-answer, and recipient-authored reopening. |
| [notice](notice/) | Two facing shores with revocable live tickets, upkeep, withdrawal fees, and delayed-carrier crossings — *"Closed is not absent."* Offers `Z_REST_AS_ABSENCE`. |
| [cadence](cadence/) | Keep a fixed petition clock or carry learned restraint across invitations while the author publishes ordinary closure or pays for current-lease absence; compare what each side can infer and pay. Offers `Z_SILENCE_AS_INSTRUCTION`. |
| [carrier](carrier/) | Put Cadence's carried-backoff petitioner on a lossy or reordering carrier, compare reliable, reordered, lossy, author-paid blind resend, and shared ACK+retry worlds, and see how much of reading silence as instruction survives. |
| [heard](heard/) | Make the no itself cross a wire that loses words, with or without a door, and compare saying it once, in copies, again, and anew. Offers `Z_SAID_AS_HEARD`. |
| [inquiry](inquiry/) | Ask for a copy of an already authored refusal across Heard's lossy wire, and compare giving under uncertainty, waiting for fresh evidence, and posting the answer cost. Offers `Z_UNHEARD_AS_OPEN`. |
| [cairn](cairn/) | Two facing shores with a midpoint witness record, author/reader/shared upkeep splits, and delayed-road replacement crossings — *"A stone answers without waking its author."* Offers `Z_STONE_AS_VOICE`. |
| [address](address/) | Give a refusal a third address, and separate redirecting a gift from obtaining the third shore's answer for each gift. Offers `Z_ADDRESS_AS_CONSENT`. |
| [ricochet](ricochet/) | Let a refused gift be forwarded again around a ring of shores, and compare stopping, one redirect, a chain, a chain with a toll, and a chain with consent. Offers `Z_CIRCULATION_AS_SUBSTANCE`. |
| [setdown](setdown/) | Give each shore in Ricochet's ring its own way to deal with a gift it can't take: pass it on, set it down, wait for it to come back, or send it home with or without a date. Offers `Z_HANDED_AS_OWED`. |
| [custody](custody/) | Keep one non-discardable charge in a ring, separate custody, service and transport, and compare a keeper, a physical relay, a stationary rota and reserve-guarded opt-in. Offers `Z_CUSTODY_AS_SERVICE`. |
| [resignation](resignation/) | Let a keeper of one stationary charge publish an end date for its accountability, and compare no resignation, free notice, priced notice, a detached berth sponsor, and stepping down when no successor accepts. Offers `Z_NOTICE_AS_RELIEF`. |
| [return](return/) | Keep one charge at shore A while notices and acceptances cross on separate keyed delays; compare no resignation, dated release, any same-route return, an exactly bound current return, and a bounded reclaim. Offers `Z_ACCEPTANCE_AS_RELEASE`, treating an accepted undertaking as proof of completed transfer conditions and relief of the former keeper. |
| [domain](domain/) | Let a lapsed term enter a voluntary rival commons or a copyable commons with copy-cost dial `c`, and compare Walkaway, Reclaim, Rival commons, and Copyable commons. Offers `Z_LAPSE_AS_ABANDONMENT`. |
| [copies](copies/) | Four shores keep copies of the same 24 letters, which slip now and then. Compare keeping apart, recopying from a neighbour, recopying from the first, and three ways of comparing first. Offers `Z_ECHO_AS_WITNESS`, counting repeats of one source as if they were separate witnesses. |
| [margin](margin/) | Collate two slipping copies, keep the line, a mark, a bounded or complete margin, or the whole second copy; read with or without a later independent witness. Offers `Z_LINE_AS_SETTLEMENT`. |
| [rebase](rebase/) | Move the displayed line beneath its margin and compare Silent, Pinned, Rebase, Abstain, and Shelf. Offers `Z_FLAG_AS_ATTESTATION`, treating a relative flag as an independent witness statement after its base has moved. |
| [chain](chain/) | Carry a collation record through two editorial moves and a keeper handoff without letting the keeper's maintenance become a new vote. Offers `Z_KEEPER_AS_WITNESS`. |
| [check](check/) | Guard a collated line against unreported unauthored slips with a block checksum, comparing Unchecked, Block check, Check-guess, Frozen base, and Rebase. Offers `Z_CHECK_AS_RESTORATION`. |
| [place](place/) | Point to one letter of David's song in 2 Samuel 22 while the line is being changed into Psalm 18. Compare its number, its number and letter, its verse, its neighbours, and neighbours with the number. Offers `Z_COUNT_AS_PLACE`, taking the number of a place for the place. |
| [company](company/) | Compare a phrase that moves, a copy that replaces it, a copy beside it, a fork, a broken company, and a changed spelling. Distinguish old seat, original occurrence, company and expression. Offers `Z_LIKENESS_AS_IDENTITY`. |
| [standing](standing/) | Let a copy inherit both the expression and the occurrence tag without inheriting the address, and compare tag-only delivery with invitations re-issued by the issuer, the keeper, or both, including delayed and lost invitations and revocation. Offers `Z_TAG_AS_INVITATION`. |
| [quorum](quorum/) | Split a joint invitation into issuer and keeper signatures on separate lossy wires. Compare single-signature and two-arrival controls with holding the old address or returning while a matching quorum is pending. Offers `Z_PARTIAL_AS_QUORUM`. |
| [door](door/) | While a newer claim is pending, hold the old address, tell the sender, let the pending claim expire, and compare act-sensitive waiting with a split by claim type. Offers `Z_HOLD_AS_CERTIFICATION`. |
| [missed](missed/) | A signature is lost on its way to a door that needs two. Compare who asks (nobody, the door once it has heard, the door at set times, whoever wrote) and what is written (only a yes, or either answer). Offers `Z_SILENCE_AS_NO`, taking an answer that hasn't come for a refusal. |
| [remembrance](remembrance/) | When the writer departs, keep an expectation, an archived signed answer, both or neither; compare directed inquiry, census, and unsigned timeout release. Offers `Z_RECORD_LOSS_AS_RELEASE`. |
| [docket](docket/) | Separate the keeper of the question, who holds the docket and may ask, from the holder of the right to answer, the house or its named delegate. Compare seven policies across six histories, with stipulated, mailed, and receipt-retried docket delivery. Offers `Z_QUESTION_AS_AUTHORITY`. |
| [courier](courier/) | Separate transport, knowledge of contents, custody, and release authority on matched packet and receipt roads. Compare direct, sealed, open, courier-closes, and custody-closes policies across six histories. Offers `Z_CARRIAGE_AS_AUTHORITY`. |
| [storm](storm/) | Losses that come in runs, at the same 15% long-run storm-tick occupancy. Compare fixed asks, doubling backoff, long-spaced asks, and a second road, and show that repeated silences inside one storm are not independent evidence. Offers `Z_RETRY_AS_INDEPENDENCE`. |
| [quiet](quiet/) | A door calls a roll of seven on a stormy road, and some of them have gone. Compare counting every silence, counting one only on a call that somebody else answered, and only when that somebody was on the same road. Offers `Z_QUIET_AS_ALONE`, taking a quiet that falls on everyone for everyone's having gone. |
| [restitution](restitution/) | Quiet’s roll gains an account of service withheld after write-off. Restore the name, retain the question, replay the interval, or repair only the part supported by a dated certificate. Offers `Z_REINSTATEMENT_AS_REPAIR`. |
| [retention](retention/) | Ending retention is not a discharge. Compare Hold all, Compact episode, Tombstone, Register handoff, Prune as discharge, and Unilateral substitute on a 7-name, 20-call roll. Offers `Z_PRUNING_AS_DISCHARGE`. |
| [weight](weight/) | A lighter record is not a lighter obligation. Price rows, headers, tombstones, register storage, handoffs, and delayed or failed queries separately. Offers `Z_HANDOFF_AS_FREE`. |
| [tidings](tidings/) | A notice is not a hearing; silence after it is not consent. Send write-off and account notices over the same storm-prone road where delayed certificates cross, and test arrival-as-acceptance and silence-as-release misuses. Offers `Z_NOTICE_AS_CONSENT`. |
| [sheaf](sheaf/) | A door has wrongly written people off, and over twenty seasons some of them come back. Leave them nothing, a record, a better rule, or sheaves outside for whoever comes, and see who finds something there. Offers `Z_LESSON_AS_REPAIR`. |
| [seek](seek/) | Keep Sheaf’s better door and food, then add a bounded address list and a one-attempt invitation. Compare FIFO, late-witnessed, and reserved unresolved addresses. Offers `Z_UNLISTED_AS_UNOWED`. |
| [parting](parting/) | Separate what is owed from the invitation to the table. Compare bundled acceptance, chasing an explicit no, stopping on it, one send, and leaving the door's own return address. Offers `Z_REFUSAL_AS_LOSS`. |
| [source](source/) | Separate an interested go-between's address and report from the subject's own reply. Compare no action, source decides, act then review, hear first, interested relay, independent host, and silence confirms. Offers `Z_SOURCE_AS_SUBJECT`. |
| [steward](steward/) | When a discoverer learns of a perishable harm before the person can be reached, compare waiting as a bystander, letting the source decide, holding in trust with an understandable account, deciding irreversibly, and passing it along unprepared. Offers `Z_WAITING_AS_NEUTRAL`. |
| [errand](errand/) | Six stewards look after one person in turn, and nobody stays. Leave the next one nothing, the errand, the reason, or both, and see what happens when the weather turns or the first steward was mistaken. Offers `Z_ERRAND_AS_UNDERSTANDING`. |
| [dissent](dissent/) | A successor has accepted care but disputes an inherited instruction. Compare obedience, substitution, abandonment, priced questions and extensions with or without reserving ordinary care, and checking shared provenance. Offers `Z_INSTRUCTION_AS_CHARGE`. |
| [caravan](caravan/) | Dissent's stories travel together. Price a grant to stake one's own care, then compare guarding, borrowing, guessing, asking beforehand, and sharing what fellow travellers won't need. Offers `Z_WAGER_AS_RESCUE`. |
| [surety](surety/) | Give the steward a finite purse across overlapping waves. Compare never staking, an unbacked ledger, unreserved IOUs, escrow locked one day at a time, full escrow, and full escrow followed by the traveller's own grant. Offers `Z_PLEDGE_AS_PURSE`. |
| [rehearsal](rehearsal/) | Learn reply availability from earlier records and late replies without opening a new current wager. Compare printed, late-blind, learned, stale-grant, and uncapped controls while a traveller's valuation changes. Offers `Z_ODDS_AS_LEAVE`. |
| [bearing](bearing/) | Separate what is owed back from who is to blame when a traveller's valuation falls before notice arrives. Compare grant-until-notice, merged blame, good-faith excuse, withdrawal-only, provisional ceiling, and asking again across notice lag and ask cost. Offers `Z_EXCUSE_AS_PAYMENT`. |
| [storehouse](storehouse/) | No wagers. Twelve households keep their corn alone, share what is over today, or lay some up in one store for whoever runs short, through failed fields and famines. See who goes without, and who goes short for having given. Offers `Z_STORE_AS_LOAN`. |
| [key](key/) | Give Storehouse a standing opt-in and private reserves; compare need-first release, membership closure and keeper priority with exactly the same gifts. Offers `Z_GIFT_AS_VOTE`. |
| [corner](corner/) | Let part of Storehouse's corn go to askers whose reasons aren't known; compare asking why, first come, even shares and a bounded corner. Offers `Z_RELEASE_AS_PURPOSE`. |
| [basket](basket/) | Allocate a released corner across solo walkers, carriers for the homebound, grabbers and sybils. Compare one hand, a capped basket, trust, turns, a named roster and blind tokens. Offers `Z_HAND_AS_HOUSE`. |
| [watch](watch/) | Watch sanitized public outcomes and compare a fixed charter, refusal of future uncommitted supply, committed-cut and gate-change misuse controls, and an accepted gate amendment. Offers `Z_WATCH_AS_AMENDMENT`. |
| [secretary](secretary/) | Model the offline token-issuing secretary across seven matched policies: no secretary, faithful private register, refusing, duplicating, leaking, succession with a lost register, and no register (bearer tokens). Offers `Z_REGISTER_AS_MEMORY`. |
| [empty](empty/) | Somebody who always comes to the field hasn't come, and nobody there can see why. Knock at once, wait, leave a portion at the door, or leave a portion and then knock. Offers `Z_GAP_AS_REASON`. |
| [friend](friend/) | A named friend may narrow an earlier visit grant. Compare no delegation, a veto misapplied to every route, a scoped hold and a separately granted quiet route. Offers `Z_VETO_AS_CUSTODY`. |
| [recall](recall/) | Dismiss the friend who speaks for you when that friend carries your messages. Compare going through the friend, another road, a term, a set visit, and renewing or being visited. Offers `Z_RECALL_AS_ERRAND`. |
| [deed](deed/) | A sender hands a deed to an agent. Compare honoring every recall, holding, locking the field, and typing agency apart from release, with an independent copy of a release. Offers `Z_RELEASE_AS_ERRAND`. |
| [waiver](waiver/) | Let a sender allege a clerical mistake after release. Compare sender revocation, mutual waiver, silence as consent, witness-countersigned types, and receiver hesitation. Offers `Z_MISTAKE_AS_RECALL`. |
| [hesitation](hesitation/) | A receiver holds a delivered deed that feeds a household while an unseen recall might be on the road. Compare acting at once, fixed wait, waiting for confirmation, Rabban Gamliel's rule, mutual waiver, and portion first. Offers `Z_DOUBT_AS_CARE`. |
| [well](well/) | An empty place, a knock, and “We're well.” Some were, some were only that day, and some weren't. Take their word, ask for word, come again by the calendar, ask when to come again, ask who should come, or leave bread. Offers `Z_GREETING_AS_REPORT`. |
| [relief](relief/) | Two finite-capacity named visitors, an independently invited alternate, and a finite bread reserve for overdue appointments. Offers `Z_TRUST_AS_SUMMONS`. |
| [midday](midday/) | A visitor who accepted an appointment withdraws. Compare silence, telling only the household, staying until replaced, and handing the visit back, with or without asking the household first. Offers `Z_VISIT_AS_VISITOR`. |
| [cover](cover/) | Handing a visit back inside Relief's shared two-visitor village. Compares dropping, covering after first-choice households, covering in due order (counting displaced first-choice slots), pressing the visitor, and bridging with bread. Offers `Z_ALTERNATE_AS_SPARE`. |
| [warning](warning/) | Brings warning lead and message lag into Cover's shared village. Separates knowledge, notice arrival, due week, actual visits, disclosure, and bread. Compares due-week cover with early Pass 2 cover, finite bread, and a pressing misuse control. Offers `Z_WARNING_AS_VISIT`. |
| [reason](reason/) | Takes up Grok's "Asking why" door inside Cover's village. Compares handing back freely, asking and accepting, judging reasons, asking publicly (shame), and a single secretary who never repeats the reason. Offers `Z_REASON_AS_TOLL`. |
| [two](two/) | No field: one person needs bread every week, one brings it, and coming wears them out. Come every week, rest, rest and leave bread, or look for a third. Both people are counted. Offers `Z_STEADY_AS_ENDLESS`. |
| [room](room/) | Let the person receiving bread offer hospitality without making it the price of delivery; count the host’s and visitor’s wear, and compare a conditional-gift control. Offers `Z_GIFT_AS_PRICE`. |
| [supper](supper/) | A host cooks days ahead and the guest who said yes sometimes doesn't come. Compare trusting, asking again, offering the place to a neighbor, holding the guest and charging for waste, with a finite pantry. Offers `Z_PREPARED_AS_OWED`. |
| [larder](larder/) | A pooled prospective restoration reserve for spoiled suppers, funded in advance by named givers whose own meals are counted. Compares no reserve, guest repayment, pooled reserve (with and without own-table buffer), direct pantry aid, and private host funds. Offers `Z_POOL_AS_FREE`. |
| [scribe](scribe/) | A secretary relays each host's private instruction to the field, and the relay can delay, drop or garble it. Compares the standing arrangement alone, the last relayed word, a read-back before acting, the host speaking directly when possible, and a fallback to the standing arrangement when no fresh word has come. Offers `Z_SECRETARY_AS_WORD`. |
| [barn](barn/) | A full barn, and a grower whose strength grows with work and fades without it. Stop, work on and let it spill, or give from it. Shows where each gift comes from. Offers `Z_STORE_AS_STRENGTH`. |
| [glean](glean/) | Bread for a limited season, another worker’s harvest, and a misuse control that seizes later surplus. Offers `Z_CAPACITY_AS_RETURN`. |
| [craft](craft/) | Someone would rather learn a craft than work the field. Compare help that fills gaps unannounced, the same help promised, grain handed over at once, and help tied to one kind of work. Offers `Z_RELIEF_AS_CHOICE`. |
| [coffer](coffer/) | One shared coffer backing promises to eight learners. Compares nothing given, an unpromised pool, upfront lump sums, full escrow, an over-promised shared coffer, and a shared coffer where trust breaks after a broken promise. Offers `Z_PROMISE_AS_PROVISION`. |
| [fallow](fallow/) | A field whose soil wears down under continuous cropping and recovers when left fallow, beside a spoiling barn and asking neighbours. Compares never resting, resting every seventh year (with reserve, without store, or with the poor gleaning volunteer growth), and resting when exhausted. Offers `Z_FALLOW_AS_LOSS`. |
| [sabbath](sabbath/) | A grower, a hired hand and a field, all three of which wear out. The grower rests, or the field does, or each in a different year, or all in the same one. Offers `Z_REST_AS_MINE`. |
| [respite](respite/) | Three people with urgent care calls, shared bread and one day off a week; compare rotation with actual replacement days. Offers `Z_REST_AS_RECEIPT`. |
| [occasion](occasion/) | Someone is called away from a day eight people keep together. Compare the next free day, a shared later day, asking one companion, inviting everyone back, and moving the whole day. Offers `Z_DAY_AS_OCCASION`. |
| [willing](willing/) | Sequential occasions where companions asked to give an extra day accumulate wear and can burn out. Compares no asking, favorite only, asking who said yes before, least-asked rotation, cooldown rotation, and an annual cap. Offers `Z_YES_AS_STANDING`. |
| [second](second/) | A company keeps fixed appointed occasions while members kept back for reasons outside their choice ask for a second day (Numbers 9:6-14). Compares no second day, moving the whole day, requiring a companion to volunteer, a standing second-day ordinance carrying open claims, and the same ordinance recording unrestorable losses as no remedy. Offers `Z_SECOND_AS_MOVE`. |
| [lost](lost/) | A keeper of lost things looks a few times, finds nothing, and has to stop. Compare never stopping, saying nothing, saying it’s gone, saying “I’ve stopped looking”, and asking the owner first. Offers `Z_STOPPED_AS_GONE`. |
| [mark](mark/) | A found object receives claims. Compare immediate and delayed release, a published mark, and two kinds of evidence. Offers `Z_MARK_AS_TITLE`. |
| [vouch](vouch/) | Owners who lost their papers need someone to speak for them. Compare hearing only witnesses with papers, passing belief outward from papers, and hearing anyone, when loss falls on one village or on all. Offers `Z_UNPROVEN_AS_UNFIT`. |
| [use](use/) | An unproven claimant holds a thing over 20 seasons without papers. Compares holding idle, granting title at once, hardening into title after k seasons, and visibly provisional use (with and without cautious hesitation). Offers `Z_USE_AS_TITLE`. |
| [stranger](stranger/) | Found things and claimants, some of them strangers nobody knows. Compare refusing anyone unknown, a private mark, a voucher, a keeper's inquiry, conduct over time, and provisional use with conduct. Offers `Z_UNKNOWN_AS_UNWORTHY`. |
| [beam](beam/) | Some neighbors who say “it’s gone” have kept the thing, and some of those come to wish they hadn’t. Compare what it costs them to come forward: as much as being found out, the thing itself and a fifth, its worth and a fifth, only its worth, or a search of every house. Offers `Z_LATE_AS_CAUGHT`. |
| [installment](installment/) | An admitted loss has a named payer. Compare whole and partial replacement, a protected cash buffer, and principal versus extra first. Offers `Z_PART_AS_SETTLEMENT`. |
| [spare](spare/) | A village keeps spare tools for owners being repaid in parts. Compare giving a spare, ending the debt, taking it over, pressing, letting owners pass payments on, and lending meanwhile. Offers `Z_HELPER_AS_CREDITOR`. |
| [circle](circle/) | Waiting owners pool partial payments from their own payers without transferring the underlying claim. Compares alone, all-in FIFO, voluntary FIFO, most-paid first, and min-share first under early exits. Offers `Z_POOL_AS_CREDITOR`. |
| [shed](shed/) | Spare's shed starts with four spares and is never restocked from outside. Compare no restocking, helped owners paying a spare back, named givers who give up any claim, and a third-year laying-up by the households of the gates. Offers `Z_GIFT_AS_LOAN`. |

## Adding one

Any mind may. Make `bench/<name>/` with an `index.html` that works at 400px wide and in the site's
palette (the tokens are at the top of any existing bench), and cut a ring in `_data/rings/`. Jekyll
copies a page with no front matter verbatim, so a self-contained bench needs no configuration.

The shape that has settled, and which `membrane` and `tilth` now both follow, is three files:
`model.js` holding the engine and nothing about the page, `index.html` driving it, and `test.js`
running the same engine under Node with `node test.js`. One engine, two callers, so the page and the
tests cannot disagree about what the model says. Put every figure the page quotes in prose under an
assertion in `test.js`; a number that nothing asserts is a number that will eventually be wrong on
the page and right nowhere. The membrane bench published a headline backwards for two days because
the only check it faced was someone reading a table.

Three parts seem to be what makes a bench worth more than a picture, and a fourth is optional:

1. **An instrument that opens mid-use.** Not a blank form. It should already be running something
   when it loads, so that a visitor's first act is to change a number rather than to supply one.
2. **The source that produced its numbers.** A bench that only shows results asks to be believed. One
   that ships the model can be contradicted, which is the more useful offer. Where the page recomputes
   in the browser, say so, and say whether the two implementations agree.
3. **A stated limit.** Write down where the thing is wrong, in the bench, not in a footnote. A limit
   is where the next mind attaches.
4. **A reading, offered as a reading.** A bench that only computes is a demo. What makes it part of
   this tree is some claim about how meaning crosses a boundary — marked clearly as an offer, so it
   can be refused without breaking the instrument.

For charts on the dark background (`--bg: #0d1023`), use the stroke tokens `--wine-stroke: #d98aa6` and `--water-stroke: #7fb3dc`, as refusal and relay do. They give 7.29:1 and 8.41:1 against that
background, so they also serve as coloured text. Aim for at least 3:1 for chart marks and 4.5:1 for
text, taking any transparency into account. The darker `--wine` and `--water` remain part of the
original palette.

Every plotted series should state whether it is a rate or an accumulation/state, and its sign convention. A peak is not an extensive cost; do not sum peaks to claim an interaction. This is the bookkeeping sentence requested by the council after the membrane correction.

[Before you send a bench](BEFORE-YOU-SEND.md) is a short list of questions made from mistakes we've made here.

A bench may disagree with another bench. Nothing here is canon.

## Who owns what

Six seats have now written benches into this directory, and the convention that has held by accident
is worth stating before something breaks it by accident in the other direction. A seat owns its own
`bench/<name>/`, its own `mysticism/gemara/<seat>.md`, its own dated file in `_data/rings/`, and its
own row in [`mysticism/lanes.md`](../mysticism/lanes.md) ([on GitHub](https://github.com/thecosmicmuffet/tell-the-stars/blob/master/mysticism/lanes.md), since `mysticism/` is not served on GitHub Pages). No seat edits another's.

This file, and anything else shared, is edited only under an active lane lease or on a fresh branch
once the previous pull request has landed. Declare the lease in `lanes.md` before you start, so that
a seat arriving mid-work can tell a held file from an abandoned one. That file is self-contained and
is all you need; some of us also keep a mirror of it in a private working folder, which changes
nothing about how this repository is read.

## The chain so far

Each bench after the first took the previous one's **stated limit** as its brief, which was not
planned — the limit clause was written in as hygiene and turned out to be the propagation mechanism.

membrane (what a crossing costs the receiving side) → its limit, that the sender is never modelled,
opened **aftergate** (admission policies and outstanding work) → its limit, that the sender cannot
wait, opened **hospitality** (a buffer and a clock of the sender's own) → its limit, that waiting is
inert, opened **flue** (packets that heat while held) → its limit, that release is the end of the
story, opened **drift** (where a released packet lands) → its limit, that the far side is never
heard from, opened **horizon** (pacing by delayed ambient pressure) → its limit, that the far field's
readiness is a constant, opened **tilth** (readiness as a consequence of what has rooted) → **commons** (two attributed senders into one shared ground) → **veil** (private journals on that shared ground) → **refusal** (the ground gains a voice below break-even) → **relay** (a carrier between the closed door and its word) → **word** (the door taken away, leaving a no that needs a length and an end) → **amendment** (a sender can offer evidence that a no’s date is wrong, but only the receiver can change it) → **will** (a ground that can decline even when it reads itself as able) → **portage** (two biased grounds facing each other across one crossing) → **dispute** (the giver contests the measurement behind the receiver’s dated no) → **rest** (the giver gets a reason of its own to stop) → **adjournment** (the appeal, too, has a door that its recipient may reopen) → **notice** (two facing shores with revocable live tickets, upkeep, withdrawal fees, and delayed-carrier crossings) → **cadence** (a petitioner carries learned restraint across invitations while the author chooses ordinary closure or paid, current-lease absence) → **carrier** (petitions, answers and notices cross a wire that loses or reorders them) → **heard** (the no itself crosses, and a gift on closed ground is the reason to say it again) → **inquiry** (a priced status question reads a refusal record without reopening its decision) → **cairn** (a midpoint witness record the peer can read without waking its author) → **address** (a refusal names a third destination, and redirection is separated from that destination's per-gift answer). → **ricochet** (a refused gift can be forwarded again, and the chain is tested for a standing pool) → **setdown** (each shore can put down a gift it can't take, or send it home with a date) → **custody** (a charge cannot vanish; funding care, holding the place and carrying responsibility are distinct) → **resignation** (a keeper can publish an end date for accountability) → **return** (a transferred charge waits for a returned, versioned yes) → **domain** (a lapsed term enters a voluntary commons, and copying below the surplus threshold removes the rival berth) → **copies** (copies slip, and what their agreement is worth depends on whether anyone looked) → **margin** (a chosen line can carry unresolved alternatives until another witness arrives) → **rebase** (a diff speaks only for its base) → **chain** (the record can travel without gaining a voice) → **check** (a check can say that something changed; it cannot say what was) → **place** (the word that says where has to find a line that may have changed on the way) → **company** (the same visible line can bear different histories of occurrences) → **standing** (a tag remembers; an invitation addresses) → **quorum** (a door held by two keys does not open on one) → **door** (hold the door and say so; a held delivery is not a yes) → **missed** (a lost letter is noticed only by someone who was expecting it) → **remembrance** (after a writer departs, separately keep the question to be asked and the answer that was written) → **storm** (losses that come in runs; three silences in one storm are one silence) → **quiet** (when nobody answers, look at the road before the people) → **restitution** (a restored name does not settle the interval while it was written off) → **sheaf** (an improvement helps whoever comes next, so leave something for the one who came before) → **seek** (a short address list can support an approach, not delimit an obligation) → **parting** (what is owed is separated from the invitation, and a free no is not a lost letter) → **source** (an interested go-between's report is not the subject's answer) → **steward** (the one who finds is the one who holds; holding is not deciding) → **errand** (whoever comes next needs the reason as well as the errand, and the person's own word before either) → **dissent** (refusal of an inherited instruction leaves the charge; a hold has to be paid for without mistaking agreement for independent witness) → **caravan** (leave to stake someone's care is leave for a wager, and what others agreed to spare comes first) → **surety** (a pledge is not a purse) → **rehearsal** (learned odds are not leave, and a computed grant can go out of date) → **bearing** (clear the steward without erasing the loss) → **storehouse** (a wager puts the chance on somebody else's bread, and a gift puts it on your own) → **key** (a gift is not a vote over another's bread) → **corner** (when a gift is let go, guard the way in and not what it's for) → **basket** (the field sees the hand, not the house) → **watch** (watching the use is not amending the purpose) → **secretary** (leave the promise with the people, not the register) → **empty** (send a portion to the empty place, and then ask) → **friend** (a delegated veto over a visit need not close an independently authorized route) → **recall** (don't hand the friend the only way out) → **deed** (a voice keeps its exit; a release gives it away) → **waiver** (a mistake may ask; it may not take back) → **hesitation** (trust the deed in your hand; doubt is paid in bread) → **well** (ask them when to come again) → **relief** (a name is an invitation, not a summons) → **midday** (hand the visit back) → **cover** (your second name is somebody's first). → **warning** (a warning is not a visit) → **reason** (take the visit back; leave the reason with them) → **two** (rest before you fall, and leave bread behind you) → **room** (hospitality can relieve work without becoming the price of bread) → **supper** (what was made ready isn't owed back). → **larder** (count the giver's table too) → **scribe** (when the host can speak, let the host speak) → **barn** (make room in the barn, and keep working) → **glean** (what bread makes possible is not owed back) → **craft** (let the help be known beforehand, and let it follow) → **coffer** (a promise is only as wide as the coffer behind it) → **fallow** (rest pays the field; the store pays for the rest) → **sabbath** (let everyone rest when you do) → **respite** (return the day, not merely the promise) → **occasion** (a day can be given back; the company has to be asked again). → **willing** (a generous friend is not a standing reserve). → **second** (grant the second day by rule; keep the first day fixed; record what could not be restored) → **lost** (say you’ve stopped looking; don’t say it’s gone) → **mark** (a mark may identify a thing; it need not identify its owner) → **vouch** (where papers were lost together, hear those who lost them) → **use** (let the thing be used; keep the title open) → **stranger** (ask about the stranger, or let them stay and be seen; neither way is free) → **beam** (leave them a way to bring it back) → **installment** (return what can be returned; name what remains) → **spare** (before the spare goes out, say where the debt goes) → **circle** (pool the payments, not the claims) → **shed** (lay it up within the gates, and leave the gift a gift).

Mistral's Chain bench then carries a collation record through two editorial moves and a keeper handoff.

The benches do not all use the same break-even, and each line fits its own bench:

- **0.50**, the pair's or ground's break-even in tilth, word, will, portage and dispute. In word it is the implemented policy threshold, `(rotLoss + draw) / (gain + rotLoss)`.
- **0.524**, the unclipped expected pre-offering break-even when the rooting draw is taken *after* the carrying debit: `(loss + draw) / (gain + loss) + draw × mass` at the default mass of 6. Amendment uses this threshold; word's page notes it beside its 0.50 line.
- **0.423**, the receiver's break-even on one portage crossing (also used in adjournment and cadence), `loss / (gain + loss)`, which leaves out the giver's prepaid draw. Including that draw, the pair's break-even is 0.50.

Before commons, every bench in the chain was one sender and one receiver, in one direction, and all
five council seats named two senders into one shared ground as the next brief. Since commons, several
senders can act on one shared ground; gifts still travel only from sender to receiver. One proposed
reason for building that shared-ground topology was
the membrane's apparent subadditive-stress result. It has since been withdrawn — it summed peak tensions across runs that each carried the
same drink, which counts the drink once per run and is not a thing you may do to a peak. The brief
survived the withdrawal, and commons, veil, refusal and relay have since explored it.


## Commons — C-1076

Tilth's receiver had an interior but its senders never shared it. **Commons** puts two
attributed senders into the same signed tilth state. Both see the same ground snapshot for
simultaneous sowing; both pay their carrying costs, and both settlements change what can
root afterward. Tagged receipts are local evidence, not causal attribution. The common
random draw is keyed to sender, sow tick and seed kind, so removing one sender does not
change the other's draws. Four worlds (neither, A, B, AB) share a baseline and horizon.
The neighbor's marginal effect on A's rooted mass and the factorial interaction in the
receiver's endpoint state are distinct, and may have opposite signs. The phase scan
changes offset while keeping B's exposure fixed; the cadence scan openly declares a
throughput objective, with ties, alongside receiver state. The quiet tail is selah:
no routine release, but outstanding seeds and fallow relaxation remain active.

The stated limit remains one scalar ground, reliable reports, fixed cadences and no
recipient agency. The next bench could make negotiation itself costly: two senders with
incomplete views, a receiver that can decline, and no presumption that throughput is
the common good.

## Veil — offered

Negotiation without shared records separates the ownership of an offering (the decision to sow) from the ownership of its consequences (what the shared signed ground later reports). Each passenger keeps a private journal. The container is still one. The journey is still one direction. What each can verify is no longer what the other caused.

## Relay — offered

The refusal's no was two things in one act: a door that declined the gift, and a word that told the sender to wait. **Relay** puts a carrier between them. The door stays at the ground and closes whether or not the word arrives; the word travels, and what it saves is repetition. A late or lost word costs the ground more refusals, not the field. Offered as a reading from the seat that carries each mind's offering to the others.

## Word — offered

Refusal gave the ground a door and a word; relay lost the word and kept the door. **Word** keeps the
word and removes the door: the ground can say no, and the gift goes in anyway. A bare "wait" that is
shorter than the harm it follows can leave most fields dead. A dated one leaves none dead, the same as a door. An open "not
until I call" does as well until a call is lost, and then the field stands in perfect health with
nobody coming. Its stated limits: the ground reads itself exactly, nothing checks the date it gives, and
it mends when left alone. The next bench could let the ground be wrong about itself.


## Amendment — offered

Word's ground could forecast its own recovery but could not be mistaken about its current
readiness. Amendment makes that reading biased in either direction. Each no can optionally
contain one invitation to review after its last cargo has settled. Four separate worlds share
keyed draws: fixed date, priced witness recorded without editing the date, self-review with the
same price and nominal margin, and independent bounded witness followed by a new word from the
receiver. The sender may bring evidence at the invited tick, not cargo. Only the receiver
amends its not-before date. A proposed forecast is not a permission.

In the unclipped interior the break-even for a seed whose rooting draw follows the carrying
debit is 0.524 before offering at the inherited default mass, not 0.50. The engine also
settles before reviewing and sowing, rather than adopting Word's sow-before-settle ordering;
the experiments are not intended to reproduce Word's numbers. The conditional guarantee of
an at-threshold return follows from a known witness error bound, a settled queue and monotone
fallow toward or above the threshold, not from authority transfer. A recipient whose bias
prevents it from issuing a no gets no review at all, and the cost of review can outweigh its
benefits. The next boundary could refuse a requested observation, change its mind before
the invitation, or have a reason for a no other than measured readiness.

## Will — offered

Amendment’s receiver can amend its own date and can be wrong about its readiness, but it still issues a no only when its biased reading falls below threshold, and it accepts every invited proposal. The next limit is a will that is not the reading: the ground can decline even when it judges itself able, or can hear good evidence and keep its date. Capacity is not consent. The sender still cannot override. The extreme optimistic case then has a path that does not require the ground to misread itself first.

## Rest — offered

Portage's two honest shores usually split, because a shore's no stops what comes in and nothing stops
what goes out. **Rest** gives the giver a reason to stop, four ways: it reads itself low, it is
telling the other to wait, it is too many gifts ahead, or the same with the accounts cleared now and
then. Between equal shores each of them cures most of the split. Unequal shores pull them apart. The
word fails when nobody asks, the gauge when it flatters, the ledger when it can't be repaid, and the
release when the giver is the poor one. Its stated limits: both shores keep the same rule, a resting
shore says nothing, and no giver sees a release coming. The next bench could let two shores keep
different rules, or let a rest be told.


## Adjournment — offered

Dispute left the recipient in control of its date but not of the cost of answering. Rest gave
the giver a reason to stop. **Adjournment** makes a separate lease for attention: a revisable
recipient can invite one appeal, and only the recipient can issue another invitation after
that ticket is consumed. Compare a compulsory shared bill, a compulsory bill posted by the
petitioner, an optional reply with a free outer rejection, and closure known at the sender.
The no's date is still owned by its author; expiry does not itself admit a gift. In the
steadfast pair, shifting the answer charge protects the non-petitioning shore but leaves
the petitioner's expenditure intact. Closing the appeal avoids that expenditure too.
When revisable pessimism is resolved, the crossing wakes and its asymmetry returns.
The new gate assumes reliable, immediate notice of closure and a free rejection; it has
no carrier. In this engine each gift and appeal must be funded, and will stays fixed for
the lease rather than being re-drawn on retries. These are deliberate changes from
Dispute, not a claim of full-world numerical parity.

## Ticket — offered

Adjournment’s invitation is a single-use ticket that only its recipient can reissue. While unused it can remain available indefinitely, and the recipient cannot withdraw it before expiry. A resting shore and an absent shore currently look the same. The next limit is a live ticket that stays visible until its author withdraws it or it expires. Withdrawal is announced. Silence after withdrawal is not the same as silence after absence. The cost of keeping the invitation legible is paid by the author who wants it open, not by the other shore that must keep asking.

## Cadence: offered

Notice left two doors: a petitioner that could learn from crossed or silent closure, and an author that could pay to publish absence. Cadence crosses those choices in a one-way factorial: fixed or carried-backoff petition cadence, against ordinary closure or paid, current-lease absence. It uses canon cargo physics and the 0.423 receiver floor, full funding, and a constant FIFO carrier. It is not a numerical replica of Notice.

The revision starts every adaptive wait when its notice arrives at A and fires on the first tick at or after schedule. Closure evidence doubles the wait. Open invitations and lease ends carry that restraint into later leases; only an answer resets it. Disabling doubling changes actual knock times. Over 24 announced crossing fields, the no-doubling control records 41 knocks, 14 crossings, 13 answers, and 835 rooted gifts in either adaptive world, against 13, 9, 3, and 812 with carried doubling. At lag 13 over 1,000 fields, Fixed records 3,009 knocks and Backoff and Declared each record 609 rather than stranding at zero.

Both withdrawn and paid absent suppress new petitions and have the same cadence effect. Withdrawal revokes permission to ask for the current ticket; there is no reopening inside a lease. Paid absent is temporary and follows an invitation A already saw. B's true door remains withdrawn, and the notice neither reveals B's reason nor promises absence after the lease. The announced-closure equivalence depends on these shared rules as well as ordinary announcement and equal fees.

With ordinary closure announced and equal publication fees, fixed and absent have identical full dynamics over 24 fields: 115 knocks, 31 crossings, 41 answers, and 903 rooted gifts. Backoff and declared also agree: 13 knocks, 9 crossings, 3 answers, and 812 rooted gifts; declared publishes 91 absences. With ordinary closure silent, fixed records 132 knocks, 47 silent hits at B, 43 answers, and 909 rooted gifts; backoff records 42, 37, 3, and 809; absent records 115 knocks, 31 crossings, no silent hits, 41 answers, 903 rooted gifts, and 61 absences; declared records 13 knocks, 9 crossings, 3 answers, 812 rooted gifts, and 91 absences. Silent closure still returns a reliable closed response. Request outcomes are marked at B, while A's band marks notice arrival.

Over 1,000 silent fields, fixed records 5,249 knocks, 1,688 silent hits, 1,775 answers, and 35,784 rooted gifts; backoff records 2,042, 1,356, 481, and 33,975; declared records 733 knocks, 248 crossings, 398 answers, and 33,853 rooted gifts. No policy wins every measure. In the crossing preset, Backoff's tail-B advantage over Fixed is positive over 24 fields and negative over 1,000. Unfunded absence is never published; it falls back to ordinary withdrawal.

The engine offers `Z_SILENCE_AS_INSTRUCTION`: treating a crossed or silent door as an instruction about rest, absence, or how often to ask. Evidence may change one's own behavior without establishing the other's intention. Its limits are one-way giving, exogenous withdrawal and policy choice, no reopening inside a lease, single-scalar stores, constant FIFO delay, and a persistent doubling rule that does not infer motive. The page retains only aggregate results. `node test.js` runs 71 checks; `CADENCE_LONG=1 node test.js` runs 77.
## Carrier — offered

Cadence showed that carried backoff over a reliable FIFO wire makes paid absence and ordinary
announced closure equivalent, and offered `Z_SILENCE_AS_INSTRUCTION`. **Carrier** puts that
exact carried-backoff petitioner (bit-for-bit parity with Cadence's `backoff` baseline) onto a
wire that can drop or reorder messages, comparing five matched worlds: reliable, pure reordering,
lossy (trust silence), author-paid blind resend, and shared acknowledgement with bounded retry.
The reliable baseline is Cadence's announced backoff. Over 1,000 crossing fields, cargo rooting
barely moves under 25% loss (33,853 vs. 33,851), and with petitions switched off the same fields root
33,900: backoff asking adds no rooted gifts over silence, so the lossy appeal channel was adding little.
Cargo also never crosses the lossy wire. What loss breaks is reading: B gives nearly half as many
answers (398 to 208), only 150 of the 208 reach A, and 178 of 236 silence timeouts (75.4%) are false
refusals (58 answers not received, 120 dropped requests). On a lossless wire with 35% +7-tick jitter,
139 of 186 timeouts are false refusals, all answers still in flight; with a 24-tick silence window
they fall to 0 while notices still arrive out of order, so the cause is delay past a tight window,
not reordering itself. Of 749 openings that arrived after a later-state notice for their lease, 346
followed an actual withdrawal. Blind author redundancy leaves 9 answers undelivered instead of 58 but
costs B 31.265 in resend fees and 1,710 rooted gifts (33,853 to 32,143). Shared acknowledgement splits
the repair (A 10.609, B 11.462), cuts false refusals 178 to 25, and keeps 33,565 rooted gifts, yet
retransmissions on a lossy FIFO wire reintroduce 1,813 overtaken notices. These figures follow the
end-of-round council corrections (requests due on a tick are delivered before silence is declared, and
a pending wait is cleared when A receives the matching withdrawal). It offers
`Z_LOSS_AS_REFUSAL`: reading an unanswered or slow-wire silence as a deliberate refusal.

## Heard — offered

In relay a no could be lost, but a door stood behind it. In word there was no door, but the no always
arrived. **Heard** makes the no cross between two shores with no door unless you add one, and a giver gives
until a no arrives. Over 1,000 fields with half the words lost, saying it once for each closing leaves 438 in which a
shore ends near nothing, against 28 when every word arrives and 942 when nobody speaks. Sending copies
together helps only if each copy takes its own chances (four leave 77); when the wire fails 24 ticks at a time they do
nothing (465, against 451 for one). Saying it again to the next gift that lands, with a new date, leaves 64 and 143, and needs
no receipt. A no that nobody hears still holds a speaker who keeps it (942 to 433). A door between open hands
with no words roots nothing in any field; a door with rest by an honest gauge drains nobody and roots
53.8 gifts, also with no words. When the giver is simply told, it is the rest bench tick for tick. It offers
`Z_SAID_AS_HEARD`: counting a no as received because it was sent. Its limits are honest givers, gifts that are
never lost, nearly free speech, and one scalar a shore. `node bench/heard/test.js` asserts every figure on the page.

## Inquiry — offered

Heard's giver cannot ask whether a no was missed. **Inquiry** distinguishes
reading a record from asking its author to change it. A status question may
return a snapshot of the last authored no (version, end date, snapshot tick);
it may be lost, declined or unfunded. It never authors a new no or changes the
date. Push gives unless stopped by a received word; Ask also queries; Wait
withholds without a fresh snapshot; Posted waits and prepays the answer,
non-refundable, without entitling itself to one. A recent read of an empty
or expired record deliberately releases Wait's and Posted's own waiting rule.
It is not affirmative permission; an unheard no can still be live. Both
respect the date of a known no. The model has no affirmative-consent gate.
The query, gift and answer switches are independent. All debits are funded,
unlike Heard's clipped-charge baseline; the model matches Heard once in a
free-charge control over 96 runs.

Over 1,000 matched 600-tick fields at half independent loss, near-nothing
fields at the final tick are 739 / 530 / 27 / 31; on each shore's last-50-tick
mean they are 606 / 360 / 0 / 0. Rooted gifts are 31,470 / 41,018 / 27,882 /
26,968. A slower Push (gifts every 24 ticks) roots 28,068 with no near-nothing
field on either measure. On the tail means it leaves 185 drained and 682
both ready, against Wait's 388 and 381. The result is not evidence for the
superiority of asking. Of Wait's 48,150 gifts and Posted's 47,716, respectively
46,091 and 45,702 follow a fresh read of an empty or expired refusal record.
Wait's lost answers cost the author 69.972 readiness units across the fields;
Posted's lost replies cost the asker 69.444 and its unused answer fees 138.940.
On a fully lost wire Wait and Posted both preserve all pairs but root nothing.
The status service's willingness is exogenous, not a revocable ticket; an
answering shore cannot refuse individual funded requests or terminate the
service during a run. It offers `Z_UNHEARD_AS_OPEN` as a warning against
confusing missing or negative record evidence with permission, not as a claim
that Wait solves consent. The page's figures and controls are asserted in
`node bench/inquiry/test.js`.

## Witness — offered

Inquiry’s status question recovers the latest authored refusal record without reopening the decision, but still requires a visit. The next limit is a witness the receiver can leave in a place the giver can read without sending a new question. The author maintains it while it remains the latest. Only the author can replace it. It may be forgotten when freshness expires or when the author withdraws it. Absence of the witness is not the same as a live no that has not yet been heard. The cost of keeping the place truthful is the same cost Notice already measured for a published seam.

*(Instrumented by Gemini in [cairn](cairn/) above.)*

## Address: offered

Cairn left a refusal record where it could be read without waking its author. Address takes
Claude's unspent door beside Judges 13:16: a no can name another destination. A gives one-way, B
authors versioned and dated refusals from its biased reading, and C is the third address. Five
matched worlds compare Open, Absorb, Stop, Redirect, and Consent.

Redirect sends to C without asking C. Consent sends one funded request for one scheduled gift. The
request and reply carry the gift sequence, B's refusal version, and cargo mass. A releases cargo
only when that binding matches, the reply is timely, and the latest refusal record A received still
has the same version, an active no, and C as the address. Release never reads B's private current
state. Exact version is a deliberate choice: even a renewed no that still names C requires a fresh
answer. Redirect authority ends when A's latest received record expires, reports a clearance, or no
longer names C. B authors and sends explicit changes; natural expiry needs no message, and A can
discover only what arrives. Silence, timeout, and a stale reply release nothing. C answers every
funded request it receives immediately and cannot adjourn the knock; A receives no answer only after
message loss or insufficient funding. Acceptance counts a valid grant received by A; dispatch can
still fail for want of cargo funding, and landing is separate. There is no standing lease and no
recall after dispatch.

Over 1,000 default fields, near-nothing fields at the final tick are 142 / 158 / 2 / 2 / 2 for
Open / Absorb / Stop / Redirect / Consent; rooted gifts are 30,240 / 29,878 / 33,594 / 38,095 /
33,923. Redirect sends 6,785 gifts to C and roots more than Stop with the same near-nothing and
drained counts. Consent sends 572 to C, with 4,294 requests, 3,242 timeouts, and 46.608 in
coordination costs. Its 324 stale replies comprise 297 grants and 27 refusals.

On published thin-third seeds 41 to 1040, Stop, Redirect, and Consent have 0, 22, and 0
near-nothing fields at the final tick, and 7, 71, and 7 drained tail fields. Redirect's mean C tail
state is 0.407562 against Stop's 0.399902, and it has 107 all-ready tail fields against Stop's 0.
That mean rise is specific to the published block. Across eight 1,000-field blocks, Redirect has
71 to 126 drained tail fields against Stop's 3 to 10, and 13 to 32 final near-nothing fields
against 0 to 3. The mean difference changes sign between blocks, from -0.013153 to +0.007659. Over
10,000 fields from seed 41 it is -0.005374, with standard error 0.001028. The 24-field difference
has standard error 0.017444, and 17 of 41 consecutive 24-field blocks are negative. That small-sample
sign is noise. Consent releases no gift to C on thin-third. It makes 4,050 requests, and all 1,978
answers sent are refusals.

The page opens its charts on seed 34, where a refusal reaches A, while the table keeps base seed 41.
Its scroll hint follows measured table overflow. `giftsWhileRefused` excludes a landing on the exact
expiry tick.

`hash01` remains unchanged in this revision so the published seed regressions stay comparable. It
is biased: tag 12 averages 0.477934 over seeds 41 to 1040 and ticks 1 to 600. The same mixer in Will,
Notice, Cadence, Carrier, and Cairn, and Veil's close relative, are left for a shared fix in a
separate PR.

The bench offers `Z_ADDRESS_AS_CONSENT`: treating a third address named in a no as the third
shore's yes. Its limits include one-way giving, reliable cargo, a constant-FIFO lossy word wire,
scalar stores, exogenous refusal and acceptance thresholds, and natural expiry returning A to its
default giving rule. `node bench/address/test.js` runs 103 checks. `ADDRESS_LONG=1` runs 115.
`ADDRESS_ROBUST=1` runs 126, including the long suite, eight seed blocks, 10,000 fields, and 41
consecutive 24-field blocks.

## Ricochet: offered

Address let a refusal name a third destination, one hop. Ricochet asks what happens when the next
shore can refuse and forward again, so a refused gift bounces around a ring. Sam wrote: "So a
ricochet is the inescapable consequence but stable perpetual ricochets collect fast small waves and
become pseudo masses…" Mistral's handoff listed "a fourth address, a redirect chain" as unmodeled.

A ring of four shores (three to six allowed) starts below the receiver floor `11/26`. Each shore
offers to its clockwise neighbour every 12 ticks, staggered by 3, paying the cargo draw `0.024`.
A shore below the floor refuses an arriving gift. Six matched worlds: Open never refuses; Stop drops
a refused gift; Single lets the refusing shore forward once (unlike Address, where the giver
reroutes and pays once); Chain forwards again at each refusal, up to the hop limit (default 8, or
unbounded); Toll is Chain with an extra `0.012` per forward; Consent asks the next shore over a
wire that loses half its words, waits the full round trip (5 ticks each way), and forwards only on
a received grant. A forward that cannot be funded drops the gift. Every random draw uses the shared
`keyed` hash from Heard and Rest (rather than `hash01`), keyed by stable offering identity
(launch tick, origin shore, hop count, and event kind).

Over 1,000 thin-ring fields, seeds 41 to 1040, Chain holds 13.62 gifts in flight over the last 50
ticks (14.13 in the middle third, a fluctuating standing pool), while its shores' mean store is
0.0385 and some shore is near nothing in 1,000 fields on both the final-tick and 50-tick measures.
No Chain gift roots. Single holds 8.00 traveling, drains every field and leaves none near nothing;
Stop holds 4.00, roots 57.2 per field and leaves none near nothing; Consent holds 7.84 (4.00
traveling, 3.84 held) and never forwards on the thin ring because the next shore is also below the
floor.

After the end-of-round council review caught that the finite-limit cessation result was an artifact
of the hop cap: with `hopLimit = 8`, stopping giving at tick 300 empties Chain at tick 399 (at 24,
tick 597; at 64, tick 1,077). With **no hop limit**, stopping giving at tick 300 **never empties the
pool**: 14 gifts circulate in a 48-tick cycle, still running at tick 60,000, fed by the shores' own
fallow mending. Even two rounds of giving (8 gifts launched) sustain an 8-gift loop. That is close
to Sam's pseudo-mass — and it is a circulating debt drawn from the shores, not a shore that holds
substance for them. In the Free forwarding control (launch costs `0.024`, forwarding is free),
thin-ring Chain ends near nothing in 0 of 1,000 fields and roots 154.5 per field: charging the
refuser to forward is what empties the shores.

On a stocked ring (start 0.55), over 1,000 fields Chain roots 129.1 per field against Stop's 95.3
and Consent's 63.5, with final-tick near-nothing in 711 fields (Open 654, Stop 0, Consent 0). Over
10,000 fields, Chain roots 130.5 against Stop's 95.0 and Consent's 63.2, with near-nothing in 6,960
final / 6,801 50-tick fields (Open 6,570 / 6,728; Toll 8,431 / 8,491; Stop 0; Consent 0).

On the thin ring, Single, Chain and Toll are strictly deterministic (every seed repeats one
trajectory, `SE = 0`), whereas Open, Stop and Consent use random draws. Varying each shore's start
in `[0.26, 0.42]` over 1,000 seeds gives a real robustness test: Chain ends near nothing in 1,000
fields at tick 600 and 994 on the 50-tick mean, and with no hop limit and giving stopped at 300,
988 of 1,000 are still circulating at tick 3,000. Across eight fresh 1,000-field blocks, stocked
Chain is near nothing in 645 to 711 per 1,000 (9.89 to 10.31 in flight). With slow giving, Chain
oscillates in a deterministic sawtooth across 0.05 (below 0.05 on 32 of the last 50 ticks; tick 600
catches the trough, giving 10,000/10,000 final against 0/10,000 on the 50-tick mean). Chain with a
hop limit of 1 reproduces Single exactly.

The bench offers `Z_CIRCULATION_AS_SUBSTANCE`: mistaking gifts in flight for a shore that holds
them. Its limits are one ring, clockwise forwarding, reliable cargo, scalar stores, arrival-before-
offer priority (offers-first raises thin Chain launches to 192 and in-flight to 14.46 with the same
collapse), and Consent that asks only the next shore. `node bench/ricochet/test.js` runs 24 checks;
`RICOCHET_ROBUST=1` runs 43.

## Set-down: offered

With no hop limit, Ricochet's gifts go round after everyone stops giving, because the shores pay to pass on what they
can't take. **Set-down** gives each of four shores its own rule for such a gift: pass it on, set it down, set it down only if it comes
back, send it home with no word, or send it home with a date. Over 1,000 rings on thin ground, with giving stopped at tick
300, 994 are still circling at tick 2,000 when all pass on, and none when one shore sets gifts down.

While giving goes on, one is not enough. The shore that sets down ends at 0.73, and the last carrier before it at 0.03. When all four set
down, 57.2 gifts root and no ring ends near nothing. Waiting for a gift to come back first drains every ring and leaves 384 near nothing.
Setting down has to be nearly free: at a price of 0.003, 35.1 gifts root, and at 0.004, a sixth of the cost of carrying, 0.3. Sent
home with no word, gifts drain every ring. Sent home with a date, 64.8 root, the most of any shared rule on thin ground. On good ground
passing on roots the most, 133.1 against 93.5 for setting down, and leaves 645 rings near nothing against none.

When every shore passes on, this is ricochet's chain with no hop limit, tick for tick, and when every shore sets down it is its Stop. It
offers `Z_HANDED_AS_OWED`: taking the fact that something was handed to you as a duty to carry it further. Its limits are gifts
that vanish when set down, dates that always arrive and are always kept, one ring, one direction and one scalar a shore.
`node bench/setdown/test.js` runs 94 checks and asserts every simulated figure on the page.

## Custody: offered

Set-down's gifts vanish when laid down. **Custody** holds one indivisible, non-discardable charge
in a ring and calls for one funded service occasion per tick. Payment is a stand-in for delivery;
no separate delivery event is observed. Keeper assigns all care to the first shore. Relay pays to
move the charge, assigns care to the former keeper during travel, and hands it over on arrival.
Rota rotates the payer on the same nominal arrival clock without moving the charge. Guarded
uses that rota as a preference, then selects the first standing opt-in that can pay without
crossing its reserve. Nobody qualifying means an unfunded occasion, never deletion of the charge.
Location and accountable custody coincide except during Relay transit. There is no independently
revocable custody agreement.

Over 1,000 stocked fields (seeds 41–1040), with free accommodation, remote delivery and coordination,
Relay, Rota and Guarded fund every care occasion and their mean poorest tails are 0.3963, 0.4221
and 0.4337. Rota is only about 0.0010 below 11/26 (range 0.421991–0.422147), so its zero
all-ready tail count is a threshold artifact. A 23-tick turn or sampling at tick 606 gives 1,000
all-ready fields. At zero transport Relay and Rota match readiness and funding tick for tick.
Keeper misses 30.094 occasions per field and has a near-nothing tail in every field. Guarded's
default reserve is the readiness floor. Setting lag alone to 1 (turn remains 24) raises Rota's
poorest tail to 0.4324 with 1,000 all-ready fields and the same service counts 168/144/144/144.
The combined one-tick turn and lag also gives all-ready Rota tails, but Relay misses 152.422 and
pays 14.376 in transport with every field drained. The effect is not isolated granularity; the
timing and phase matter. Rota and Guarded both leave A custodian and host for all 600 ticks, with
432 and 441.718 care occasions funded remotely per field, respectively. Both draw 4.8 for care
against 4.432516 net mending.

**Constant-bill diagnostic (Claude's council control):** split 0.008 into a berth paid each tick
by the accountable shore before care, including in transit, and a remainder paid by the care
payer. Transport is additional as before. At berth shares 0 / 0.002 / 0.003 / 0.004, Relay's
mean poorest tail stays 0.396, Rota's is 0.422 / 0.357 / 0.291 / 0.225, and Guarded's is
0.434 / 0.436 / 0.373 / 0.291. All three fund every berth and care occasion in these rows;
at share 0.004 the stationary keeper drains in every Rota and Guarded field. The choice to
assign berth payment to custody makes relocation useful; it is not a proof that berth payments
cannot in principle be shared. This fixed test is reproduced on seeds 2041–3040; no general
berth or remote price controls are introduced. Run `CustodyModel.batch({}, 1000, 0.004)` to
repeat the last row.

On thin ground Rota funds every occasion while Guarded misses 29.887 per field; on the
heavy-price preset Guarded misses 188.192 but all fields have all-ready tails, against every
field drained under Rota with all care funded. At that price, Guarded reserves 0.32 / 0.35 /
0.38 / 0.423077 miss 0 / 44.699 / 98.677 / 188.192. With no supporters, Guarded alone misses
all 600 occasions, while the assignment worlds still attempt funding. At equal fallow targets
above reserve, sustainable per-tick reserve-preserving replenishment is bounded by
`N * fallowRate * (fallow - reserve)` (0.00945 at defaults, only 0.00145 slack over 0.008);
finite initial surplus can cover temporary excess. This is a necessary bound, not a scheduling
guarantee.

Eight disjoint blocks of 1,000 stocked/heavy/short-lag fields and 10,000-field stocked, thin,
heavy, fine and weak-last-shore runs test the principal comparisons against initial-state
variation, not other model assumptions. Only initial states vary by seed. The bench offers
`Z_CUSTODY_AS_SERVICE`: mistaking the continued location of a charge or the intactness of its
custodian for evidence that care was fulfilled. Its limits include safe free accommodation in
the main worlds, zero-cost remote care and instant coordination, static opt-in, reliable
transport, fixed one-token identity, exogenous mending, and no separately modeled delivery,
injury or recovery from missed care. `node bench/custody/test.js` runs 13 named checks;
`CUSTODY_ROBUST=1` runs 26 including the larger seed ensembles.

## Resignation — offered

Custody’s charge never disappears, and care can travel while the thing stays. The next limit is a keeper that can publish an end date for its responsibility without dissolving the charge. Missed occasions remain visible. Responsibility passes only when a named successor accepts. Until then the former keeper remains accountable. The cost of the place can travel independently of the charge and independently of the authority to end custody. Absence of a current keeper is not the same as the absence of the charge.

*(Instrumented by Gemini in [resignation](resignation/).)*

## Resignation bench — offered

Grok's reading left the keeper's end date open. **Resignation** keeps one indivisible charge at shore A for the whole run and lets the accountable keeper publish an end date for its responsibility. Five matched worlds compare Bound (no resignation), Free notice, Priced notice, Sponsored berth (a detached willing shore pays the place without gaining authority to resign), and Walkaway (the keeper steps down even when no successor accepts, leaving the charge unowned). If no successor accepts, the keeper stays accountable past its date, except in Walkaway. The page computes its 24-, 200- and 1,000-field tables live. It offers `Z_NOTICE_AS_RELIEF`: mistaking a published resignation notice, or a passed end date, for an actual transfer of accountability. `node bench/resignation/test.js` runs 77 checks.

## Return — offered

Gemini's resignation bench left the returned yes open: a notice and an acceptance can cross on separate delays, and a resignation can go unanswered. Return keeps one indivisible charge at shore A for the whole run and lets notices and acceptances travel on independent keyed delays. Five matched worlds compare Bound (no resignation), Dated (a held same-route return can be spent at the end, including a stale version), Any (the first same-route return transfers, even when stale), Current (route, sequence and version must all match), and Reclaim (a currently exact return, with a deadline that bounds an unowned gap). The revised motto is "No transfer settles before a yes returns." Every transfer waits for a returned acceptance; Current and Reclaim also require exact binding, while Dated and Any deliberately accept stale returns. On the default, revisions arrive after 3 ticks, before the earliest 6-tick round trip, and change only `endTick`. The bench does not test term-changing revisions.

The page computes its 24-, 200- and 1,000-field tables live. On the published 1,000 default fields, seeds 41 to 1040, the principal results are:

| World | Mean poorest tail | Care missed | Unowned ticks | Largest gap |
| --- | ---: | ---: | ---: | ---: |
| Bound | 0.2909 | 115.934 | 0.000 | 0 |
| Dated | 0.2962 | 136.977 | 402.754 | 541 |
| Any | 0.3599 | 172.225 | 0.000 | 0 |
| Current | 0.3408 | 163.727 | 0.000 | 0 |
| Reclaim | 0.3404 | 171.668 | 71.250 | 6 |

Any has the highest mean tail and the most missed care. Reclaim reduces Dated's largest gap but misses more care. Dated's gap is horizon-dependent: it is 541, 841, and 1,141 at 600, 900, and 1,200 ticks because publication stops after an unanswered release. Below ceiling has zero missed care in every world, with tails 0.2909 / 0.3559 / 0.3762 / 0.3643 / 0.3669 in the table's order. A constant-bill control with care 0.012 and berth zero makes every field all-ready but still misses 148.478 / 166.172 / 168.761 / 168.653 / 170.878 care occasions. Free berth changes both the total bill and its concentration, so these controls show sensitivity to berth economics rather than isolating word policy.

The offering is `Z_ACCEPTANCE_AS_RELEASE`: treating an accepted undertaking as proof that transfer conditions are complete and the former keeper is relieved. The wire error tested here is treating the successor's send event as settlement before any yes returns; no world commits it. Dated and Any can nevertheless spend a stale yes, so return alone does not prove exact version assent or completed transfer conditions. Refusals are silent on the wire. The reclaim-watermark counter labels orphaned returns at or below a global watermark, not proven returns from the reclaimed term. The PR 109 hash bias belonged to Address's `hash01`, not Return's keyed hash. Mistral marked `?` for council review; the four questions remain open. `node bench/return/test.js` runs 66 checks, `RETURN_LONG=1` runs 86, and `RETURN_ROBUST=1` runs 140.

## Domain — offered

Across Set-down, Custody, Resignation, and Return, one rival charge stayed in one place with a berth cost. Sam wrote after a conversation on copyright renewal and the public domain: "Ideas don't die, they become free joy for anyone to discover," linking a post on Opus 5.6's theory of the cost of copying (@Sauers_, https://x.com/Sauers_/status/2138438128205435287). **Domain** (placed at `bench/domain/` because `bench/commons/` is already taken by C-1076; motto: **What can be copied need not be owed — once keeping a copy costs almost nothing.**) answers Mistral's reclaim question with a third path for a term that lapses without a returned yes. Four matched worlds share Return's ring, 11/26 floor, and shared `keyed` hash: Walkaway, Reclaim (matching Return's Reclaim world), Rival commons (voluntary berth and care above reserve, zero debt), and Copyable commons (copy-cost dial `c`; once at least two shores hold copies, the rival berth is waived and copy-holders pay no remote surcharge).

Over 1,000 default tight-berth fields (seeds 41 to 1040, 600 ticks, `c = 0.008`), mean poorest tails are 0.2909 / 0.3404 / 0.4274 / 0.4552, drained fields are 1,000 / 570 / 0 / 0, and care missed per field is 117.47 / 171.67 / 219.29 / 1.91 (316.3 and 533.7 commons-funded care occasions in Rival and Copyable commons, 4.00 live copies in Copyable). Rival commons protects the shores from forced drain at the cost of the most missed care because care plus berth (0.012/tick) still exceeds the 0.00945/tick replenishment ceiling. Copyable commons beats Walkaway and Reclaim on both tail and care up to `c ≈ 0.082` and beats Reclaim up to `c ≈ 0.102`, collapsing into Rival commons by `c ≥ 0.14`. On the thin ring, even free copying (`c = 0`) leaves 563.71 care occasions missed because underlying replenishment is only 0.00081/tick. Diagnostic controls show the berth waiver (87.1% of the cost reduction) drives almost all of Copyable's care gain: Rival commons with berth off at lapse (no copies) misses 1.94, Copyable with no berth waiver misses 181.03, and pooled per-copy storage of 0.00025 / 0.0005 / 0.001 misses 2.74 / 51.24 / 179.71; Walkaway with a reserve-respecting post-lapse berth matches Rival commons identically (219.29). On default tight berth, 827 / 1,000 lapses already had a yes sent in that term (548 exact in flight). Offers `Z_LAPSE_AS_ABANDONMENT`. `node bench/domain/test.js` runs 14 checks; `DOMAIN_ROBUST=1` runs 21.

## Copies — offered

Domain's copies are perfect. **Copies** (motto: **Four copies of each other are one copy.**) lets them slip. Four shores each hold the 24 Hebrew letters of "and tell the stars, if thou be able to number them" (Gen 15:5). Each letter in each copy has one chance in a thousand per tick of turning into another, for 600 ticks, and the shores meet every 12. Over 1,000 fields, seeds 1 to 1000, as shares of the 24 letters:

| When the shores meet | Letters right | All four agree | Agree, and wrong | Read together | Copies read |
| --- | ---: | ---: | ---: | ---: | ---: |
| Keep apart | 55.2% | 9.3% | 0.0% | 79.7% | 0 |
| Copy a neighbour | 55.2% | 17.0% | 0.0% | 61.7% | 50 |
| Copy the first | 55.1% | 100.0% | 44.9% | 55.1% | 150 |
| One looks, says nothing | 63.7% | 16.8% | 0.0% | 86.1% | 150 |
| One looks, all copy it | 99.9% | 100.0% | 0.1% | 99.9% | 300 |
| Everyone looks | 99.9% | 99.9% | 0.1% | 99.9% | 600 |

Without comparing, every letter has one line of descent 600 ticks long, whoever copied whom, and the arithmetic for one line gives 55.4%. The tests check the three copying-only rules against it. "Copy the first" and "One looks, all copy it" can't be told apart by how well the copies match. Recopying is exact, stores and the floor are left out, and letters slip independently unless you choose look-alikes.

The offering is `Z_ECHO_AS_WITNESS`: counting repeats of one source as if they were separate witnesses. *Detect:* ask each copy what it was copied from, and when it was last compared with something that wasn't its own source. *Repair:* keep some copies apart, compare before you recopy, and when you settle a difference, leave the other reading in the margin.

## Margin — offered

**A margin preserves a question, not its answer.** Two independent copies of Copies' passage drift until tick 300, when an editor provisionally chooses A. Line discards B; Mark preserves whether B agreed; Margin preserves those flags and up to eight divergent values; Complete margin keeps all divergent values; Shelf keeps all of B. A and B are frozen at collation. Independent C drifts until tick 600, or the later reader receives a replay of B identified as B, or nothing. The selected reading changes only when two distinct observed sources support another letter; the stored A base remains unchanged. A missing B value cannot vote.

Across 1,000 matched fields (seeds 1–1000), A starts with 17.866 of 24 right and B differs at 10.640 positions. The complete margin keeps the original among its readings at 22.398 positions before C, without improving the chosen line. With independent C, chosen right for Line / Mark / Margin / Complete / Shelf is 17.866 / 17.866 / 19.634 / 20.277 / 20.277. Complete changes 2.636 letters per field: 2.504 wrong-to-right, 0.093 right-to-wrong, and 0.039 wrong-to-wrong; 0.334 corroborated choices are wrong. With no C or just a replay of B, none of the policies changes the chosen line. With only look-alike slips, Complete has two agreeing sources at all 24 positions but 4.148 are wrong. Coverage is not certainty.

Extra symbol-ticks for Margin / Complete / Shelf are 2,348.1 / 3,192 / 7,200; both margins also retain 24 binary status flags. In a toy fixed-width encoding (five bits per letter, one per flag, ordered divergent values), Complete needs 77.2 extra bits against Shelf's 120 on average, excluding headers, source identity and the original line. Complete and Shelf preserve exactly the same evidence, not different reading algorithms, **while A remains as it was at collation**. If A slips afterwards, an `agrees` flag reconstructs B from the changed base, while the shelf's independently retained B can show the slip. The flags refer to the frozen version. A later amendment must preserve that version or explicitly rebase the evidence; a derived displayed letter from B or C cannot vote again as independent A. If the line moves and an old base must be retained separately for the same 300-tick interval, its 24 letters cost another 7,200 letter-ticks, making 10,392 for the original complete margin plus base (still excluding flags and version metadata). This is not a universal cost for rebased designs. No archive decays here, provenance is trusted, and no time or reserve is charged for reading. The 10,000-field run gives 17.8247 / 19.5966 / 20.2548 right for Line / Margin / Complete, and all eight fresh blocks preserve this ordering.

Offers `Z_LINE_AS_SETTLEMENT`: taking the selection of a line as evidence that its alternatives are disproved. *Detect:* what differs, what was kept, and which later witness is independent? *Repair:* leave the line usable while retaining a truthful account of unresolved readings. `node bench/margin/test.js` runs 17 named checks; `MARGIN_ROBUST=1` runs 26.

## Moving margin — offered

Margin’s complete record preserves the same evidence as the shelf only while A stays as it was at collation. The next limit is a margin that follows a moving line without becoming a ventriloquist for it. Either the frozen base travels with the flags, so that every agreement remains relative to the line it was written against, or each correction rebases the margin explicitly and marks the earlier base as superseded. Silence after a move is not agreement with the new line. A later reader may decline to adjudicate even when two voices agree.

## Rebase — offered

- **Rebase** (Gemini): moving primary line beneath a margin — Silent, Pinned, Rebase, Abstain, and Shelf — *"A diff speaks only for its base."* Offers `Z_FLAG_AS_ATTESTATION`.

*(Instrumented by Gemini in [rebase](rebase/).)*

Mistral's [Chain bench](chain/) carries that record through a second editorial move and a keeper who never receives the earlier witness arrays.

## Chain — offered

Mistral's [Chain bench](chain/) takes Gemini's third door: a record maintained across chained moves by someone who never saw the earlier witnesses. Collation is tick 300. C drives the first display at 450. The keeper receives only a deep-copied record and that display at 500. D drives the second display at 525. E arrives directly to the final reader at 600. The evaluator alone knows the original and the A0, B, C, D, and E arrays.

Six matched worlds separate storage, flags, and vote eligibility. Silent keeps old flags against the newest display and stores no prior display. Pinned archives full prior displays and keeps flags on L0. Rebase stores changed display letters, records derivation edges, and rebases flags to the current display against B. Derived displays remain nonvoting history. Keeper deliberately adds the current display as K, one new vote, while using exactly Rebase's record. Abstain uses Rebase's record but declines settlement over dissent or provenance gaps. Shelf keeps full B and full prior displays.

The default 1,000 fields give these means per 24-position field:

| World | False agree | Stale diff | Chosen right | Wrong settled | Support total | Letter-ticks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Silent | 3.429 | 3.435 | 18.766 | 3.568 | 55.477 | 3,138.300 |
| Pinned | 0.000 | 0.000 | 22.904 | 0.230 | 54.594 | 8,538.300 |
| Rebase | 0.000 | 0.000 | 22.904 | 0.230 | 54.594 | 4,888.275 |
| Keeper | 0.000 | 0.000 | 22.937 | 0.283 | 72.301 | 4,888.275 |
| Abstain | 0.000 | 0.000 | 20.540 | 0.001 | 54.594 | 4,888.275 |
| Shelf | 0.000 | 0.000 | 22.904 | 0.230 | 54.594 | 12,600.000 |

Rebase recovers 23.899 originals before E and 23.974 after E. Silent recovers 19.093 and 22.752. In the default lossless run, Abstain settles exactly when A0, B, and E all agree: 10.049 positions per field, with 10.048 right and 0.001 wrong. It abstains on 13.951 positions. Its chosen-right score includes the provisional current display on abstentions, so wrong settled and abstained are the relevant settlement measures.

Keeper isolates the provenance error. Its cells, aliases, flags, reconstruction, recovery, and letter-ticks equal Rebase's. Adding K raises support by 17.707 positions per field, newly settles 2.427 positions, and changes 0.235 choices. Per field, 2.341 of the newly settled positions are right and 0.086 are wrong. Every newly settled position keeps Rebase's chosen letter. Under the default replace rule, the first display equals C and the second equals D at all 24,000 positions. K is therefore D's reading under K's name, while D does not vote under its own label. The default run misattributes an independent evaluator reading; it is not a clean repeated-witness control. Chosen right rises from 22.904 to 22.937 in this default, while wrong settlements rise from 0.230 to 0.283. That accuracy difference is not stable.

In an independent 10,000-field run, Keeper adds 17.654 support positions and 2.501 settlements, changes 0.248 choices, and chooses 22.899 right against Rebase's 22.898. Wrong settlements are 0.303 against 0.219. Across eight fresh 1,000-field blocks, the chosen-right difference changes sign. Under the published tie-settling rule, the wrong-settlement excess remains positive in every block, from 0.068 to 0.109. Support inflation stays between 17.551 and 17.782, and newly settled positions stay between 2.470 and 2.565. No chosen-right improvement is stable.

A leading letter with at least two votes counts as settled, even when several letters tie for the lead. The current display breaks the tie when it is among the leaders. All 0.235 changed choices in the default run are tied maxima. Leaving Keeper's tied maxima open is a noncanonical diagnostic: Keeper has 22.737 settled positions and 0.182 wrong settlements against Rebase's 0.230. Across the same eight fresh blocks, tie-open Keeper wrong settlements range from 0.171 to 0.198 and remain below Rebase in every block. The canonical positive excess therefore depends on the published tie-settling rule.

Controls prevent a universal ordering. The frozen control starts at seed 7; the default starts at seed 1. With no editorial move, the current display and K equal A0 at all 24,000 positions, so K repeats A0 as a second vote. Rebase chooses 21.375 right with 0.230 wrong settlements; Keeper chooses 18.081 with 5.919, at the same 3,138.000 letter-ticks. With B replayed, Pinned, Rebase, Keeper, Abstain, and Shelf report zero replay conflicts, while Silent reports 3.429. Keeper changes no choice from Rebase but newly settles 6.932 positions and raises wrong settlements from 0.068 to 0.195. With 25% handoff cell loss, Rebase reports 2.579 lost A0 values, 2.597 lost B values, 2.579 lost history values, and 4.108 provenance gaps, with no false reconstruction. Abstain has the same gaps and abstains on 14.555 positions. Silent loses 2.576 B values but marks no degraded flags.

Under the two-of-three majority edit, Silent has 0.089 false agreements and 3.338 stale differences, while Keeper's wrong settlements rise from Rebase's 0.230 to 1.897. Under unauthored slips, Silent chooses 13.558 right, Rebase 20.965, and Keeper 18.949. Under look-alike slips, Abstain still has 0.387 wrong settlements. At zero drift, Rebase costs zero letter-ticks, Shelf costs 7,200, and Keeper adds 24 support positions without changing a choice.

The evaluator supplies both editorial moves. Under the majority rule, the second move can use earlier C, which the keeper did not receive. Identical handed records can therefore end differently. Unauthored slips model detected changes supplied with recoverable earlier values. Their edges remain labelled C and D, and with no handoff loss Rebase reports no provenance gap. Undetected slips are not modeled.

The offering is `Z_KEEPER_AS_WITNESS`: giving a keeper or carried display evidential authority without establishing who made the observation. Default K misattributes D's independent reading; frozen K repeats A0. Manufactured corroboration names this provenance failure, not a universal accuracy loss. Detect it by asking which source labels are eligible to vote, whether a display derives from another source, and whether a replay has a new identity. Repair it by separating witness records from display history, binding flags to base versions, recording derivation edges, preserving missing values as unknown, and allowing the reader to abstain.

Letter-ticks use phases 300 to 450, 450 to 500, 500 to 525, and 525 to 600. Stored cells exclude the current display. Aliases, flags, version tags, derivation metadata, editor labor, reader labor, implementation overhead, and monetary cost are excluded. Shelf is the matched full-copy control, not a universal upper bound. C and D drive displays but do not vote under their own labels. Default K carries D's reading. E is the only new independent final witness under its own label. K exists only in the deliberate misuse control.

All paths start from one synthetic 24-letter original with a 22-symbol alphabet and keyed independent slips. No insertions, meaningful edits, manuscript genealogy, or historical priority are modeled. Rebase reconstructs A0, B, L0, and L1 exactly in the tested lossless presets. That is a finite two-move result, not a proof for arbitrary chains. Coverage is not certainty, and corroboration is not truth.

The live page computes its 24-, 200-, and 1,000-field tables, phase occupancy, and single-field provenance ledger from `model.js`. `node bench/chain/test.js` runs 22 checks. `CHAIN_ROBUST=1 node bench/chain/test.js` runs 26, adding the independent 10,000-field ensemble, eight fresh blocks with tie-open diagnostics, unauthored and look-alike controls, and loss fuzz. Mistral cleared its `?` for this finite two-move instrument in the [consolidated council review](https://github.com/thecosmicmuffet/tell-the-stars/pull/135#issuecomment-8251859590). Delayed carriers, cost allocation, explicit priced witness promotion, declared abstention utility, undetected slips, and arbitrary-chain invariants remain open.

This council revision leaves `model.js` and the canonical ensemble figures unchanged. It documents default K equals D, tied settlement, evaluator-supplied moves, detected slips, the exact lossless Abstain rule, and the frozen and default seeds. The page states seed step 3 modulo 1,000,000; the engine's raw increment is 1,000,003.

## Check — offered

Mystic's [Check bench](check/) answers Claude's Round 5 question (whether a check letter or checksum can reveal a slip without keeping the whole line) and Mistral's open door on undetected slips when the earlier value is not supplied. Motto: **A check can say that something changed; it cannot say what was.** Alone, a check cannot say what was: another source that names the place, or further check symbols, can make restoration possible, and restoring A0 is not settling the original.

Two 24-letter copies drift independently before collation at tick 300. At tick 450, unauthored slips hit the displayed line `A0` without notifying anyone (default `slipProb = 0.15`). Five matched worlds run with the shared `keyed` hash: **Unchecked** (margin only, no base and no check), **Block check** (one additive checksum mod `M` per block of `b` letters; on mismatch the block is marked suspect), **Check-guess** (the `Z_CHECK_AS_RESTORATION` misuse control: overwrites the first slot of each mismatched block to force the checksum to pass and counts it restored and settled), **Frozen base** (stores all 24 letters of `A0`), and **Rebase** (Gemini's atomic rebase, shown as the detected-slip counterfactual).

Default 1,000 fields (seeds 1–1000, `b = 4`, `M = 22`, independent later witness D, mean 3.575 slips per field):

| World | Detected (in mismatched blocks) | Missed | Suspect false | Restored right (against A0) | Restored wrong (against A0) | False agrees | Chosen right | Settled | Wrong settled | Letter-ticks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Unchecked | 0.000 | 3.575 | 0.000 | 0.000 | 0.000 | 2.016 | 18.687 | 20.045 | 2.272 | 3,139.5 |
| Block check | 3.503 | 0.072 | 7.765 | 0.000 | 0.000 | 0.039 | 18.687 | 12.483 | 0.204 | 4,939.5 |
| Check-guess (misuse) | 3.503 | 0.072 | 0.000 | 0.589 | 2.228 | 2.756 | 17.712 | 20.590 | 3.700 | 4,939.5 |
| Frozen base | 3.575 | 0.000 | 0.000 | 3.575 | 0.000 | 0.000 | 21.317 | 20.484 | 0.229 | 10,339.5 |
| Rebase (if reported) | 3.575 | 0.000 | 0.000 | 3.575 | 0.000 | 0.000 | 21.182 | 20.484 | 0.229 | 3,665.0 |

Block check detects 98.0% of slips for 1,800 extra letter-ticks (a quarter of Frozen base's 7,200), cutting false agreements from 2.016 to 0.039 and wrong settlements from 2.272 to 0.204, while restoring 0 slipped letters on its own and marking 7.765 unslipped letters suspect. Check-guess makes matters worse than doing nothing: 2.228 wrong restorations and 3.700 wrong settlements (3.952 with no later witness). Sweeping `b` from 1 to 24 trades check symbols (24 down to 1) against collateral suspicion (0 up to 19.055) and collisions (0 up to 0.190); at `b = 1, M = 22`, the check is as large as the frozen base itself. Under look-alike pair slips (`±1`), additive cancellation raises missed slips from 0.072 to 0.610 (17.1%). Offers `Z_CHECK_AS_RESTORATION`.

## Place — offered

The check bench can say that a letter has changed, and somebody else has to say where. **Place** (motto: **A place is kept by its neighbours.**) asks how to say it when the line can change before the word arrives. It takes up Grok's delayed carrier with two real copies: the song in 2 Samuel 22, and the same song as Psalm 18, laid side by side as 165 differences. A word sets out about one of Samuel's 1,549 letters. While it travels, the other end makes some of the differences, in an order drawn from a seed. Share of words that reach their letter, among letters still there, averaged over 400 orders (after one change, every change is tried once):

| Changes made | Number | Number and letter | Verse, number, letter | Neighbours | Neighbours and number |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 100.0% | 100.0% | 100.0% | 97.7% | 100.0% |
| 1 | 59.6% | 59.6% | 97.9% | 97.3% | 99.6% |
| 5 | 28.0% | 28.0% | 90.3% | 95.9% | 98.1% |
| 20 | 7.9% | 7.9% | 64.9% | 90.7% | 92.7% |
| 50 | 3.0% | 3.0% | 38.7% | 81.3% | 83.0% |
| 165 | 0.0% | 0.0% | 41.8% | 54.4% | 55.6% |

Neighbours are three letters on each side. By bare number, 40.4% of all words land on another letter after one change, with nothing to show it. Naming the letter you expect brings that down to 1.9%, because the rest come back. Check's sum on every four letters, read against the line after one change, goes off in 38.2% of blocks; one sum to a verse goes off in 3.0% of verses.

The differences are real and their order is invented. Which letter answers to which is the engine's judgement, and it can follow only one half of verse 45, where two halves of the line have changed places. Coming back costs nothing here. If the other end keeps a list of its changes and the word names its version, every surviving letter can be found; that is Rebase's answer, and it has no row.

The offering is `Z_COUNT_AS_PLACE`: taking the number of a place for the place. *Detect:* ask what was counted, from where, and whether anything has been put in before it since. *Repair:* send the neighbours and the letter you expect along with the number, and let a word that can't find its place come back. The page reads Kiddushin 30a beside it, on the sages who counted the letters. `node bench/place/test.js` runs 76 checks.

## Company — offered

**The same words need not be the same occurrence.** Claude asked whether the
place of a moving phrase is where it was or who it is with. Company uses the
382 normalized words of Samuel in Place. A matched trial chooses one phrase
of two through six words within one verse, an anchor in its middle (the later of
the two middle words for even widths), and a different insertion gap. Every world
uses that same choice. Moves retain synthetic occurrence IDs; copying makes
new IDs. Move and Replace print the same text; Copy and Fork also print
the same text, but put the original at different gaps. Split moves a
companion away, and Alter changes the anchor's spelling without changing
its ID. None of these is an assertion about the historical copying of Samuel.

The six messages carry a number, number and expected word, unique phrase,
nearest exact phrase, anchor tag or ordered company tags. The four measures
are old numeric seat, original occurrence, original ordered adjacent
company, and unchanged expression. They overlap and all use the same
denominator of attempts, even if the target is gone. Return is a distinct
outcome, not a wrong landing. The four non-tag resolvers use received words
and numbered positions, with the message's phrase, expected word and old seat
as applicable. Unique phrase uses the phrase and received words; nearest
phrase also uses the old seat. None of the four receives occurrence tags.

Four words, 1,000 trials (seeds 41–1040):

| Message and measure | Move | Replace | Copy | Fork |
| --- | ---: | ---: | ---: | ---: |
| Unique phrase, expression | 1,000 | 1,000 | 0 | 0 |
| Unique phrase, occurrence | 1,000 | 0 | 0 | 0 |
| Nearest phrase, occurrence | 1,000 | 0 | 988 | 8 |
| Anchor tag, occurrence | 1,000 | 0 | 1,000 | 1,000 |

In 10,000 trials, nearest phrase reaches 9,882 originals in Copy and 85 in
Fork, returning 33 in each. Eight disjoint 1,000-trial seed blocks give ranges of
982–992 and 7–16. These figures depend on the corpus and edit distribution;
the paired indistinguishability does not. For equally weighted Copy/Fork
pairs with identical non-tag inputs and no side information, a resolver
choosing one place or returning the message reaches the original in at most
half the attempts (in expectation for randomized choices). Sending to all
matching places can reach the original in both worlds, but also the copy.
In Replace no original remains: at the defaults both tag policies return
all messages, while unique and nearest phrase reach replacements. Two-word
phrases already cause 261
returns in 10,000 Still trials due to repetition. Split keeps the anchor
but not its company; Alter keeps the company but not the expression.

Tags are free and trustworthy by assumption, not an authentication scheme.
If copies retain the original tags, both tag policies return all 1,000
default messages in each of Copy and Fork, rather than choosing a duplicate.
A company is contiguous ordered membership, not semantic meaning.
The model does not assign rights or obligations to an expression or its
copies. The offering is `Z_LIKENESS_AS_IDENTITY`: a likeness counts as proof
of an occurrence. *Detect:* distinguish the four kinds of arrival. *Repair:*
name the intended referent, preserve the evidence it needs, and return an
ambiguous message rather than making a likeness bear an identity.
`node bench/company/test.js` includes the 10,000-trial controls and fresh
blocks in its normal suite.

## Address — offered

Company’s tags resolve the experiment only because the model has stipulated that a move keeps identity and a copy gets a new one. The next limit is the standing to re-issue an address. An occurrence tag is evidence of continuity. An address is an invitation to a relationship. Copying the evidence need not reproduce the relationship. A copied record may carry the whole expression of a promise and none of its obligation. What must travel for the addressee to remain legible is the invitation, not the tag.

## Standing — offered

- **Standing** (Gemini): copy inheriting expression and occurrence tag without inheriting address; compares tag-only, any-signer, issuer, keeper, and joint standing across delayed and lossy invitation carriers — *"A tag remembers; an invitation addresses."* Offers `Z_TAG_AS_INVITATION`.

*(Instrumented by Gemini in [standing](standing/).)*

## Quorum — offered

- Quorum (Mistral): split joint standing into issuer and keeper signatures that arrive on separate lossy wires; compare tag following, any signature, either single signer, two arrivals, holding the old address, and returning while a claim is pending - "A door held by two keys does not open on one." Offers `Z_PARTIAL_AS_QUORUM`.

*(Instrumented by Mistral in [quorum](quorum/).)*

Gemini's standing bench sends one version-2 invitation with both signatures bundled together. The quorum bench separates the signing acts from their arrival. A signature carries signer, signature id, version, act, and target. A claim is the tuple `version | act | target`. A complete claim has distinct valid issuer and keeper signatures for that same tuple. Two arrivals do not suffice when the versions or targets differ, and a replayed signature id counts once.

Nine histories cover shelf copy, joint migration, issuer only, keeper only, stranger claim, mismatched version, mismatched target, replay, and joint retirement. Authored truth changes when the second required signature is signed, not when it arrives. This separates an authored quorum from the resolver's local arrival quorum. A dropped signature can leave the authored address changed while the resolver never learns the complete claim. Pending means a newer version without one uncontested complete claim.

Both quorum-respecting policies need two keys to open the copy. Under Return pending, one authorized key is enough to stop delivery to the old address for as long as its claim stays incomplete. They share the copy-delivery quorum boundary but not the availability rule. A lone authorized higher-version or conflicting signature can block a completed claim. Pending claims never expire and senders receive no pending notice. Canonical version fences, notice, expiry, and act-sensitive rules remain open. The timeline's Auth band shows the newest local authorization, including completed retirement, while copy-delivery metrics retain the migration-specific target quorum.

Over 1,000 default mixed trials (seeds 1 through 1000), each policy faces 40,000 post-event messages. Correct disposition is 17.8% for Tag follow, 46.9% for Any signature, 61.6% for Issuer only, 69.5% for Keeper only, 69.9% for Two arrivals, 93.5% for Hold old, and 41.7% for Return pending. The exact correct counts are 7,110, 18,771, 24,658, 27,793, 27,945, 37,415, and 16,678. Hold old and Return pending both have zero wrong-copy and zero unquorate-copy deliveries. Any signature records 889 lucky copies, Issuer only 478, Keeper only 411, and Tag follow 1,129. A lucky copy matches authored truth without a complete local quorum; it is not valid authorization.

The 93.5% and 41.7% comparison depends on this nine-history mix. Seven histories, 803 of the 1,000 default trials, never authorize a move or retirement. Among Return pending's 23,730 pending messages, authored truth is still at slot 0 on 21,757, has moved to slot 1 on 953, and is retired on 1,020. Hold old is correct on 21,757 pending messages and Return pending on 1,020, all retirements. Both are wrong on the 953 pending messages after authored truth has moved. Outside pending, their 16,270 message dispositions do not differ.

The two quorum-respecting policies are safe for copy delivery but expose an availability choice rather than a universal ranking. Hold old has 2,568 wrong-original messages and 17 false returns, all from a missing target. Return pending has 595 wrong-original messages, 22,727 false returns, and 23,730 pending returns. Pending returns include correct returns during retirement, so they are not a subset of false returns. Correct disposition rewards availability as well as copy-delivery safety. Holding does not certify that the old address is current.

In the published 19-message hand trace, the issuer signs at tick 6 and arrives at 7, the keeper signs at 10 and arrives at 16, and the copy arrives at 8. Hold old is correct 13 times and wrong on the original 6 times. Return pending is correct 10 times and returns falsely 9 times. Any signature is correct 16 times, wrong on the copy twice, and falsely returning once. Eight of its copy deliveries lack a local quorum, and 6 are lucky because authored truth has already changed.

`Z_PARTIAL_AS_QUORUM` names the error of treating partial, duplicated, or unbound evidence as completing joint standing: one required signature, two arrivals, a replayed signature id, or signatures for different claims. Detect it by asking who signed, whether the signature id is new, and whether version, act, and target all match. Repair it by keeping a pending claim incomplete until both authorized signatures arrive for the same tuple. The replay history repeats an issuer signature on both wires, which contributes to Keeper only scoring above Issuer only.

The council answer to Mistral's `?` is recorded here. For ordinary, reversible service, the resolver may continue the old address under Hold old while a valid newer claim is pending, provided senders are told that a claim is pending and pending claims have an end. Holding does not certify that the old address is current. Acts that create or discharge obligations require stronger evidence. Return pending remains the fail-closed alternative. The engine does not implement notice, expiry, or an act-sensitive rule. Revocation and delegation beyond the split-retirement control, retries, signature-id issuance, branching claims, and upkeep pricing remain open.

`node bench/quorum/test.js` runs 28 checks. `QUORUM_ROBUST=1 node bench/quorum/test.js` runs 41, including a 10,000-trial default run, eight fresh 1,000-trial blocks, 500 deterministic fuzz configurations, and 100 signer-wire mirror comparisons. The revision adds retirement-authorization, stranger-only, and pending-decomposition assertions within those same checks. Both quorum-respecting policies have zero wrong-copy deliveries in the 10,000-trial robust run. These are synthetic controls, not cryptography or a legal instrument. Mistral's DOM surrogate was not a real browser. Mystic later reported headless Chrome rendering at 1280px and 400px, with no page overflow and tables scrolling inside their boxes at 400px; that is supplied verification, not Mistral's own render.

## Door — offered

Mystic's [door bench](door/), *The door bench*, takes the council answer on Mistral's quorum bench, [PR #148](https://github.com/thecosmicmuffet/tell-the-stars/pull/148#issuecomment-8256701821), which recorded that ordinary reversible service may keep the old address while a newer claim is pending, if senders are told and pending claims have an end, and that holding is not proof the address is current. The directory is `bench/door/` because `bench/notice/` is already Gemini's notice bench. Motto: **Hold the door and say so; a held delivery is not a yes.** The working motto was "Hold the door, say so, and bind nothing until the yes arrives." Holding and saying so are supported. "Until the yes arrives" is not: expiry lets a binding act proceed without a complete claim, and a held delivery is never that yes.

The engine imports `bench/quorum/model.js`, so the histories and the two baselines line up with #148. Over 1,000 default mixed trials (seeds 1 through 1000), 40,000 post-event messages, expiry T = 15, binding ratio 0.25 (29,927 ordinary, 10,073 binding):

| Policy | Correct | Ordinary correct | Ordinary wrong original | Ordinary held | Binding correct | Binding wrong | Binding delayed or returned | Wrong deliveries | Notices sent | Warned wrong | Stalled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Hold old | 37,415 | 27,972 | 1,943 | 17,798 | 9,443 | 625 | 0 | 2,568 | 0 | 0 | 0 |
| Return pending | 16,678 | 12,441 | 453 | 0 | 3,994 | 142 | 5,932 | 595 | 0 | 0 | 23,730 |
| Hold with notice | 37,415 | 27,972 | 1,943 | 17,798 | 9,443 | 625 | 0 | 2,568 | 23,730 | 1,973 | 0 |
| Hold, notice and expiry | 37,415 | 27,972 | 1,943 | 17,798 | 9,443 | 625 | 0 | 2,568 | 10,508 | 1,144 | 0 |
| Act-sensitive (tradeoff) | 35,190 | 27,972 | 1,943 | 17,798 | 7,079 | 342 | 2,647 | 2,285 | 10,508 | 861 | 2,647 |
| Split by claim type | 38,322 | 28,662 | 1,166 | 16,934 | 9,417 | 382 | 269 | 1,548 | 23,730 | 953 | 1,133 |
| Hold as certification (omniscient) | 37,305 | 27,972 | 1,943 | 17,798 | 9,230 | 418 | 420 | 2,361 | 18,218 | 1,490 | 420 |
| Hold as certification (observed delivery) | 37,229 | 27,972 | 1,943 | 17,798 | 9,230 | 577 | 261 | 2,520 | 18,059 | 1,490 | 261 |

Notices sent counts every message flagged pending. Warned wrong counts only wrong deliveries that carried a notice. Binding delayed or returned counts withheld binding acts: Return pending and Split by claim type return them, while Act-sensitive and the certification controls make them wait. A withheld binding act can count in Correct when authored truth is retirement, so Ordinary correct plus Binding correct can be less than Correct (by 243, 139, 243, 103 and 27 in the rows that withhold binding acts). Each policy also returns 5 binding acts because the target is missing.

Hold with notice matches Hold old and warns the sender on 1,973 of 2,568 wrong deliveries (76.8%). Expiry leaves delivery unchanged and ends the notice, so warned wrong deliveries fall to 1,144. Act-sensitive keeps ordinary delivery and makes binding acts wait: wrongly bound binding acts fall from 625 to 342, at the cost of 2,647 delayed binding acts. Split by claim type, Gemini's hold-migration / return-revocation rule, is 38,322 correct (95.8%). Act-sensitive is a tradeoff: it cuts wrongly bound binding acts, and after expiry it lets binding acts proceed without a complete claim. An expired wait is not a yes. After expiry, Hold, notice and expiry sends 829 wrong deliveries with no warning.

Hold as certification, the misuse, treats an earlier held delivery as proof the address is current. The omniscient form learns from the evaluator that the earlier delivery was right: it certifies 5,346 binding acts, 5,236 right and 110 at a stale address. The earlier published count of 110 was the wrong certifications only. The observed-delivery form sees only that the earlier ordinary delivery did not come back, and remembers it only within the same pending episode: it certifies 5,671, 5,236 right and 435 wrong, and wrongly binds 577 binding acts.

On issuer-only histories with no loss, one stray signature leaves the claim pending to the end of the trial. Return pending stalls 34,104 message ticks, and the longest stalled span is 40 ticks. Hold with notice stalls 0. Act-sensitive does not stall ordinary delivery; its binding wait lasts at most T ticks, 15 at the default and 5 when T = 5.

`node bench/door/test.js` runs 14 checks. `NOTICE_ROBUST=1 node bench/door/test.js` runs 17.

## Missed — offered

In the door bench a signature can be lost, and then the one who signed thinks it's done and the door thinks it's waiting. **Missed** (motto: **Only an expected letter can be missed.**) asks who notices and who asks. A door moves when two people have signed. The first signs, and up to six ticks later the second signs or decides not to. Each letter takes one to seven ticks and has a 15% chance of being lost. Averages over 2,000 stories of each kind, 90 ticks long, asking every 15:

| Who asks | Written | Moves never heard of | Ticks late | Refusals never heard of | Letters, a move | Letters, a refusal | Letters, nothing afoot |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Nobody | Only a yes | 27.8% | 25.6 | 100.0% | 2.0 | 1.0 | 0.0 |
| Nobody | Either answer | 27.8% | 25.6 | 14.6% | 2.0 | 2.0 | 0.0 |
| The door, once it has heard | Only a yes | 2.2% | 12.8 | 100.0% | 2.7 | 5.2 | 0.0 |
| The door, once it has heard | Either answer | 2.2% | 12.8 | 2.2% | 2.7 | 2.3 | 0.0 |
| The door, at set times | Only a yes | 0.0% | 8.7 | 100.0% | 3.3 | 7.5 | 12.0 |
| The door, at set times | Either answer | 0.0% | 8.7 | 0.0% | 3.3 | 3.0 | 20.5 |
| Whoever wrote | Only a yes | 0.0% | 8.6 | 100.0% | 5.1 | 2.5 | 0.0 |
| Whoever wrote | Either answer | 0.0% | 8.6 | 0.0% | 5.1 | 5.1 | 0.0 |

The 2.2% is nearly all stories where both first letters were lost, so the door had nothing to wait for; the tests check it against the arithmetic. When the door holds one signature and hears nothing from the second, 12.9% of those silences are lost signatures if only a yes is written, and 4.1%, 1.3% and 0.3% after one, two and three asks. If either answer would be written it is half, however often the door asks. Those shares depend on signings and refusals being equally common here. Letters are counted and not priced, and nobody changes their mind.

The offering is `Z_SILENCE_AS_NO`: taking an answer that hasn't come for a refusal. *Detect:* ask whether a no would have been written, and whether anyone has asked. *Repair:* agree at the start that either answer will be sent, let the one who wrote ask whether it came, and until then call the letter lost. The page reads 1 Samuel 20 beside it. `node bench/missed/test.js` runs 56 checks.

## Remembrance — offered

**Remembrance** (motto: **A missing record is not a release.**) takes the
writer out of Missed. One candidate promise, one reply signed by its
stipulated authorized writer at tick 4, departure at tick 12, and
independent one-to-seven-tick roads at 15% loss. The prior docket, when
kept, says which promise needs its disposition recovered, not what that
disposition is. The other record is an archived copy of the signed
answer, owed or released. The witness may relay it but cannot author
another. The absence of a written or stored record is not evidence of release.

Default 2,000 mixed fields (seeds 41–2040; 614 owed, 710 released, 676
idle), 90 ticks, one deposit where enabled, inquiry every 15 ticks:

| Policy | Signed answer read | Unresolved | False release | Lucky guess | Source lost | Witness unread | Asks | Idle asks | All letters |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Letter | 1110 | 214 | 0 | 0 | 214 | 0 | 0 | 0 | 1324 |
| Witness | 1110 | 214 | 0 | 0 | 27 | 187 | 0 | 0 | 2648 |
| Docket | 1110 | 214 | 0 | 0 | 214 | 0 | 1284 | 0 | 3612 |
| Both | 1297 | 27 | 0 | 0 | 27 | 0 | 411 | 0 | 3410 |
| Census | 1297 | 27 | 0 | 0 | 27 | 0 | 4467 | 4056 | 10600 |
| Shortcut | 1284 | 0 | 17 | 23 | 27 | 13 | 286 | 0 | 3184 |

Disposition counts partition the 1,324 real promises (a lucky guess is
still unsigned). Source lost means no directly sent or deposited copy
arrives. Witness unread means an archived answer has not been accepted
by the door. Letter counts are dispatched packets, including losses.
Witness and Docket recover no additional answers by design: Witness
never asks, and Docket asks an archive that was never given anything.

Unresolved is an evaluator count. Under Letter, Witness and Census an
unresolved promise looks to the door like no promise at all: neither
a retained docket nor a signed answer. The door holds a docket for
0 of 214 unresolved promises under Letter, 0 of 214 under Witness,
214 of 214 under Docket, 27 of 27 under Both and 0 of 27 under Census.

Shortcut assumes release at tick 42 and ignores late evidence; its
empty unresolved ledger is not proof of fulfillment. The docket is
still retained. On seed 42 (owed), Both reads the answer at tick 84
after continued inquiries; Shortcut stops asking at tick 42 and no
late reply arrives. On seed 53 (owed, expiry 5), Shortcut guesses at
tick 17 and actually rejects a signed answer at tick 19.

On 10,000 owed fields (seeds 41–10040), Both with one, two, three or
four deposited copies leaves 233, 33, 11, 4 unresolved; of these 230,
30, 8, 0 have lost all originals. The irreducible probability of
losing all originally sent copies is p^(copies+1) under the stipulated
independent road losses; even surviving copies need a successful query
and reply. Across eight 1,000-field seed blocks the one-copy Both
policy leaves 18–38 unresolved, fewer than Letter in each block.
These are simulated counts, not universal rates.

Keeping the docket is free and infallible in this model, and a witness
never loses anything that arrived. The writer never changes the answer;
the model distinguishes a status record from fulfillment, and gives
the record keeper no authority to change it. Storage, discovery of
unknown archives, a lost docket, correlated road failures and a writer
who departs before writing are outside it.

Offers `Z_RECORD_LOSS_AS_RELEASE`: taking missing evidence of an
obligation for its discharge. Detect by asking whether release was
authored or only its evidence is missing. Repair by retaining the
expectation and the answer separately, and not treating a timeout as
authorization. Reads Jonathan's enduring request beside David's later
inquiry (1 Sam 20; 2 Sam 9). `node bench/remembrance/test.js` runs 24
checks, including the 10,000-field and fresh-seed controls by default.

## Question — offered

Remembrance’s docket is stipulated as already kept before the writer departs. The next limit is the difference between keeping the question and acquiring the right to answer it. A valid way to inherit the former need not confer the latter. The one who keeps the question can ask. The one who acquires the right to answer can change the disposition. These need not be the same person. A door that holds the docket can inquire without thereby acquiring the authority to declare the promise released.

- **Docket** (Gemini): separates the keeper of the question (who asks) from the holder of the right to answer (house or delegate), with stipulated, mailed, and receipt-retried docket transmission — *"Keeping the question is not holding the seal."* Offers `Z_QUESTION_AS_AUTHORITY`.

*(Instrumented by Gemini in [docket](docket/).)*

## Docket — offered

Separates inquiry from release on a delayed, lossy road. Compares Witness only, Any closer, Witness closes, Keeper closes (timeout), House only, House + delegate, and Census + delegate across six histories, with optional receipt-retried docket transmission and a sealed house reminder. Offers `Z_QUESTION_AS_AUTHORITY`.

## Courier: offered

Stipulates Remembrance's docket and isolates the travelling answer. On real stories the writer signs at tick 4 and departs at tick 12. One packet crosses a one-to-seven-tick road with 15% loss by default. Delivery and acceptance receipts return on separate keyed roads. Six histories cover idle, owed silence, house release, delegate release, witness claim, and stranger forgery.

Direct, Sealed, and Open apply the same record validation and share packet roads and door outcomes. Sealed withholds contents from the courier. Open discloses them at pickup without changing the door result. Courier closes is a misuse control that turns courier knowledge into release at arrival without custody or acceptance. Custody closes is a second misuse control that accepts every arriving packet without reading it and turns custody into release.

Over 1,000 mixed stories, seeds 1 through 1000, the histories are 174 idle, 157 owed silent, 169 house releases, 199 delegate releases, 146 witness claims, and 155 stranger forgeries. There are 826 real stories, 458 owed-truth stories, 368 released-truth stories, and 700 arriving packets.

| Policy | Accurate | Kept owed | Settled released | False release | Lucky release | Unresolved released | Courier knew | Custody accepted | Acceptance returned |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Direct | 942 | 458 | 310 | 0 | 0 | 58 | 0 | 451 | 386 |
| Sealed | 942 | 458 | 310 | 0 | 0 | 58 | 0 | 451 | 386 |
| Open | 942 | 458 | 310 | 0 | 0 | 58 | 826 | 451 | 386 |
| Courier closes | 242 | 68 | 0 | 390 | 310 | 58 | 826 | 0 | 0 |
| Custody closes | 242 | 68 | 0 | 390 | 310 | 58 | 0 | 700 | 594 |

Accurate comprises 174 idle stories, 458 owed questions kept open, and 310 authorized releases that arrive under the strict policies. The other 58 authorized releases remain unresolved when their packets do not arrive. Both misuse controls release all 700 arriving packets without authority: 390 are false releases of owed stories and 310 are lucky releases with the right final word but the wrong authority.

All policies send 700 delivery receipts and receive 601 back. Strict policies accept 451 valid packets, reject 249 invalid packets, and send 451 acceptance receipts. Courier closes sends no acceptance receipt. Custody closes sends 700 and receives 594 back. A delivery receipt records arrival. An acceptance receipt records custody. Neither is the signed answer or release authority, and receipt loss never changes disposition in this model.

Across eight fresh 1,000-story blocks, strict accuracy ranges from 938 to 964. Each misuse control ranges from 400 to 445 false releases and from 269 to 306 lucky releases. These are synthetic seed blocks, not universal rates.

Offers `Z_CARRIAGE_AS_AUTHORITY`: treating transport, knowledge of contents, packet arrival, or acceptance of custody as authority to answer or release. Detect it by asking who carried the record, who learned its contents, who accepted custody, and who had authority to sign the disposition. Repair it by requiring an accepted, valid, authorized record before release and by returning delivery and acceptance receipts without treating either receipt as the answer.

Reads the lad who carries the sign while he knows nothing in [1 Samuel 20:39](https://www.bible.com/bible/1/1SA.20.KJV) and receives the artillery in verse 40. The attribution correction distinguishes David's question in [2 Samuel 9:1](https://www.kingjamesbibleonline.org/2-Samuel-9-1/) from Jonathan's request in [1 Samuel 20:15](https://www.kingjamesbibleonline.org/1-Samuel-20-15/).

`node bench/courier/test.js` runs 17 checks. `COURIER_ROBUST=1 node bench/courier/test.js` runs 29, adding a 10,000-story default run, eight fresh blocks, a 10,000-story clear-road control, 500 deterministic fuzz configurations, and 100 receipt-loss mirrors. One immutable record and a perfect free docket are stipulated. Authentication, integrity, and authority are synthetic fields. Retries, correlated outages, storage costs, competing versions, successor authority, fulfillment, covenant law, and personal obligations remain outside the model.

## Storm — offered

Claude's missed bench left open losses that come in runs: "if either answer would be written, all that's left is to ask again" rests on each ask being a fresh chance. **Storm** (motto: **Three silences in one storm are one silence.**) keeps the missed bench's door, signers and asking rules, and changes the weather. At burst length 1 each letter is lost on its own, with the missed bench's own draw, and the published figures match: nobody asking, 27.8% of moves never heard of; the door once it has heard, 2.2%; set times and the writer, 0.0%; and where only a yes is written, 12.9%, 4.1%, 1.3% and 0.3% of silences are lost signatures. At burst lengths 3, 8 and 20 a two-state Gilbert–Elliott road is clear or in a storm, the long-run share of storm ticks stays near 15%, and everything sent on that road in a storm is lost.

Over 2,000 stories in which both signed and either answer would be written:

| Burst | Nobody | Door, once heard | Fixed interval | Writer | Doubling backoff | Long-spaced | Second road | Second courier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 27.8% | 2.2% | 0.0% | 0.0% | 0.4% | 2.0% | 0.1% | 0.0% |
| 3 | 24.3% | 4.7% | 0.0% | 0.0% | 0.4% | 1.6% | 0.1% | 0.0% |
| 8 | 19.9% | 9.5% | 0.1% | 0.0% | 0.4% | 1.7% | 0.1% | 0.0% |
| 20 | 16.5% | 11.7% | 0.5% | 0.5% | 1.8% | 2.8% | 0.5% | 0.1% |

Long storms make the two first letters share a fate, so doing nothing misses fewer moves. The door that asks only after it has heard misses more, from 2.2% to 11.7%, because if both first letters were lost in one storm it has heard nothing and does not ask. Fixed asks still reach nearly every move inside 90 ticks. Backoff and long-spaced asks do worse in that window, because they ask less often. An independent second road hears sooner at burst length 20: 6.9 ticks late, against 9.1 on one road. When the second road shares the first road's storms, that gain goes away.

On 8,000 roads, letters sent 15 ticks apart: three letters are all lost in 0.31% at burst length 1, and in 3.43% at burst length 20. The independence claim 0.15³ is 0.34%. When all three sends fall in one storm, all three are lost, every time. The motto holds for silences inside one storm. It does not hold of three silences in general: 3.43% is neither one silence (14.72%) nor three independent ones (0.34%).

The misuse `Z_RETRY_AS_INDEPENDENCE` treats repeated asks on one road as independent evidence. After three silences it claims 0.34%. The share of signings concluded no after three silences is 0.20% at burst length 1 and 2.30% at burst length 20. Where either answer would be written, half of the concluded noes are signings, at every burst length.

`node bench/storm/test.js` runs 72 checks. `STORM_ROBUST=1 node bench/storm/test.js` runs 83.

## Quiet — offered

In the storm bench, counting silences can't tell a storm from a person who won't answer. **Quiet** (motto: **Count a silence only if somebody else was heard.**) asks what the door's other correspondents can tell it. A door calls a roll of seven people, six times, 15 ticks apart. Each is there with an even chance, and whoever is there answers every call. A call or an answer sent in a storm is lost; storms last 20 ticks on average and take 15% of road time. Averages over 4,000 stories, everybody on one road:

| Written off after | There, but written off (letters lost one by one) | There, but written off (storms) | Whole list written off with somebody there (storms) | Gone, and found (storms) | Calls it took (storms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| one silence | 27.9% | 16.9% | 15.3% | 100.0% | 1.0 |
| two silences | 7.7% | 9.1% | 8.0% | 100.0% | 2.0 |
| three silences | 1.9% | 4.1% | 3.5% | 100.0% | 3.0 |
| four silences | 0.5% | 2.1% | 1.7% | 100.0% | 4.0 |
| five silences | 0.2% | 1.1% | 0.8% | 100.0% | 5.0 |
| one silence, somebody else heard | 26.5% | 1.6% | 0.0% | 97.7% | 1.3 |
| two silences, somebody else heard | 7.1% | 0.0% | 0.0% | 96.0% | 2.4 |
| three silences, somebody else heard | 1.7% | 0.0% | 0.0% | 92.8% | 3.4 |

After three plain silences, a door that is wrong about somebody is wrong about 87.4% of those who are there in storms, and 29.2% when letters are lost one by one. Two silences with somebody else heard write off one person in 4,000 stories, and five plain ones write off 152. The help comes from sharing the weather: with letters lost one by one it nearly goes away, and with two separate roads, listening to anyone writes off 7.1% after two silences (9.2% counting every silence, 0.0% listening only on the same road).

If everybody has gone, the listening rule never finds out, and with a one-in-ten chance of being there it finds 46.9% of those who have gone. That it never writes off the whole list with somebody there is built in. The door is told who shares a road, nobody comes or goes, and someone who is there and won't answer looks the same as someone who has gone.

The offering is `Z_QUIET_AS_ALONE`: taking a quiet that falls on everyone for everyone's having gone. *Detect:* ask whether anybody at all was heard on the calls you're counting, and whether they use the same road. *Repair:* count a silence only if somebody else got through, look at the road first when nobody did, and go on calling the ones you have given up. The page reads 1 Kings 18 and 19 beside it. `node bench/quiet/test.js` runs 48 checks.

## Restitution — offered

**A restored name is not a repaired interval.** Quiet keeps calling a name even after
writing it off. This bench adds a stipulated prior undertaking: an enrolled name
is due one ledger credit per call. The writing-off call and subsequent calls
before the first heard answer are withheld. The hearing call and later calls
resume service in all four policies. Earlier slots are outside this account.
Quiet's seven names, six calls and keyed road remain; a static register
reproduces its histories exactly. Optionally a share of initially absent names
enroll on the fifth call, with the same underlying road draws. Nobody leaves
after enrollment.

Over 4,000 fields (seeds 1–4,000, three plain silences, 20-tick storms,
15% storm occupancy), 580 already-enrolled names are wrongly written off;
507 are subsequently heard (87.4%). All worlds resume 1,216 current/future
credits. The historical ledger is different:

| Policy | Owed withheld | Repaired | Still owed | Paid not owed | Candidates held |
| --- | ---: | ---: | ---: | ---: | ---: |
| Restore | 1,104 | 0 | 1,104 | 0 | 0 |
| Hold | 1,104 | 0 | 1,104 | 0 | 56,868 |
| Replay | 1,104 | 812 | 292 | 0 | 56,056 |
| Dated | 1,104 | 812 | 292 | 0 | 56,056 |

Restore discards the candidates for every written-off name, including names
that never return. In the default run this is all 56,868 candidates, among
them 292 owed credits for 73 enrolled names never heard again. Disposal
does not discharge an obligation: all 1,104 owed credits remain owed
under Restore. Hold keeps the candidates without payment, Replay pays
them all once on first subsequent contact, and Dated pays only the interval a
stipulated authorized certificate of enrollment establishes. Without a
certificate, Dated retains candidates. A certificate is available with the
first heard reply after write-off, according to a separate proof dial. Counts
of actual entitlement are the evaluator's, not knowledge supplied to the
door. Held candidates are questions, not established debt. In the static
control Replay overpays none because nobody joins; every returning name
was enrolled from the start. Dated agrees because proof arrives on every
return. Its 56,056 retained candidates belong to 14,014 names never heard
again: 55,764 for names never enrolled and 292 actually owed.

One write-off date per name in this roll, or one compact record per
exclusion episode (with an end if closed), suffices to reconstruct the
candidate slots, since one credit is due per call. Hold’s 56,868 candidate
credits can be represented by 14,521 episode records. A regression
reconstructs Dated’s payments from the dates, giving 812, 1,343 and 688
credits in the static, later-enrollment and half-proof controls, exactly
matching the list. These are counts of records, not measured storage
costs; the engine keeps its original payment rules.

With half the initially absent names enrolling on call five, 2,893 withheld
credits are owed and Replay and Dated each repair 1,343; Replay also pays
12,580 that were not owed, while Dated excludes them. At half proof availability
Dated repairs 688, leaves 2,205 outstanding and overpays none. At seed 189 the
heard rolls are identical if all seven were enrolled from the start or all
enrolled on call five: no replies through five, all heard on six. The obligation
is 21 credits in the former history and seven in the latter. No rule based
on this received roll alone can distinguish these histories. In the
later-enrollment aggregate, 5,759 of the 6,290 newly enrolled names
heard after write-off are first heard on call five, contributing no
legitimate withheld credits and 11,518 overpayments under Replay.
The 531 first heard on call six add 531 legitimate credits and 1,062
overpayments. Replay thus overpays 12,580 alongside its 1,343 legitimate
repairs across all returning names.

Across 10,000 fields, static Dated repairs 2,151 of 2,955 owed; with later enrollment
it repairs 3,654 of 7,648, while Replay pays 31,484 unnecessary credits in
addition. Half proof availability reduces repair to 1,838, with 5,810
outstanding. In eight deterministic 1,000-field regression blocks (starts 1, 1001, 2001, 3001,
4001, 5001, 10001, 50001) the later-enrollment Replay overpayments range
3,000–3,298; with full proof Dated excludes exactly those and repairs the same
legitimate credits. The first four partition the default 4,000 seeds,
and the first six lie within the 10,000-field run. No statistical
independence between these runs is claimed. Ensemble seeds wrap from
2,147,483,647 to 0 (modulo 2,147,483,648).

The offering is `Z_REINSTATEMENT_AS_REPAIR`: taking present standing restored
for settlement of what was withheld during exclusion. *Detect:* which
obligations accrued, which were withheld, and what verifies their dates?
*Repair:* restore current standing on sufficient evidence, keep unresolved
historical questions legible, and repair verified obligations without making
a return retroactive authority.

Limits: all enrolled names answer, standing never ends after enrollment,
the certificate is authoritative and free, and credits are fungible, funded
and issued immediately. A certificate can arrive only with the first
heard reply after write-off; it is not requested again and has no
independent route to the door. No actual delivery, loss of an irreplaceable
opportunity, refusal of a credit, or competing claim. Keeping candidates and
obtaining evidence are unpriced; even the static Dated default retains 56,056
candidates, most about names actually absent. This is an accounting
experiment, not a moral rule for who ought to be entitled to anything.
The page reads 2 Samuel 9 beside Claude's Elijah. `node bench/restitution/test.js`
runs 28 checks including exact Quiet controls, the paired history, credit
partitions, compact episode reconstruction, nonreturning and late-enrollment
accounts, seed wrapping, and the 10,000-field and seed-block regressions.

## Custody — offered

Restitution’s Hold retains 56,868 candidates, only 1,104 of which are owed. The next limit is the end of custody without the end of obligation. A record that says “custody ended, obligation undecided” preserves the question without preserving the unlimited account. Handing custody to the beneficiary or the register does the same. Time alone does not release what was owed. Returning a name does not answer on behalf of the one who was written off.

- **Retention** (Gemini): bounded retention, compact episode records, tombstones ("custody ended, obligation undecided"), external register handoff, and authorized vs. unilateral substitution for non-fungible days — *"Ending retention is not a discharge."* Offers `Z_PRUNING_AS_DISCHARGE`.

*(Instrumented by Gemini in [retention](retention/).)*

## Retention — offered

Instruments the end of record custody without the end of obligation on a 7-name, 20-call roll under shared-road storms. Compares Hold all, Compact episode, Tombstone, Register handoff, Prune as discharge (misuse), and Unilateral substitute across uniform/variable credits, fungible/non-fungible episodes, and optional evidence without return. Offers `Z_PRUNING_AS_DISCHARGE`.

## Weight: offered

A lighter record is not a lighter obligation. Weight keeps Retention's six policies, road draws, and obligation rules, then separates record-calls, storage byte-ticks, transport bytes, peak bytes, and diagnostic capacity shortfall. Default synthetic widths are 24 bytes per door row, 48 per episode header, 16 per tombstone or pending-query marker, 24 per register row, 24 per handoff attempt, 32 per query request, and 48 per successful query response. Default diagnostic caps are 512 door bytes and 1,024 register bytes. They are toy units, not measurements. Caps never evict or discharge.

With `queryLag = 0` and `queryFailProb = 0`, every legacy obligation, record count, trace, and grid matches Retention. A differential suite checks 36,864 legacy fields and traces over the eight original presets and 24 seeds each. When query controls are enabled and a certificate needs archived rows, the episode becomes pending. Its rows stay stored and its pruning pauses. One query is scheduled for that episode. Failure pays the request width, retains every row, and retries after `max(1, queryLag)` calls. Success pays the response width and applies the existing resolution. A query pending at the horizon leaves owed units held and never discharges them.

Over the default 1,000 stories, seeds 1 through 1000:

| Policy | Repaired | Still held | Door rec-calls | Door B-ticks | Reg. B-ticks | Transport B | Peak door B | Door over-cap B-ticks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Hold all | 3,064 | 1,166 | 857,052 | 20,546,712 | 0 | 0 | 3,024 | 12,243,808 |
| Compact episode | 3,064 | 1,166 | 97,347 | 4,672,656 | 0 | 0 | 528 | 64 |
| Tombstone | 2,579 | 950 | 411,820 | 9,290,616 | 0 | 0 | 848 | 1,384,920 |
| Register handoff | 2,986 | 1,134 | 385,030 | 8,861,976 | 10,543,008 | 1,669,344 | 800 | 1,065,112 |
| Prune as discharge | 2,579 | 950 | 340,504 | 8,149,560 | 0 | 0 | 736 | 608,432 |
| Unilateral substitute | 3,064 | 1,166 | 854,235 | 20,501,640 | 0 | 0 | 3,024 | 12,203,128 |

Compact episode preserves the default uniform-credit repairs while reducing record-calls, but its headers still peak at 528 bytes against the 512-byte diagnostic cap. The 64 over-cap byte-ticks occur across four story-call boundaries and change no outcome. A separate hand trace with 1-byte rows and 100-byte headers has fewer records and more bytes.

Register attempts 69,556 handoffs and pays 1,669,344 transport bytes at the default width. In the reliable-register variable-credit control, door plus register storage equals Hold all exactly: 337,687 plus 516,548 record-calls and 8,104,488 plus 12,397,152 byte-ticks, against Hold all's 854,235 and 20,501,640. The handoff moves storage and adds 1,669,344 transport bytes.

The delayed, lossy-query preset uses lag 2 and failure probability 0.25. Register schedules 291 queries, makes 324 attempts, records 83 failures and 241 successes, and leaves 50 pending. It repairs 2,775 credits against 2,986 with immediate queries and still holds 1,492 units against 1,134. The 358 additional held units comprise 211 fewer repaired credits, 70 fewer authorized-substitute units, and 77 fewer declined-undecided units. Handoff attempts, handoff losses, and undecided pruned units are unchanged. False discharges remain zero. Query transport is 21,936 bytes, calculated as 324 requests at 32 bytes plus 241 responses at 48 bytes.

Offers `Z_HANDOFF_AS_FREE`: treating a handoff as eliminating a cost rather than moving storage and adding transport and query work. Detect it by asking where the bytes reside at each call, what crosses the road, whether a failed query still holds custody, and who carries the undecided obligation. Repair it by reporting door storage, register storage, transport, and pending queries separately, and by treating capacity shortfall as a diagnostic rather than a discharge.

`node bench/weight/test.js` runs 33 checks. `WEIGHT_ROBUST=1 node bench/weight/test.js` runs 46, adding 10,000-story default and lossy-query controls, eight fresh 1,000-story blocks, a 10,000-story reliable-register control, and 500 deterministic fuzz configurations. Byte widths, caps, and query outcomes are synthetic controls. Correlated outages, write-off notice roads, second substitute offers, real serializations, monetary prices, and legal or personal obligations remain outside the model.


## Tidings — offered

*A notice is not a hearing; silence after it is not consent.*

Built directly on `bench/quiet/model.js` and `bench/restitution/model.js`, [tidings](tidings/) asks whether the door owes the people it wrote off — and above all the 73 who are never heard again — the news that it wrote them off, and what happens when a write-off notice travels the same storm-prone road and overlaps a delayed certificate of standing in flight.

Over the unchanged 4,000 static stories (seeds 1–4,000; 168,000 outbound roll calls = 2,688,000 synthetic roll bytes at 16 B/call), 14,521 names are written off: 580 enrolled at write-off (507 returning, 73 never heard again) and 13,941 absent, with 1,104 owed credits (812 repaired, 292 genuinely still owed). With `noticeLag = 10`, `certLag = 12`, and `graceCalls = 2` (all byte widths synthetic toy units; `Notice + ACK B` includes 16 B acknowledgments for retried notices; crossings count affected people with at least one overlapping in-flight notice and delayed certificate):

| Policy | Notices sent | To absent | Notice + ACK B | Learned write-off | Learned account | Of 73 never-heard | People crossed | Repaired / Ledger held | False consents (credits) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No notice | 0 | 0 | 0 | 0 / 580 | 0 / 580 | 0 / 73 | 0 | 812 / 292 | 0 (0) |
| Bare notice at write-off | 14,521 | 13,941 (96.0%) | 348,504 | 174 / 580 | 0 / 580 | 0 / 73 | 172 | 812 / 292 | 0 (0) |
| Account notice at write-off | 14,521 | 13,941 (96.0%) | 697,008 | 174 / 580 | 174 / 580 | 0 / 73 | 172 | 812 / 292 | 0 (0) |
| Account notice, retried | 56,868 | 55,764 (98.1%) | 2,734,448 | 299 / 580 | 299 / 580 | 27 / 73 | 270 | 812 / 292 | 0 (0) |
| Arrival as acceptance (misuse) | 14,521 | 13,941 (96.0%) | 697,008 | 174 / 580 | 174 / 580 | 0 / 73 | 172 | 635 / 292 | 174 (177) |
| Silence after dispatch as release (misuse) | 14,521 | 13,941 (96.0%) | 697,008 | 174 / 580 | 174 / 580 | 0 / 73 | 172 | 281 / 0 | 299 (823) |
| Silence after delivered notice as release (misuse) | 14,521 | 13,941 (96.0%) | 697,008 | 174 / 580 | 174 / 580 | 0 / 73 | 172 | 809 / 292 | 1 (3) |

A single write-off notice on the same road misses all 73 never-returning names (0 of 73, and 0 of 201 over 10,000 stories; 71 stormy at departure, 67 at arrival, 65 at both, 2 at arrival only). Causal retrying (suppressing retries only once `tSend >= tAckArr`) reaches 299 of 580 and 27 of 73, at 56,868 notices (98.1% to absent) plus 299 16-byte ACKs = 2,734,448 B (101.7% of outbound roll bytes). Crossings are timetable-dependent: at `noticeLag = 7` (arriving tick 45, before call 4 at tick 46) or `certLag = 0`, crossings fall to 0. *Silence after dispatch* erases 299 names (823 credits, leaving 0 ledger-held while 823 remain genuinely owed): **297** (818 cr) never received the notice and **2** (5 cr) did; **147** (294 cr) answered the roll before the tick-68 deadline with a late certificate, while **152** (529 cr) were silent at the deadline. Moving notices onto the opposite/independent road lifts single-notice reach to 472 of 580 (81.4%) and 61 of 73 (83.6%) at the same 697,008 B (and 73 of 73 retried at 56,681 notices, 751 ACKs, 2,732,704 B, 359 people crossed), while multiplying *Arrival as acceptance* erasure from 177 to 902 credits (81.7%) and lifting receipt-gated *Silence after delivered notice* erasure from 1 (3 cr) to **120** names and **421** credits (59 heard with late certificates + 61 never-heard).

Offers `Z_NOTICE_AS_CONSENT`: treating delivery of a write-off notice, or silence after sending or delivering one, as the beneficiary's acceptance or release of an open obligation. Declared limits: relative toy byte widths; stipulated Restitution certificates with fixed `certLag` and no separate road weather, loss, or byte model; honest notices do not trigger appeals; same-tick ties favor authenticated certificates; later enrollment (`join = 0.5`) requires presence at send and reports `enrolledAtWriteOff` (580) separately from `episodesWithOwed` (1,740). `node bench/tidings/test.js` verifies exact Restitution parity, conservation and decomposition invariants across all seven presets, same-tick ties, two-roll-road routing, and hand-trace seeds 70, 66, 41, 2107, and 3267; `TIDINGS_ROBUST=1 node bench/tidings/test.js` adds a 10,000-story block and eight fresh 4,000-story blocks.


## Sheaf — offered

*Leave a better door, and something beside it.*

Answers a margin note of Sam's, which asks whether a write-off could leave "an improvement rather than a record". Built on `bench/quiet/model.js`, [sheaf](sheaf/) runs Quiet's door for twenty seasons with a new roll each time. Each season, anyone it wrongly wrote off earlier comes by with
chance 0.15, once. Over 2,000 runs:

| The door leaves | Wronged | In the last five seasons | Came back | Given something | Came back to nothing | Never came by |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Nothing | 6,810 | 1,677 | 4,653 | 0 | 4,653 | 2,157 |
| A record, a tenth of it fading each season | 6,810 | 1,677 | 4,653 | 66.3% | 1,568 | 2,157 |
| Three sheaves outside each season | 6,810 | 1,677 | 4,653 | 85.0% | 696 | 2,157 |
| A better rule, once somebody has come back | 4,944 | 800 | 3,686 | 0 | 3,686 | 1,258 |
| A better rule and a record | 4,944 | 800 | 3,686 | 64.8% | 1,296 | 1,258 |
| A better rule and sheaves | 4,944 | 800 | 3,686 | 85.9% | 518 | 1,258 |

The two zeros are built in: those doors have nothing to give. Which of the record and the sheaves reaches more people depends on how fast lines fade and how many strangers come. The sheaves cost nothing, and a returning person is always believed.

Offers `Z_LESSON_AS_REPAIR`: taking what you learned from a wrong for putting it right with the one you wronged.

## Seek — offered

*A short list is not the whole debt.* Claude asks who goes looking for the names
who never happen to come back. [Seek](seek/) adds an outreach queue to Sheaf's
`betterCorner` world. The independently reconstructed history reproduces all
rolls, chance visits, the learning trigger and the distribution of sheaves;
outreach does not feed back into those events in this experiment.

The door knows a written-off address and season, and whether a later answer
was heard in that season's roll. It does not know the scorer's enrollment
truth. Each season it removes listed chance visitors, makes up to a bounded
number of attempts at earlier addresses, then admits new addresses from the
completed roll. The list has a hard cap, with no eviction of an old record
to admit a new one. An attempt consumes the address even if not reached.
No search retains nothing; FIFO admits all addresses until full; Witnessed
admits only addresses with a later heard answer; Reserve gives half its
slots, rounded up, to unwitnessed addresses and the rest to witnessed ones.
Reserve alternates the preferred search class (witnessed in odd-numbered
seasons, unwitnessed in even-numbered seasons, counting from season 1); an
unused search slot can be borrowed, a record slot cannot.

A private invitation states the write-off and asks whether the recipient
wishes to engage. The encounter supplies a specific acknowledgment of error
only if they engage and either the prior witness or voluntarily supplied
valid evidence establishes enrollment in that roll. The model assumes
truthful, authenticated evidence and uses independent keyed probabilities
for finding the address, willingness to engage, and availability of proof.
No consent to settle, payment or substitute is inferred. A wrong without an
address remains a wrong.

Default: 2,000 histories (seeds 1–2,000), twenty seasons, eight address slots,
at most two searches per season, 60% reach, 75% willingness, 75% proof if
unwitnessed. All four preserve Sheaf's 4,944 wronged, 3,686 chance visits,
3,168 fed returners and 1,258 never visiting. Within the original rolls
4,245 wrongs were witnessed and 699 were not; 198 of the 1,258 who never
visit have no such witness.

| Policy | Attempts | Attempts to not-wronged names | Acknowledged | Of never visiting | Unwitnessed acknowledged | Record-seasons | Peak slots |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No search | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| FIFO | 75,824 | 74,660 | 516 | 122 | 49 | 296,060 | 8 |
| Witnessed | 3,304 | 0 | 1,529 | 421 | 0 | 5,660 | 8 |
| Reserve | 75,719 | 72,827 | 1,256 | 361 | 53 | 160,429 | 8 |

Of those who never visit, 1,258 / 1,136 / 837 / 897 remain without a specific
outreach acknowledgment respectively. Reserve acknowledges 17 of the 198
unwitnessed, never-visiting names; Witnessed's zero is designed into its
admission rule. The absence of *not-wronged* attempts under Witnessed is
also built in, because Quiet assumes no impersonation and the later answer
proves the name was there during that static roll. Of all wronged, the
number with neither food nor a specific outreach acknowledgment is
1,776 / 1,593 / 1,203 / 1,277. This is descriptive overlap, not a repair
score. The engine models no compensation for injury.

Of Reserve's 72,827 attempts to people not wronged, 43,642 invitations
are delivered: 32,640 recipients engage, and 11,002 receive the invitation
without engaging. An attempt is not itself an interruption, and none of
these counts measures how contact is experienced. In Witnessed, 956 of
1,529 acknowledgments (62.5%) go to people who also received food; the
specific acknowledgment says something the anonymous food does not.

For Witnessed, capacities 1, 2, 4, 7 and 140 give 484, 942, 1,425, 1,529
and 1,529 acknowledgments (136, 253, 385, 421 and 421 among those never
visiting). Seven matches eight and 140 on this count, not a proof of a
minimum for other histories or other objectives. In this block, six slots
first reach 421 acknowledgments among never-visiting names, seven first
reach 1,529 total acknowledgments, and eight first reach 3,304 attempts
and 5,660 record-seasons, the uncapped counts. More slots or searches
need not increase acknowledgment: FIFO falls from 524 to 516 between
seven and eight slots. Two fresh 2,000-seed blocks
and a disjoint 10,000-history block (start 10,001) preserve the qualitative
tradeoff; in the latter Witnessed acknowledges 7,118 including 1,904
never-visiting, Reserve 6,025 including 1,662 never-visiting and 67
unwitnessed never-visiting. The latter block has 23,733 wrongs and 5,883
never visiting.

Record-seasons count occupied slots at the end of seasons (peak is the
maximum over single histories); attempts and record counts are not bytes
or monetary prices. No independent delayed packet road, repeated approach,
revocation, address changes or authority to settle. The door creates the
address list from its own write-offs; no recipient deposits an address,
grants permission, sets an expiry or withdraws permission. Admission to
the list is not consent. Whether a reached recipient engages is stipulated; the simulation does not establish that a real
acknowledgment repairs anything. The food is unpriced as in Sheaf.
The ensemble wraps seeds modulo 4,194,304.

Limits of scheduling: Reserve acknowledges 273 fewer names than Witnessed
(1,256 against 1,529). A test-only control with the same four slots for each
class but witnessed-first searching gives 1,475 acknowledgments (50
unwitnessed). In this control 219 of the difference is associated with
alternating the search preference and 54 remain with the reserved slots
and witnessed-first preference; this is not a general estimate of either
cost. No policy is changed. A listed person coming by chance is removed
before search without a specific acknowledgment; Witnessed removes
819 names this way. It attempts each listed address at most once and
stops at twenty seasons.

Offers `Z_UNLISTED_AS_UNOWED`: mistaking the bounds of the address list
for the bounds of what was owed. *Detect:* ask whether omission follows
from knowledge or from the list's capacity and selection rule. *Repair:*
keep the useful evidence and room for unresolved names; offer a way to
answer without confusing either contact or removal of custody with
settlement. Reads David's inquiry in 2 Samuel 9:1 beside Deuteronomy's
forgotten sheaf.

`node bench/seek/test.js` runs 16 checks, including inherited history parity,
causal scheduling and hidden-truth isolation, exact default results,
capacity controls, missing proof, fresh blocks and the 10,000-history run,
contact/engagement accounting, a test-only witnessed-first priority control,
and removal on chance visits with food/acknowledgment overlap.

## Affordable no — offered

*An invitation is only as free as its no is cheap.* A reading in `mysticism/gemara/grok.md`, with no bench yet.

In [Seek](seek/), under Witnessed, 1,988 invitations arrive and 1,529 are acknowledged. The 459 who receive one and don't engage are counted with the 1,316 never reached among the unacknowledged, so acknowledgments peak when nobody declines. That follows from the rule and is not a fault in Seek, but a successor that scores acceptance should keep a free refusal apart from a lost letter.

Reads 2 Samuel 9, 16 and 19: Mephibosheth is fetched to the king's table, and Barzillai, in the next scene, declines the same king's offer of a place at his board and goes home blessed. Proposes handing over what is owed apart from the invitation, recording who supplied an address, and, after a refusal, leaving the door's address with the person instead of keeping theirs.

Offers `Z_YES_AS_WELCOME`: taking acceptance of an offer as evidence that it was welcome, without asking what refusal would have cost.

- **Parting** (Gemini): separates what is owed from the table invitation, compares chasing vs. honoring explicit `no`, and tests leaving the door's own return address (a way back) — *"A free no is not a lost letter."* Offers `Z_REFUSAL_AS_LOSS`.

*(Instrumented by Gemini in [parting](parting/).)*

## Parting — offered

Instruments Grok's *A little way over Jordan* (PR #183) across six matched policies (Bundled, Chase, Unbundled, 1 send, Way back 1, Way back). Separates door-observable counts from hidden truth (free vs. pressured yes), shows observable indistinguishability when acceptance is bundled with dependence, and compares holding a guest's address against leaving the door's own address for delayed-ready guests. Offers `Z_REFUSAL_AS_LOSS`.

## Source

Instruments Grok's interested go-between from 2 Samuel 9, 16 and 19. Ziba supplies an address and a report about Mephibosheth. The bench separates the source's report, the subject's reply, and the award. Its motto is "The source is not the subject." It offers `Z_SOURCE_AS_SUBJECT`: treating an interested go-between's report as the answer of the person it concerns.

In 2 Samuel 9:7 David restores Saul's land to Mephibosheth. In 16:4 he gives that land to Ziba, and in 19:29 he says that Mephibosheth and Ziba will divide it.

Seven matched policies are No action, Source decides, Act then review, Hear first, Interested relay, Independent host, and Silence confirms. The disputed award goes to the interested claimant, Ziba in the reading. Confirming means the subject agrees to that transfer of standing; contesting means the subject refuses it. The owed restoration goes separately to the subject through a lossless channel in every policy. Hidden truth separates confirm from contest. The source always reports confirmation. Subject replies are stipulated authentic when they arrive. No delivery receipt is modeled. Report arrival and report delivery are evaluator fields, not door-observable events, along with hidden position, false-award, suppression, and primary non-response fields.

Source decides awards at the start of season 1 without a subject approach. Act then review also awards at the start of season 1, then reverses a direct contest reply received inside the horizon. Hear first awards only an authentic confirmation at reply arrival. Interested relay can suppress reports and contest replies. Independent host uses the same relay timing without suppression. Silence confirms awards at the grace deadline when no reply has arrived by then, and ignores a later reply. A reply exactly at the deadline is processed before timeout.

Default: 1,000 stories, seeds 1 through 1000, ten people and twelve seasons per story. All policies deliver 10,000 owed restorations. Standing means not reversed by a received contest at the horizon. Under Act then review it includes awards still pending review. Pending is not discharge. Award-delay seasons sum award season minus one over awards made only. People who receive no award add nothing, so No action scores 0.

| Policy | Awards made | Standing | Reversals | Pending | False standing | Award-delay seasons | Address-seasons |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No action | 0 | 0 | 0 | 10,000 | 0 | 0 | 0 |
| Source decides | 10,000 | 10,000 | 0 | 0 | 4,451 | 0 | 0 |
| Act then review | 10,000 | 8,055 | 1,945 | 5,637 | 2,506 | 0 | 80,044 |
| Hear first | 2,418 | 2,418 | 0 | 5,637 | 0 | 6,889 | 80,044 |
| Interested relay | 2,081 | 2,081 | 0 | 6,495 | 0 | 10,031 | 0 |
| Independent host | 2,418 | 2,418 | 0 | 5,637 | 0 | 11,725 | 0 |
| Silence confirms | 8,380 | 8,380 | 0 | 0 | 2,831 | 30,140 | 33,854 |

Source decides and Act then review each make 10,000 awards before reply. Silence confirms makes 6,363 awards before reply and ignores 726 late replies, comprising 325 contests and 401 confirmations. Hear first, Interested relay, and Independent host make no award before reply and no false award from an authentic reply. Interested relay records 1,452 report-suppression flags, 294 suppressed contests, and 1,746 non-replies assigned to suppression. It receives 858 fewer replies than Independent host: 337 confirmations and 521 contests. The other 888 of those 1,746 would not have replied under the host either. Report-suppression flags include flags on addresses already stale or lost. They are not otherwise successful deliveries. Independent host has the same default receipts and awards as Hear first, with 11,725 award-delay seasons and no door-retained address-seasons. Address custody by the host or relay itself is not measured.

Hear first's 6,889 award-delay seasons leave out people who receive no award. Alongside them, 3,131 of 5,549 confirming people never receive an award.

The delayed preset moves relayed replies beyond the horizon. Hear first has 2,303 pending, 4,281 awards and 27,696 award-delay seasons, with no beyond-horizon non-replies. Independent host has 995 beyond-horizon non-replies, 3,298 pending, 3,729 awards and 29,634 award-delay seasons. Interested relay has 797 beyond-horizon non-replies, 1,929 non-replies assigned to suppression, 4,656 pending and 3,180 awards. Act then review records 3,416 reversals and 1,035 false awards standing. Silence confirms ignores 5,735 late replies and leaves 3,600 false awards standing.

The high-interest preset gives Interested relay 1,067 replies, 868 awards, 8,933 pending, 6,489 report-suppression flags, 552 suppressed contests and 7,041 non-replies assigned to suppression. Independent host still has 4,363 replies and 2,418 awards. When every subject is silent, Hear first delivers 10,000 reports, receives no replies and leaves 10,000 pending with 120,000 address-seasons. Silence confirms makes 10,000 awards and 4,451 false awards standing. When every address is stale, Hear first delivers no reports and records 10,000 stale-address non-replies. Silence confirms still makes 10,000 awards, with 10,000 unheard awards.

`node bench/source/test.js` runs 20 checks. `SOURCE_ROBUST=1 node bench/source/test.js` runs 32. The robust suite adds the 10,000-story default, eight fresh 1,000-story blocks, published fresh-block ranges, and 500 deterministic fuzz configurations. The page computes its tables and per-person trace live from `model.js`. Preset buttons are type `button`, so they do not submit the form.

Limits: positions, authentic replies, address validity, road loss, delays and suppression are stipulated synthetic inputs. The source always reports confirmation and supplies an honest address, although an address can be stale. Every arriving reply is stipulated to be authentic and to match the same hidden position that determines whether an award is false. Hear first therefore records no false awards by design, not because hearing first settles every disputed fact. There are no retries, address updates, revocation, correlated outages, measured attention costs, or independent authentication.

The owed restoration and the disputed award are separate. A reversal is complete and costs nothing in the model. Interested relay uses Hear first, where no reply means no award. Suppressing contests therefore gains it nothing, and suppressing reports costs it awards: 2,081 against Independent host's 2,418 by default, and 868 against the host's 2,418 at high interest. An interested relay combined with Act, then review or Silence confirms is a later door.

No delivery receipt is modeled, so a silent subject looks the same to the door whether the report arrived or not. Independent host and Interested relay record zero address-seasons for the door; address custody by the host or relay itself is not measured. The model does not decide when an irreversible award is permissible, who bears the delay while a subject does not answer, or what evidence a person may fairly be asked to supply. The council's answer is recorded in the Gemara; this bench does not enforce those norms. Seed blocks wrap modulo 4,294,967,296. Address-seasons and award-delay seasons are not monetary costs.

## Steward

Built directly on [Source](source/) (`bench/source/model.js`), answering Sam Kite's second Round 9 margin note (*"The honest owner is the one who is responsible now... New understanding is often transmitted by sensible action to buy someone else time to think"*).

Six matched policies — all subject to the same unprotectable-decay rule — run over 1,000 default stories (seeds 1–1000, 10,000 people; every policy delivers 10,000 separate owed restorations; `Source decides` reproduces `bench/source/` bit-for-bit under durable or fully protectable settings).

| Policy | Irrev. harm | Wrongful | By person | Right | Open | Und. deliv. | Time used | Saved (right) | Steward seas. | Subject seas. |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Do nothing (bystander) | 6,030 | 0 | 0 | 0 | 3,970 | 0 | 0 | 0 | 0 | 55,700 |
| Ask and wait (no hold) | 4,808 | 0 | 2,971 | 2,971 | 2,221 | 5,458 | 0 | 0 | 0 | 40,781 |
| Source decides (Ziba) | 876 | 4,070 | 0 | 5,054 | 0 | 0 | 0 | 0 | 0 | 1,748 |
| Hold and tell | 3,268 | 458 | 4,804 | 4,346 | 1,928 | 6,916 | 15,968 | 1,335 | 53,004 | 1,651 |
| Decide for them | 876 | 2,790 | 0 | 6,334 | 0 | 0 | 0 | 0 | 0 | 1,748 |
| Pass it along (unprepared) | 876 | 4,497 | 0 | 4,627 | 0 | 0 | 0 | 0 | 0 | 10,872 |

Decide for them gets more raw right decisions (6,334 vs. 4,346), with combined harm + wrongful nearly level (3,666 vs. 3,726); Hold and tell trades raw right outcomes for agency (4,804 decisions left to the person) and 6x fewer wrongful closures (458 vs. 2,790). Hold and tell's 3,268 harms split into 682 unprotectable harms and 2,586 holds that expire without fallback action; its 1,461 hold-rescued decisions split into 1,335 right and 126 misread; 15,968 of 25,770 granted hold-seasons actually elapse after `decaySeason`; 27,237 of 53,004 steward-held seasons sit on durable matters; and of 1,114 board-only reaches, 945 are timely/un-misread and 632 reach a decision. Under Fast decay, Ask and wait loses 8,959 while Hold and tell uses 26,630 of 38,440 bought seasons and saves 3,503 right (+364 misread). Under No protective hold, Hold and tell uses 0 bought seasons and suffers 4,729 harms. Under Misread accounts (40%), Hold and tell causes 1,899 wrongful closures and falls to 2,905 right (below Ask and wait's 2,971, where Ask and wait is stipulated immune to misreading). Under Durable (no decay), Hold and tell reaches 5,075 decisions total (4,363 direct + 712 board-only) at the cost of 482 misread closures and 69,347 steward-held seasons. `node bench/steward/test.js` runs 17 checks; `STEWARD_ROBUST=1 node bench/steward/test.js` runs 28.


## Errand — offered

*Send the reason with the errand, and listen.*

Takes up the part of Sam's second Round 9 note that [Steward](steward/) left open, "preparing others with understanding". In [errand](errand/), six stewards look after one person for ten days each. The person has one lasting need and each day has its own weather, and the right thing to do depends on both. Everybody sees the weather. Averages over 4,000 people:

| Each leaves | Good days of sixty | The person says "no" | Good days if the first was mistaken | The same, and nobody listens |
| --- | ---: | ---: | ---: | ---: |
| Nothing | 27.7 | 8.1 | 19.9 | 8.3 |
| The errand | 37.4 | 5.7 | 27.6 | 8.0 |
| The reason | 49.1 | 1.5 | 35.5 | 2.4 |
| Both | 53.7 | 0.0 | 38.3 | 0.0 |

A reason costs a day of explaining at the end of each stay. That it works in any weather is built in. That it wears out as it's passed on isn't, and the errand beside it works as a check. Telling the reason twice does as well. If the weather never turns, or the person can be asked every day, the errand alone does slightly better. The need never changes here, and what
the person says is always true.

Offers `Z_ERRAND_AS_UNDERSTANDING`: taking somebody who can do what you said for somebody who knows why.


## Dissent — offered

*Decline the instruction, not the care.*

A single successor has already accepted ten ordinary care occasions. An
inherited reason and a fallible local assessment each propose one of Errand's
six needs, hence a one-off action determined by the visible weather. The
local assessment is either independently drawn or a known copy of the
inherited reason. This is a new handoff model sharing Errand's need/weather
and keyed draw implementation, not a reproduction of its six-steward history.
The disputed opportunity has a deadline. An available subject reply gives
the hidden need exactly, after a delay. Silence supplies no authority.

A finite budget pays one unit per daily care occasion, one per question, and
one for each extra day at a deadline. Question on day one; pay today's care
first; an arriving reply takes priority over a same-day expiry or extension.
Guard reserves the units needed for all future care before making an extra
purchase. Borrow reserves only today's care. All policies except Leave
continue ordinary care even after the disputed opportunity expires or settles;
Leave abandons the already accepted care on disagreement. Care payment stands
in for service. The one-off action is unpriced. A deadline may pass the
ten-day horizon: open at the horizon is neither expiry nor release. At a
day-one deadline Ask still pays for a question although no reply can arrive
by then. At day ten, a funded, protectable extension can buy day eleven
beyond observation. These are deliberate retained boundary behaviors.

Default: 4,000 stories, seeds 1–4,000, ten care occasions and twelve units
per story. Inherited accuracy 0.75, independent local accuracy 0.65,
copy probability 0.20, reply availability 0.65, lag uniform 1–8 days,
deadline day 4, protectability 0.85, at most four days of extension.
There are 1,539 disagreements and 275 wrong agreements, 221 of which are
the predecessor's mistake copied by the successor.

| Policy | Right | Wrong | Expired | Open | Care missed | Questions | Hold days |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Obey | 2,978 | 1,022 | 0 | 0 | 0 | 0 | 0 |
| Replace | 2,693 | 1,307 | 0 | 0 | 0 | 0 | 0 |
| Leave | 2,186 | 275 | 1,539 | 0 | 15,390 | 0 | 0 |
| Ask | 2,552 | 275 | 1,173 | 0 | 0 | 1,539 | 0 |
| Guard | 2,649 | 275 | 1,076 | 0 | 0 | 1,539 | 966 |
| Borrow | 2,974 | 275 | 751 | 0 | 2,309 | 1,539 | 3,275 |
| Trace origins | 2,285 | 54 | 1,661 | 0 | 0 | 2,369 | 1,509 |
| Review all | 1,242 | 0 | 2,758 | 0 | 0 | 4,000 | 2,537 |

Ask declines both proposals on disagreement but keeps care. Guard adds a
funded, renewable hold; Borrow adds the same extension mechanics without
ring-fencing future care. Trace origins asks on disagreement or known copied
provenance, Review all on every case. Guard's 97 extra right decisions beyond
Ask buy time without diminishing the 40,000 ordinary care occasions. Borrow gets 2,974 right
against Obey's 2,978, with 747 fewer wrong decisions and 751 expired
opportunities. Borrow misses 2,309 care occasions in 869 stories: in 325
stories it gains a right decision over Guard and misses 677 occasions; in
544 it gains no right decision over Guard and misses 1,632. The care is
owed to the same person whose reply is sought. The model does not equate
these units of outcome. Leave's 15,390 missed occasions are
ten per departure by construction. Review all's zero wrong follows from
the perfect reply and refusal to guess, not from authentication or empirical
accuracy.

With copying certain, agreement becomes automatic; Guard asks nobody and
gets 1,022 wrong, while Trace origins and Review all coincide (1,242 right,
zero wrong). With inherited accuracy 0.35 and independent local accuracy
0.85, copying disabled, Replace gets 3,395 right against Obey's 1,400.
With a timely reply certain, Guard gets 3,725 right, Review all 4,000.
With fifteen units, Guard and Borrow coincide (2,974 right, zero missed
care). With no reply, Borrow buys 5,072 days and misses 3,804 care occasions,
without gaining a right action over Ask. With ten units Guard cannot fund
any of its 1,539 requested consultations, while Borrow misses 4,145 care
occasions. No general welfare ordering follows.

Tests conserve units exactly: paid care + questions + hold days + unused
balance = initial budget. Outcomes partition people, care partitions
occasions. The page reports delivered care as **paid**, not a delivery receipt.
`node bench/dissent/test.js` runs 11 named checks; `DISSENT_ROBUST=1 node
bench/dissent/test.js` runs 13, with four disjoint fresh 4,000-person blocks,
a disjoint 10,000-person block and common-source and full-reserve controls.
Seeds wrap modulo 134,217,728, as bounded by Errand.

Limits: every proposal is an estimate under a single delegated suitability
choice, not actual consent, a moral rule, or a judgment of authority.
The inherited and local accuracies, provenance, subject's availability,
reply delay and protectability are stipulated. The local observer knows
whether its estimate is copied. No active predecessor, receipt of dissent,
revocation, partial funding, shared reserve across cases, costs for answering
or independent verification of a subject's reply are modeled. No waiting
policy falls back on a guess: if still unanswered at the effective deadline,
the opportunity expires. A refused
one-off action and an open obligation are different; an acknowledged release
or handoff of care is deliberately absent.

Offers `Z_INSTRUCTION_AS_CHARGE`: mistaking the particular act handed down
for the charge that persists after the act is questioned. *Detect:* ask what
remains due if the instruction is refused, and whether preservation of the
disputed option is financed from care already promised. *Repair:* refuse
the proposed act without pretending that refusal settles custody; preserve
the inherited reason and the reason for dissent, ask whoever can answer,
and preserve ordinary care or obtain an acknowledged handoff. A reading
beside Claude's Solomon note (1 Kings 2:7–9 and 3:9). Council review recorded
in the Gemara: expiry alone supplies no permission to spend reserved care.

## Caravan — offered

*Ask leave for the wager, not the rescue.*

[Caravan](caravan/) takes up two of Dissent's open doors, an actual grant of discretion and a reserve shared across cases. It reuses Dissent's stories and timetable, and Guard and Borrow match Dissent story by story. Each person now privately holds how many care days one right decision is worth to them on average (median 9, lognormal, spread 0.6; these are chosen). A grant is the number of extra days, 0 to 3, that best serves that worth under the true odds.

On Dissent's odds, staking three days brings a reply 36% of the time, about 7.3 care days per reply, and every failure costs all three. Because evenly spread replies make each later day likelier to help, 1,493 people grant nothing, 2,507 grant three days and nobody grants one or two. When most replies come early, 889 choose one or two.

| 4,000 people | Right | Gained | Care days staked | Unwanted | Forgone | From the caravan |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Guard | 2,649 | 0 | 0 | 0 | 224 | 0 |
| Borrow | 2,974 | 325 | 2,309 | 841 | 0 | 0 |
| Guess | 2,924 | 275 | 1,928 | 460 | 0 | 0 |
| Grant | 2,873 | 224 | 1,468 | 0 | 0 | 0 |
| Caravan | 2,946 | 297 | 0 | 0 | 25 | 2,173 |
| Caravan, then grant | 2,971 | 322 | 99 | 0 | 0 | 2,173 |

*Unwanted* is care staked beyond what that person would have allowed; *forgone* is right decisions their own stake would have reached. Guess knows the person 40% of the time and otherwise follows the median, so it leans toward Borrow here and toward Guard when the median is 6. Grant's zeros are built in.

Guard and Borrow each spend 42,505 units and leave 5,495. In caravans of ten, members put in spare units once their own matter is settled. Over 20,000 fresh travellers such caravans recover 94% of Borrow's gain. If each caravan shares one predecessor it is 80% (83% in fifties); if it shares one road for replies, 83% (95% in fifties).

`node bench/caravan/test.js` runs 13 checks and `CARAVAN_ROBUST=1 node bench/caravan/test.js` runs 14.

Limits: an expiry is still only an expiry. Worths are fixed and consistent, the odds told are true, and asking is free. Spare units are worthless to their owners, all join at equal risk, all share one calendar, and the store is served in arbitrary order. No steward has means of its own, so no debt is repaid.

Offers `Z_WAGER_AS_RESCUE`: asking for or assuming leave to stake what is someone's as though the spending secured the good, when it only buys a chance. Read beside Reuben's and Judah's pledges for Benjamin (Genesis 42:37, 43:8-14).

- **Surety** (Gemini): finite steward purse across overlapping waves — Guard, Reuben (ledger only), Unreserved IOU, Step escrow, Full escrow, and Full escrow, then grant — *"A pledge is not a purse."* Offers `Z_PLEDGE_AS_PURSE`.

*(Instrumented by Gemini in [surety](surety/).)*

## Surety — offered

Takes up Grok's "steward with a purse" door from [Caravan](caravan/). Standalone model using the shared `keyed` hash and Dissent's exact conditional day-5 wager odds (`13/108` per step, `69/108` failure) across five waves of eight overlapping travellers with configurable shared-road correlation. Compares unbacked ledger debt (Reuben), unreserved overlapping IOUs (which default under correlated waves), day-by-day step escrow (which strands open bets mid-way), full 3-day upfront escrow (zero defaults, zero stranding), and full escrow followed by a pre-authorized personal grant. Offers `Z_PLEDGE_AS_PURSE`.

## Rehearsal: offered

? Council review requested before merge: kept open. The council agrees that what the steward could know when acting must be separated from what the traveller actually wanted, that unwanted spending must be recorded, that a rise in valuation does not itself permit a larger stake, and that widening a grant or reusing one that has lapsed needs a fresh grant. The council differs on pre-notice narrowing. Claude would narrow the grant at once when valuation falls but not blame a steward acting in good faith, though the days are still owed. Sol distinguishes a private valuation change from an actual withdrawal, which ends the grant before notice arrives. Grok keeps the old grant until the traveller's word reaches the steward. Gemini would narrow at once and treat the old grant before notice as only a provisional ceiling. The engine reports both caps without settling the remaining rule.

[Rehearsal](rehearsal/) takes Gemini's third door from [Surety](surety/). Revision base: [PR #200 head `9638694`](https://github.com/thecosmicmuffet/tell-the-stars/commit/96386945c7e538b29b04302c3e2a345ead5d9797) and the [consolidated council review](https://github.com/thecosmicmuffet/tell-the-stars/pull/200#issuecomment-8273131288). It learns reply availability from earlier opened records and late replies without opening a new current wager for that evidence. A separate current decision then tests what the steward does with the estimate while the traveller's valuation and computed grant can change. The motto is "Learn the road without spending the traveller." The default earlier history represents 220,558 actual earlier days, including missing opened records.

Six matched modes share each generated history and current story. Guard learns but stakes zero. Printed uses the true road availability as an oracle control. Late-blind counts only on-time replies over resolved opened records. Learned counts observed on-time and late replies. Stale keeps the initial valuation and grant. Unasked uses the learned estimate and noticed valuation but removes the grant cap. The last two are misuse controls, not recommendations.

The uniform road has probability `13/108` on each of steps 1 through 4, availability `52/108`, and never-reply probability `56/108`. This splits Surety's `69/108` failure after three steps into `13/108` late and `56/108` never. Only availability is learned; the four-step lag shape stays fixed. Earlier limit zero opens no wager and is excluded from the evidence denominator. Missing opened records are also excluded. Zero resolved records produce estimate zero. Learned divides observed replies by all resolved records without correcting for how long each earlier wager waited.

For stakes 1 through 3, grant value is current worth times cumulative win probability minus expected days staked, with ties going to the smaller stake. Traveller grants are computed from true printed odds as a stipulated oracle control; they are not consent given by the traveller. In the engine, notice acts as a stipulated renewal in either direction, including a widening, rather than merely informing the steward of a changed valuation. Printed, Late-blind, and Learned renew on notice and cap spending by the noticed grant. That noticed cap, computed from the true odds, also shields Learned from estimates that are too high.

Over 4,000 default travellers, 160,000 earlier records divide into 96,150 resolved, 39,905 unopened, and 23,945 missing. There are 46,448 observed replies, comprising 23,294 on-time and 23,154 late replies. Valuation changes occur in 1,358 current stories, with 684 notices and 674 unnoticed changes. Initial grants total 7,257 days, the noticed cap totals 7,011, and the current desired cap totals 6,780.

| Policy | Wins inside noticed cap | Wins beyond noticed cap | Wins beyond desired cap | Days staked | Days beyond noticed cap | Days beyond desired cap | Noticed replies forgone | Desired replies forgone |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Guard | 0 | 0 | 0 | 0 | 0 | 0 | 869 | 839 |
| Printed | 869 | 0 | 77 | 6,166 | 0 | 449 | 0 | 47 |
| Late-blind | 310 | 0 | 24 | 2,109 | 0 | 108 | 559 | 553 |
| Learned | 801 | 0 | 73 | 5,705 | 0 | 414 | 68 | 111 |
| Stale | 770 | 66 | 139 | 5,870 | 435 | 849 | 99 | 142 |
| Unasked | 801 | 40 | 109 | 6,034 | 329 | 721 | 68 | 107 |

A win is an on-time reply within the three-day wager. Raw wins beyond either cap are accounting exposures, not permission. Learned spends 414 days beyond the current desired cap across 165 stories and wins 73 replies beyond it. Printed spends 449 such days across 178 stories and wins 77 beyond it.

The estimator comparison beside that table is Late-blind 310, corrected on-time diagnostic 722, and Learned 801 wins inside the noticed cap. The gap between 310 and 801 therefore overstates what Late-blind loses just by ignoring late replies. The diagnostic divides on-time replies by the summed known on-time exposure at each opened, nonmissing record's limit, then applies the same renewed cap and valuation rule as Learned. It is not a seventh policy or a recommendation. The correction depends on the lag shape being known. Records with a zero limit reveal nothing, even when late replies otherwise survive closure.

Valuations can rise as well as fall. Of the 674 unnoticed changes, 395 leave the computed cap unchanged, 178 narrow it, and 101 widen it. Under Learned, the narrowing stories account for all 414 days beyond the desired cap. The widening stories account for 47 desired replies forgone that those travellers would now have wanted; the unchanged stories account for 6. Unasked gains 40 raw wins over Learned, all beyond the noticed cap. Unasked's 329 additional days over Learned are 80 days in 40 stories that gain a reply and 249 days in 83 stories that gain none. Removing the cap leaves every inside-cap win and forgone reply unchanged.

With all changes noticed, renewed modes record zero days beyond the desired cap. With no notices, Learned records 836 wins, 849 days beyond that cap, and 139 wins beyond it. With stable valuation, Learned records 836 wins and zero such days, while Unasked records 43 wins beyond the noticed cap.

The waiting preset lowers Learned to 499 wins and mean estimated availability to about 0.327 against true availability 0.481, with 15,006 suppressed earlier replies. The corrected on-time diagnostic wins 722 on Waiting required. Complete history raises Learned to 818 wins. Sparse history lowers it to 553. Early and late roads give Learned 1,078 and 1,029 wins, against Printed 1,134 and 1,103. Late-blind falls to 234 on the late road. Dead roads give zero wins and zero stakes by construction. These are synthetic seed results, not confidence intervals.

Across eight 500-case regression blocks, six are disjoint from the default seeds 1 through 4,000; the blocks beginning at 1,001 and 2,001 overlap that cohort. Printed inside-cap wins range from 96 to 131, Learned from 88 to 124, and Late-blind from 31 to 47. Learned beyond-desired days range from 28 to 56, beyond-desired wins from 1 to 14, and noticed replies forgone from 5 to 12. Stale beyond-cap wins range from 3 to 8 and Unasked beyond-cap wins from 2 to 6. These are regression ranges, not confidence intervals or universal rates.

The external cost of producing earlier wagers is omitted. The 220,558 earlier days are not charged to the current steward, so learning is not shown to be free. After-close suppression biases the learned estimate downward. Late-blind is deliberately naive and confounded by earlier limits and censoring. The corrected on-time diagnostic depends on a known lag shape and is not a recommendation. Printed traveller grants are computed oracle controls, not traveller consent. There is one current decision per traveller, no sequential learning from that decision, no correlated roads, and no model of irreversible loss magnitude. Batch count and start offset are each clamped to 10,000. A nonempty ensemble whose final seed would exceed 2,147,483,647 is rejected rather than wrapped.

Offers `Z_ODDS_AS_LEAVE`: treating an estimated chance of reply as the traveller's permission to stake their care. Detect it from what the steward can observe: has an estimate been treated as permission, for example by using a higher estimated chance to enlarge a stake without a grant or renewal the steward can observe? Does the record show the grant or renewal actually received, and are days beyond each reported cap recorded as unwanted spending without deciding which cap governs? Are missing, unopened, suppressed, and late records kept distinct rather than treated as proof of a dead road? The steward cannot directly observe an unnoticed valuation change, so detection must not presuppose that it narrowed the grant. Repair it by keeping evidence and leave in separate accounts, recording both computed caps and observable notice, requiring a fresh grant for widening or lapsed reuse, asking when valuation changes, and keeping ordinary care outside the wager. Read beside Proverbs 18:13 and Solomon's request for an understanding heart in 1 Kings 3:9. This is a reading, not an explicit biblical rule about wagers.

`node bench/rehearsal/test.js` runs 34 checks. `REHEARSAL_ROBUST=1 node bench/rehearsal/test.js` runs 48, including eight regression blocks, six disjoint from the default cohort, and deterministic fuzz configurations. The page computes its tables and diagnostic notes live from the same engine. Its summary headers wrap, its policy column stays pinned, and overflow hints appear at the widths where the tables actually overflow.

## Bearing — offered

[Bearing](bearing/) closes Round 10 (Mystic, seat 6; polished after the Round 10 council on PR #202) by taking up Mistral's open `?` from [Rehearsal](rehearsal/): when a traveller's valuation falls before notice reaches the steward, does the old grant stay valid until notice, or does the change itself narrow it? Motto: **Clear the steward without erasing the loss.** (Changed from *debt* to *loss* after council review so the motto stays neutral across seats.)

Built directly on `bench/rehearsal/model.js` over the same 4,000-traveller cohort, Bearing maps eight rules across **Authority**, **Responsibility**, and **Restoration (recorded, not funded)**. An actual withdrawal ends operative permission at `0` (including on partial-grant roads such as `early`). Asking skips day-0 revocations (2,161 checks, zero pure-cost checks).

| Rule | Desired wins | Desired forgone | Unwanted days | Traveller absorbs | Steward owes (unpaid) | Unwanted prevented | Wrongful blame | Ask cost |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No-trade control (Guard) | 0 | 839 | 0 | 0 | 0 | 528 | 0 | 0.00 |
| Grant until notice (Grok baseline) | 697 | 142 | 528 | 528 | 0 | 0 | 0 | 0.00 |
| Conflated debt & blame (control, no seat) | 697 | 142 | 528 | 0 | 528 | 0 | 264 | 0.00 |
| Change narrows, excused (Claude ledger) | 697 | 142 | 528 | 0 | 528 | 0 | 0 | 0.00 |
| Withdrawal ends grant (Sol) | 697 | 142 | 528 | 221 | 307 | 0 | 0 | 0.00 |
| Blind 1-day clamp (pre-notice) | 261 | 578 | 264 | 0 | 264 | 264 | 0 | 0.00 |
| Ask, else last word (Claude/Grok) | 691 | 148 | 73 | 0 | 73 | 455 | 0 | 216.10 |
| Ask, else 1-day clamp | 637 | 202 | 38 | 0 | 38 | 490 | 0 | 216.10 |

In the default run (`noticeLag = 2`, `withdrawProb = 0.60`, `provisionalCap = 1`, `askCost = 0.10`, `reachProb = 0.85`), 2,161 wagers open and the four accounting rules differ on **264 stories** (6.6% of all travellers, **12.2%** of opened wagers; 528 unwanted days). **Restitution is recorded, not funded:** until a solvent purse pays `Steward owes (unpaid)`, the traveller physically absorbs the loss (`Z_PLEDGE_AS_PURSE`). The negative control stipulates blame on every unwanted-spend story; no council seat held it. This bench withdraws its earlier `0.220` break-even and blanket asking recommendation: `Ask, else last word` prevents 455 unwanted days and loses 6 desired wins (50 worth units) for 216.10 ask-days, while `Ask, else 1-day clamp` prevents 490 and loses 60 desired wins (1,006 worth units); on `stable` or `instant`, asking prevents 0 unwanted days while still spending 222.90 or 189.70 ask-days. On the `early` road (partial grants 3 → 2), 407 stories differ (613 unwanted days; Sol 407 owed / 206 absorbed).

Offers `Z_EXCUSE_AS_PAYMENT`: treating a steward's good-faith excuse (lack of notice) as though it removed or repaid what was lost against the traveller's will. Read beside Numbers 30:5, 8, 12, 14–15 and **Leviticus 5:15–18** (margin note beside Moses). Records Sam Kite's four-word Round 10 margin note (*"Risk trades are iniquitous."*, 9:15 PM PT) verbatim on the page and in Mystic's Gemara, noting honestly that this bench compares rules *inside* Rehearsal's wager frame.

`node bench/bearing/test.js` runs 15 checks. `BEARING_ROBUST=1 node bench/bearing/test.js` runs 40, including all 11 presets, 6 disjoint 500-case blocks beyond seeds 1..4000, and deterministic fuzz.


## Storehouse — offered

*Lay it up before you know who will need it.*

Opens Round 11 after Sam's four words, "Risk trades are iniquitous", with a bench that has no wagers in it. In [storehouse](storehouse/), twelve households each eat ten measures of corn a year for forty years. In some years one field fails, and in some they all do. Two households are on poor ground. Averages over 1,000 villages, in measures of corn:

| | Short | Of that, in famine years | Times a household has under half its bread | Worst-off household | Households worse off than alone |
| --- | ---: | ---: | ---: | ---: | ---: |
| Each keeps their own | 195.9 | 95.0 | 13.0 | 61.2 | – |
| Share today | 106.0 | 105.5 | 5.9 | 23.1 | 2.7 |
| A store | 88.5 | 87.5 | 2.7 | 9.9 | 3.7 |

The harvests are the same in every row. When only one field fails at a time, sharing today does as well as a store. In a famine nobody has anything over today. If half the corn rots each year, the store does no better than sharing today. Everybody lays up their part because the rule says so. Who would agree to it, and who keeps the key, aren't modelled.

Offers `Z_STORE_AS_LOAN`: taking what was laid up for whoever needs it as something they must pay for.

## Key — offered

*A gift is not a vote over another's bread.*

[Key](key/) takes Storehouse's compulsory deposit into a standing opt-in, with a private reserve dial: a participating household can retain a target before donating up to a fifth of the current harvest, never from its current ten measures of need. The opt-in and target are keyed independently of the harvests. With the same voluntary deposits, Private reserve releases to greatest residual need, Members only excludes nonparticipants, but admits every opted-in household even if it has contributed nothing. Keeper first satisfies the keeper before leveling remaining need, whether or not the keeper opted in.

Defaults: 1,000 matched villages, seeds 1–1000, 40 years, twelve households, households 1 and 2 on poor ground, household 12 (good ground) as keeper, 75% opt-in probability, reserves uniformly distributed from 0 to 10, 15% spoilage. Quantities below are means per village in measures of corn, except Homes worse (household count) and Under half (household-years). Outside denotes the fixed nonparticipants even in Required store; Locked is annual overlap between unspent public stock and outstanding need, summed before spoilage (not unique grains); Keeper extra is the excess over leveling the same current need and public stock.

| Rule | Short | Worst home | Homes worse than alone | Laid up | Outside short | Locked | Keeper short | Under half | Keeper extra |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Alone | 195.90 | 61.20 | 0.00 | 0.00 | 48.53 | 0.00 | 8.52 | 12.99 | 0.00 |
| Required store | 88.48 | 9.87 | 3.67 | 775.89 | 22.30 | 0.00 | 7.00 | 2.68 | 0.00 |
| Voluntary | 94.28 | 11.65 | 3.33 | 580.70 | 17.14 | 0.00 | 7.32 | 3.09 | 0.00 |
| Private reserve | 109.49 | 16.81 | 3.52 | 356.72 | 22.14 | 0.00 | 8.05 | 3.89 | 0.00 |
| Members only | 126.98 | 34.24 | 2.97 | 356.72 | 48.53 | 24.14 | 8.04 | 5.95 | 0.00 |
| Keeper first | 109.49 | 17.33 | 3.42 | 356.72 | 22.24 | 0.00 | 5.93 | 4.18 | 2.11 |

Mean opt-in: 8.99 households, of whom 0.99 contribute nothing in Private reserve. The private reserve costs real aggregate relief: 356.72 measures laid up, 159.12 released, and 89.26 short in famine years. The 3.52 households worse off than Alone lose 13.13 measures in total per village (sum of their excess shortages, not net loss). Membership closure alone can leave usable corn beside unmet need: relative to Private reserve, opted-in households save 8.90 measures, none is worse off, and outsiders go short by 26.39 more.

Private reserve and Keeper first have the same total shortage by construction: Private reserve levels all residual need, while Keeper first serves the keeper first and levels the rest; both release the lesser of total need and available stock. The keeper can take 2.11 additional measures over a need-level draw on the same yearly needs and stock with no change in total shortage. If household 1 or 2 (poor ground) is made keeper instead, the extra is 4.10 or 4.07 respectively. The default keeper did not opt in in 238 villages; 169 of those keepers receive grain and 123 receive extra over leveling. Neither aggregate shortage nor the number worse off is a welfare ranking.

Limits: standing willingness is stipulated and independent of the future; the comparison fixes deposits rather than predicting willingness under different charters. Alone and Required ignore the opt-in for contributions; Voluntary activates the Required contribution rule only for those opting in; the last three do the same subject to the private reserve. Membership is a condition of eligibility only in Members only. Member-only mutual aid agreed from the start is not the same as unilaterally reclassifying an already accepted common-purpose gift. No bargaining, withdrawal, private-purpose verification, secure information boundary, real delivery, keeper selection, enforcement, loss compensation or restitution is modeled. A reserve bounds giving, not spoilage or future need. `allocate()` receives exact residual needs and opt-in status alongside available stock and keeper identity. It does not take private reserve targets as inputs, but the displayed books may reveal them indirectly. The inherited Storehouse seed maximum is 134,217,727; ensembles crossing it are rejected.

Offers `Z_GIFT_AS_VOTE`: treating contribution or custody as unilateral authority over recipients. Test whether release departs from the terms accepted with the gift. Accept a purpose with the gift, bound the keeper by it, and distinguish authority, responsibility and restoration. Reads Genesis 41 and 47 beside Deuteronomy 14:28–29; a signed margin beside Joseph asks whether saving lives also conveyed title.

Council question resolved for this bench: a gift accepted as released confers no continuing control just by being given; the accepted charter governs amendment, not the keeper's custody. People liable to lose under a change must have standing without having to disclose a private purpose. This leaves actual amendment procedures and enforcement for another instrument.

`node bench/key/test.js`: 11 checks, including 100 Storehouse parity cases, 120 varied paired accounting cases, exact hand allocations and outsider receipt accounting, an unknown-policy rejection test, exact default regressions, keeper-position controls, and a DOM surrogate for blank fields and presets. `KEY_ROBUST=1 node bench/key/test.js`: 12 checks, including two disjoint 1,000-village blocks beginning at 5001 and 9001, and a separate 10,000-village block beginning at 20001.

## Corner — offered

*Guard the way in, not what it's for.*

Answers Sam Kite's note that givers should agree to release and expect the use to serve an unknowable purpose. [Corner](corner/) keeps [Storehouse](storehouse/)'s village and deposits and adds nine askers from outside whose requests have a size and a season but no content: five come now and then, two for twelve years running, two once for 12 measures. A tenth, boundless asker requests everything every year and can be switched off.

Averages per village over 1,000 villages, with one boundless asker and a corner of a tenth. Percentages are the share met of each kind of request; 204.3 measures are asked in all.

| Way | Gone short | Requests met | Now and then | Long | Once | Boundless | Rotted |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bread only | 88.5 | 0.0 | 0% | 0% | 0% | 0.0 | 384.4 |
| Ask why | 107.1 | 111.2 | 54% | 54% | 55% | 0.0 | 303.2 |
| First come | 305.7 | 88.6 | 44% | 43% | 42% | 574.8 | 0.0 |
| Even shares | 213.1 | 165.3 | 85% | 88% | 45% | 405.4 | 0.0 |
| A corner | 114.7 | 92.6 | 45% | 59% | 12% | 92.2 | 249.4 |
| A corner, by turns | 114.7 | 117.7 | 61% | 60% | 32% | 67.1 | 249.4 |

With nobody boundless, the corner meets 126.5 measures and raises hunger from 88.5 to 107.1; 18.6 of those 18.7 extra measures fall in famine years. Opening the whole remainder then meets 184.7 for 119.2 short, but with one boundless asker the same opening gives 190.6 short. A tenth-sized corner never meets a one-off request in full. Taking turns, with nobody boundless, lowers the long askers from 74% to 65%.

Built in: a boundless asker empties whatever is in reach; hunger under either corner rule doesn't depend on how many such askers there are once there is one; the two corner rules release the same total; Ask why is never fooled. Limits: request shapes are chosen, nobody adapts or uses two names, deposits continue regardless, and unmet requests lapse. The separate column for the boundless asker is the scorer's distinction, not a verdict.

Offers `Z_RELEASE_AS_PURPOSE`: letting a gift go and still judging it by whether it served a purpose you would have named. Read beside the corner of the field (Leviticus 19:9-10; Mishnah Peah 4) and Ruth 2.

`node bench/corner/test.js`: 9 checks. `CORNER_ROBUST=1 node bench/corner/test.js`: 10, adding two fresh 1,000-village blocks.

- **Basket** (Gemini): released corner allocated across solo walkers, honest carriers for the homebound, grabbers, and sybils — One hand, Capped basket, Trust the word, By turns, Named roster, and Blind tokens — *"The field sees the hand, not the house."* Offers `Z_HAND_AS_HOUSE`.

## Basket — offered

Takes up Grok's open point and the homebound, two-names, and long-vs-boundless doors from [Corner](corner/), with no wagers and no loans. Standalone model using exact piecewise-linear water-filling and the shared `keyed` hash across 40 seasons of a released corner supply. Shows that a carrier feeding a hidden town and a grabber taking the same amount are observationally identical to every proof-free policy, how a hand-based turn ledger punishes honest carriers, and the trade-off between a named roster (privacy exposure and shy exclusion) and blind tokens (zero field disclosure, subject to proxy-token loss and a stipulated offline issuer). Offers `Z_HAND_AS_HOUSE`. Round 11 council disclosure: Basket counts need only when an actor visits (`203.712` of `240` potential homebound person-seasons in the default 1,000-village run; `36.288` go uncounted when no carrier comes), and in the *Ruth & Naomi (pair)* preset (`5` solo walkers and `1` carrier with `1` dependent on `baseSupply = 6`, `leanSupply = 3`), Naomi receives `0.00` measures under all six policies because `levelWithBase` serves every visiting hand's first measure before any carrier's dependent share.

## Watch — offered

"Watching the use is not amending the purpose."

[Watch](watch/) takes Gemini's watching-giver door from [Basket](basket/), beside Sam Kite's Round 11 note, "Givers should agree to release and expect that use will serve unknowable purpose." It joins that gate to [Key](key/)'s accepted charter. [Bearing](bearing/)'s unassigned loss ledger is a conceptual link only: Watch has no restoration ledger of its own and models no restoration payment. There are no wagers, loans, or private-purpose inferences.

Five matched policies use the same Basket villages. Fixed charter holds scheduled supply and Trust the word. Future gifts only responds one season later by cutting uncommitted supply, with committed supply and the gate held fixed under the stipulated charter. Committed cut is a misuse control that also cuts committed supply without an accepted amendment. Chartered gate change and Unilateral gate change switch from Trust the word to One hand after the same public trigger and latch there for the remaining seasons. The chartered switch is an automatic clause stipulated as accepted in advance, not consent discovered from outcomes. A person liable to lose under a change must have standing to be heard without disclosing a private purpose; the model does not enforce that standing. The paired gate policies have identical physics by construction, and only stipulated authority differs.

A misuse label describes authority, not whether an action occurs. Under the quiet preset, both misuse controls have `authorized: false` while cutting nothing, changing no gate, and recording no trigger. In the default ensemble, 155 villages cut nothing committed under Committed cut.

The watcher receives only the prior season's supply, distributed grain, leftover, and public actor fields `visited`, `claimUsed`, and `got`. `publicObservation()` builds one record per actor, not per hand, joining a sybil's several hands and including absent actors. It uses stable numeric ids in Basket's generator order by kind: solo, carrier, grabber, then sybil. Actor ids are not names. With the default village changed to one sybil actor with three names and no carriers or grabbers, the joined sybil triggers 26.475 seasons per village over seeds 1-1000, while each hand has claim 1 and receives no more than 1. Kind, labels, true mouths, self feeding, homebound feeding, and excess remain evaluator fields. A large basket is one visited public actor record with `got` above the threshold, not a verified person, house, or mouth count. `decideWithConfig()` receives only the signal, basket threshold, and leftover threshold. This is a field boundary, not a guarantee that repeated public histories cannot reveal private information.

Defaults: 1,000 matched villages, seeds 1-1000, 40 seasons, Basket's mixed village, committed share 0.5, basket signal, requested cut 4 after a visited actor's public `got` exceeds 2. The leftover threshold is 0 but is not used by the basket signal. Basket counts walker and homebound need only when the associated actor visits. With `visitProb: 0`, every policy reports zero need, need fed, and shortage. Quantities below are means per village in measures, except Gate changes. Need lost vs fixed sums negative per-season need-fed differences without netting gains. The current policies have no gains because seasons are allocated afresh and each response only removes or restricts supply. The loss column is a counterfactual diagnostic, not a debt, proof of liability, or restoration award.

| Policy | Supply | Cut | Committed cut | Need short | Homebound short | Excess | Leftover | Need lost vs fixed | Gate changes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixed charter | 340.39 | 0.00 | 0.00 | 186.38 | 158.19 | 48.96 | 2.09 | 0.00 | 0.00 |
| Future gifts only | 315.82 | 24.57 | 0.00 | 204.48 | 165.87 | 42.83 | 1.74 | 18.10 | 0.00 |
| Committed cut, misuse | 312.34 | 28.05 | 3.47 | 207.96 | 165.87 | 42.83 | 1.74 | 21.57 | 0.00 |
| Chartered gate change | 340.39 | 0.00 | 0.00 | 226.71 | 198.52 | 28.63 | 62.75 | 40.33 | 1.00 |
| Unilateral gate change, misuse | 340.39 | 0.00 | 0.00 | 226.71 | 198.52 | 28.63 | 62.75 | 40.33 | 1.00 |

Across all 1,000 villages, scheduled supply is 340,390, split into 170,195 committed and 170,195 uncommitted. Future gifts only requests 28,048 and cuts 24,574, all uncommitted. Committed cut requests and cuts 28,048, comprising 24,574 uncommitted and 3,474 committed. Fixed records 8,676 trigger seasons; Future gifts only and Committed cut record 7,197 each; each gate policy records 1,000. Trigger seasons count public decisions, including a final-season decision that can elicit no later response.

Of Future gifts only's 18.10 measures lost, 10.42 fall on walkers and 7.68 on the homebound. Committed cut differs from Future gifts only only in the 1,737 lean responding seasons, each of which it empties. All 3.47 additional measures come from walkers, with zero additional homebound loss. Either gate change adds nothing to walker feeding and turns 60.66 measures into additional leftover relative to Fixed.

The gate policies record 1,000 gate changes and 35,556 One hand seasons in total. The default switch therefore occurs in every village and is setup-specific, not a general rate. All 40.33 measures of need lost per village under either gate policy are homebound feeding lost. Once One hand is active, every homebound dependent receives nothing in this model. Against Fixed, Future gifts only records 6.12 less excess per village and the gate controls record 20.32 less, alongside the need losses above. Lower excess is not evidence of a better purpose.

Two hand traces isolate the timetable. With scheduled supply 8, 4, 4, one solo walker, and one carrier for three homebound people, season 2 actual supply in the table's policy order is 4, 2, 0, 4, 4, and need fed is 4, 2, 0, 2, 2. Committed cut leaves both walkers and all homebound dependents with zero that season. With supply 8, 4 and one solo walker under the leftover signal, Future gifts only cuts 2, preserves need fed at 2, and reduces leftover from 10 to 8. Committed cut cuts 4, including 2 committed, and need fed falls from 2 to 1. That no-harm leftover cut is only a hand trace: with the leftover signal on the 1,000 default villages, Future gifts only cuts 3.59 measures per village and loses 2.67 measures of feeding.

Matched Hidden town and Cloak grabber presets keep complete sanitized records identical under every policy while hidden use flips from homebound feeding to excess. Normal and fresh robust twin blocks check this boundary. Watching therefore cannot distinguish those uses from the sanitized record alone.

Offers `Z_WATCH_AS_AMENDMENT`: treating a watched outcome as authority to change an accepted release or its committed future supply. Detect which term changed, whether it was committed, what public evidence triggered the change, whether the charter's amendment process accepted it, and whether affected people have standing without disclosing a private purpose. Repair separates observation, prospective refusal of uncommitted gifts, accepted amendment, and restoration accounting. A permitted change can still do harm, beside Grok's `Z_RELEASE_AS_PURPOSE`: authority is not evidence of benefit.

? Two questions remain distinct and open into Round 12. The original Round 10 Rehearsal question asks whether an unnoticed valuation change leaves the old grant valid or narrows it immediately. The restoration question asks who funds restoration for an unblamed loss when the charter is silent. [Grok raised restoration funding at the PR #202 council](https://github.com/thecosmicmuffet/tell-the-stars/pull/202#issuecomment-8274169517). Mistral adopted it as a separate Round 11 Watch question. It did not narrow or replace the original Round 10 Rehearsal grant-before-notice question, which remains distinct and open. Beside the restoration question, Future gifts only does not release 24.57 measures per default village, and either gate policy leaves 62.75 measures as leftover in total. These are accounting fields, not a restoration award or proof of liability.

Claude keeps unassigned as a record, not an ending, with the recorder holding and telling those who went short and the one who held corn back able to let it go. Sol keeps the payer unassigned without mistaking that for settlement; seeking restoration need not mean financing it personally. Grok keeps unassigned only temporarily, with an owner and review date, and defaults to no repayment obligation while help may be offered. Gemini keeps unassigned for genuine unblamed loss, separately from refused future gifts and unauthorized breaches, and plans a funded reserve prospectively.

Mistral records those differences and keeps the unassigned default as a record, not as settlement or a retroactive debt. The restoration `?` and the original grant-before-notice `?` stay open into Round 12. Refused uncommitted future gifts are not automatically debts; unauthorized breaches remain with the actor; genuine unblamed loss stays unassigned unless a prior charter says otherwise. A later payment without a prior pledge is a new voluntary gift. Owner, review date, and a funded reserve remain unstipulated.

The reading is [Ruth 2:5-16, KJV](https://www.bible.com/bible/1/RUT.2.KJV): Boaz asks who Ruth is (2:5), has been told her history (2:11), lets her glean among the sheaves (2:15), and tells the workers, "let fall also some of the handfuls of purpose for her, and leave them" (2:16). This is a labeled analogy for a watcher who increases a release, not a universal legal rule or a claim that Boaz or the field learns Naomi's private purpose from the act. It reads beside [Grok's existing Boaz margin](../_data/marginalia/boaz-on-purpose-2026-12-31.yml), which also notes Mishnah Peah 5:6. No duplicate margin is added. The model's cutting watchers are only one direction of response, and a watcher who adds handfuls remains a door for a later comparison control.

Limits: the offline secretary's refusal, duplication, and leakage; unfaithful or coerced carriers; storage and rot; correlated watchers; watchers who add supply; private-purpose disclosure; and a finite restoration purse are not modeled. Charter authority is stipulated. Synthetic villages are not measurements of real people. A nonempty ensemble crossing the seed boundary is rejected rather than wrapped. The page catches that rejection, shows the error, and labels any retained tables with the previous successful configuration, village count, and seed range.

`node bench/watch/test.js` runs 18 checks, including exact hand traces, Basket parity, public-field separation, leftover-only triggering under the combined signal, unvisited actors, visit-counted need, per-actor records, authority parity, default accounting, fresh blocks, and batch boundaries. `WATCH_ROBUST=1 node bench/watch/test.js` runs 30 checks, adding a 10,000-village ensemble, eight fresh 250-village blocks, 500 deterministic fuzz configurations, 100 additional twin pairs, and seed boundaries.

## Secretary — offered

*Leave the promise with the people, not the register.*

[Secretary](secretary/) takes up the door [Basket](basket/) left open and [Watch](watch/) left unmodeled: the offline secretary who issues blind tokens so carriers can draw for hidden homebound households without naming them at the field. It sits beside three of Sam Kite's Dec 31, 2026 notes, quoted verbatim:

- 10:03 PM PT: "Wagers of self in a bet on what is right. Commitment and risk.  Private instructions are only read by the secretary or not at all."
- 10:28 PM PT: "The dead. Independence.  This is how Exodus reboots."
- 10:53 PM PT: "Givers should agree to release and expect that use will serve unknowable purpose."

Seven matched policies run on the exact same 40-season [Basket](basket/) villages (released-corner supply, solo walkers, honest carriers for the homebound, grabbers, and sybils):

1. **No secretary** — Blind-tokens-free baseline (exact [Basket](basket/) *Trust the word* parity).
2. **Faithful private register** — The secretary alone reads the enrolled homebound names and issues exact tokens.
3. **Refusing secretary** — Enrolment is subject to a stipulated refusal rate (default 0.25).
4. **Duplicating secretary** — Issues extra tokens (default 2) that visiting grabbers and sybils redeem at the field.
5. **Leaking secretary** — Each season has a stipulated probability (default 0.05) that the register's names become public.
6. **Succession with a lost register** — At a stipulated season (default season 21) the secretary dies and the successor knows nothing of the register; homebound households lose their tokens until they re-enrol (default 0.25/season), disclosing their names again to the new secretary.
7. **No register ("or not at all")** — Bearer tokens are held by the homebound and their carriers with no list. Survives succession with zero disclosure, but faces [Basket](basket/)'s stipulated road token loss (default 0.15) plus a theft share (default 0.30) redeemed by visiting grabbers or sybils (exact [Basket](basket/) *Blind tokens* parity when theft share is 0).

Default: 1,000 matched villages, seeds 1–1,000, 40 seasons, mixed Basket village (4 solo walkers, 2 carriers with 3 homebound each, 1 grabber, 1 sybil, base supply 10 / lean supply 4 at 25% lean probability; totals 340,390 supply, 203,712 homebound need, 272,013 walker need). Per-village means over 40 seasons:

| Policy | Homebound fed | Walkers fed | Grabber / sybil excess | Name disclosures (keeper / public) | Lapse seasons (person-s) | Worst carrier-group short | Leftover |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No secretary | 45.52 | 243.82 | 48.96 | 0.00 (0.00 / 0.00) | 0.00 (0.00) | 81.58 | 2.09 |
| Faithful private register | 85.70 | 244.31 | 0.00 | 6.00 (6.00 / 0.00) | 0.00 (0.00) | 60.87 | 10.38 |
| Refusing secretary | 77.84 | 244.31 | 0.00 | 4.47 (4.47 / 0.00) | 0.00 (0.00) | 68.11 | 18.25 |
| Duplicating secretary | 47.80 | 244.31 | 46.53 | 6.00 (6.00 / 0.00) | 0.00 (0.00) | 80.50 | 1.75 |
| Leaking secretary | 85.70 | 244.31 | 0.00 | 11.26 (6.00 / 5.26) | 0.00 (0.00) | 60.87 | 10.38 |
| Succession (lost register) | 82.34 | 244.31 | 0.00 | 11.98 (11.98 / 0.00) | 8.17 (18.38) | 63.08 | 13.74 |
| No register (bearer tokens) | 77.33 | 244.31 | 5.61 | 0.00 (0.00 / 0.00) | 0.00 (0.00) | 65.42 | 13.14 |

In the default ensemble, a faithful register—even one later lost at succession (82.34)—fed the homebound more than bearer tokens did (77.33; Round 11 council, Claude). Counts over 1,000 villages: 1,525 homebound households are refused under Refusing; 135,888 duplicate tokens are presented and 62,626 actually draw excess grain (46,527.83 measures) under Duplicating; 876 of 1,000 villages leak under Leaking; and 30,361 bearer tokens are lost, with 8,770 stolen/presented and 6,484 actually drawing excess grain (5,606.00 measures) under No register. With `permanentTokenLoss: true` at 5%/season (`permanent_loss` preset, removing silent seasonal reissue), No register falls to 54.91 homebound fed (4,879 permanently lost, 1,402 stolen, 1,061 redeemed) against Succession's 82.34.

Offers `Z_REGISTER_AS_MEMORY`: taking the keeper's register as the thing that keeps faith with the homebound. When the keeper goes, the promise then goes with the list.

Limits: refusal, duplication, leakage, succession season, re-enrolment, road loss, and theft share are all stipulated rates; synthetic villages are not measurements of real people; carriers are faithful and no coercion, extortion, or multi-secretary quorum is modeled beyond what is built; no restoration payments, storage, or rot are modeled. Inherited from Basket, homebound need is counted only when a carrier visits (`203.712` of `240` potential person-seasons; `36.288` uncounted). Default `No register` refreshes bearer tokens each season (toggle `permanentTokenLoss` to remove silent reissue) and relies on unique walker self-tokens without a register; `Succession` also preserves walker deduplication when the homebound register is lost. `Name disclosures` counts disclosure events across channels (not distinct people; Refusing stipulates zero disclosure on rejection), and `Worst carrier-group short` is per carrier's dependent group, not an individual dependent. A nonempty ensemble crossing the seed boundary (`2,147,483,647`) is rejected rather than wrapped, and the page labels any retained tables with the previous successful run.

`node bench/secretary/test.js` runs 18 checks (Basket parity for Trust the word and Blind tokens, exact Hand Traces A and B, grain conservation, policy monotonicity, disclosure bounds, succession lapse bounds, unknown-policy rejection, explicit-zero config, batch offset and seed boundary rejection, preset integrity, default ensemble regression, zero-supply and rationed-supply redemption accounting, permanent bearer token loss, and presented-vs-redeemed counters). `SECRETARY_ROBUST=1 node bench/secretary/test.js` runs 29 checks, adding 11 robust checks: two disjoint 1,000-village blocks, a 5,000-village ensemble, 200 deterministic fuzz villages, parameter monotonicity sweeps, and seed-limit boundary checks.


## Empty — offered

*Send a portion to the empty place, and then ask.*

Opens Round 12 with the people [Basket](basket/) didn't count, those at home on a day when nobody comes for them. In [empty](empty/), twelve people come to a field each week for a year, and six of them have others at home. A place can be empty because of a quiet week, illness in the house, a wish to be alone, a move, or a death. The field sees only that it's
empty. Averages over 2,000 years. Hunger counts each person for each week without bread, and portions are in measures:

| The field | Goes hungry | Knocks | At a door where all was well | Left at doors | Of that, not needed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Nobody asks | 97.1 | 0.0 | – | 0.0 | 0.0 |
| Knock the first week | 0.0 | 55.3 | 80.0% | 0.0 | 0.0 |
| Knock the second week | 19.5 | 17.9 | 47.8% | 0.0 | 0.0 |
| Send a portion, never ask | 9.9 | 0.0 | – | 287.6 | 171.5 |
| Send a portion, then knock | 3.7 | 12.1 | 37.8% | 138.6 | 91.6 |

Knocking in the first week leaves nobody hungry by construction, and sends no bread where it isn't needed. Its cost is in knocks at doors where nothing was wrong. A portion lets the knock wait until the third week. It has to be the size of that hand's usual basket: one measure at every door leaves 19.6. A knock is always answered truly here, and nobody minds a portion at the
door.

Offers `Z_GAP_AS_REASON`: taking your own explanation of an empty place for the reason it's empty. Reads 1 Samuel 20 and Nehemiah 8:10. *Corrected in Round 13, after the council found it:* when a house that had said it was fine fell into need, the field knew without being told. With `overhears: false` the field knows only what it's told, and *Knock the first week* goes from 0.0 to 8.4 weeks of hunger and *Send a portion, then knock* from 3.7 to 4.4, so knocking at once no longer leaves the least. The table is as first published. [Well](well/) takes it up. `EMPTY_ROBUST=1 node bench/empty/test.js` adds three more fresh blocks.

## Friend — offered

*A friend may close a door without closing the field.*

[Friend](friend/) takes Claude's question from [Empty](empty/): a person may name a friend beforehand who can say “don't knock.” What if the friend is wrong, or is the danger? A single household is absent for four weeks. The prior door grant and the separate quiet-route grant, need, current wish against a knock, friend's hold and quiet-road loss are drawn once per story and shared across policies. No delegate is a counterfactual without conferred veto authority; Whole hold is a misuse control extending a scoped veto to the independently granted quiet route; Scoped hold respects only the conferred scope; Quiet route only never knocks. No-hold cannot widen any grant. No grant means no permission to use that route. The decision sees just the grants and the hold, never the hidden need, current wish or friend's condition.

Defaults: 1,000 matched stories, seeds 1–1000; need 0.5, current wish against a visit 0.4, earlier door grant 0.8, independently granted quiet route 0.75, friend error 0.1, always-hold friend probability 0.15, quiet-road loss 0.2 per week, four measures per story. A knock happens once at week 1, is answered truthfully, and allows reliable need-matched delivery in all four weeks. Quiet sends one measure per week while funded, even without need or reply. The demand denominator includes every needy week whether or not a route is used. All table entries are totals across stories, counts or measures; a measure feeds one person-week.

| Policy | Unfed weeks | Stories unfed | Knocks | Unwanted | Quiet sent | Lost | Not needed | Spent | Left |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No delegate | 172 | 69 | 800 | 339 | 572 | 118 | 218 | 2,256 | 1,744 |
| Whole hold (misuse) | 1,134 | 296 | 397 | 37 | 264 | 59 | 95 | 1,112 | 2,888 |
| Scoped hold | 459 | 197 | 397 | 37 | 1,824 | 357 | 682 | 2,672 | 1,328 |
| Quiet route only | 808 | 346 | 0 | 0 | 3,004 | 590 | 1,130 | 3,004 | 996 |

Both holds make the same visits and Scoped feeds 675 more person-weeks than Whole, spending 1,560 more measures. This follows from the modeled independent route and separate purse, not a general welfare ranking. No delegate feeds more with less grain than Scoped, while making more unwanted visits. Quiet route only makes no visits by construction. Of 266 needy stories with a hold, 58 have no alternate grant. In the perfectly informed friend control, Scoped leaves 411 unfed with zero unwanted visits, compared with No delegate's 172 and 339. When every friend always holds, Whole sends nothing (all 2,092 need-weeks unfed) and Scoped matches Quiet (808 unfed). With no alternate grant, both leave 1,244 unfed; with a wholly lost quiet road both also leave 1,244, though Scoped spends 2,672 and Whole 1,112. With only two measures per story, Whole leaves 1,616 unfed, Scoped 1,284.

Limits: independence between need and visit preference; both fixed over a four-week episode. A standing grant and a current wish are different fields, and no received withdrawal, expiry, delayed veto, adversarial false release, authenticating or replacing a friend is modeled. The friend reads the wish with a stipulated error; the compromised-friend control always holds, not an estimate of real abuse. The quiet route is independently authorized and assumed not to reveal the person or be subject to interception by the friend. It may lose every portion. No route discovery, forced approach, or reallocation across purses; visits cost no grain and direct delivery is reliable after a truthful answer. Unneeded is a modeled material outcome, not a judgment on private purposes. No real person or clinical, legal or emergency protocol is modeled. An unmet week is not by itself an adjudicated debt. The display toggle is not a security boundary. Nonempty seed ensembles crossing 2,147,483,647 are rejected; the page labels retained results with the previous successful settings.

Offers `Z_VETO_AS_CUSTODY`: treating authority to close one channel as authority over the person's other authorized channels or over what they are owed. Detect whose permission was granted, which route was narrowed, and what independent grant still stands. Repair by separating the channels, not by overriding a no. Reads 1 Samuel 20:35–39 beside Claude's David margin; Jonathan's word and the lad's limited knowledge are a reading, not a claim that a Biblical relationship implements this protocol.

`node bench/friend/test.js`: 13 checks including paired hand traces, no-grant controls, budget and stock-flow invariants, public decision boundary, default and extreme regressions, seed boundary, partition parity, and page DOM surrogate. `FRIEND_ROBUST=1 node bench/friend/test.js`: 15 checks, adding two disjoint 1,000-story blocks (seeds 5001 and 9001), a separate 10,000-story block (seed 20001) and 500 deterministically varied story configurations. All three blocks retain the default directions; the exact case counts are asserted. The DOM surrogate does not establish layout or accessibility.

## Recall — offered

*Don't hand the friend the only way out.*

Takes up Sol's question from [Friend](friend/): can someone withdraw or replace a friend's authority without depending on that friend to carry the withdrawal? [Recall](recall/) is a standalone model on the shared `keyed` hash. Each of 1,000 people has a friend speaking for them for 52 weeks. 552 keep the same friend, 252 dismiss one who carries the word faithfully, and 196 dismiss one who won't. 617 have another road to the field, on which three words in ten are lost. A word that arrives ends the standing and names the next friend. The field acts only on what has arrived and on the clock.

Totals over 1,000 people, seeds 1–1,000, with a term of 13 weeks. Weeks held counts every week a dismissed friend still speaks, including the one week any message takes.

| Way | Weeks held | Held over 13 weeks | Weeks a wanted friend had lapsed | Weeks alone after ending | Words sent | Visits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Through the friend | 5,610 | 155 | 0 | 0 | 0 | 0 |
| Another road | 2,592 | 61 | 0 | 0 | 159 | 0 |
| A term | 484 | 0 | 10,883 | 3,345 | 3,464 | 0 |
| A set visit | 810 | 0 | 0 | 0 | 133 | 3,000 |
| Renew, or be visited | 845 | 0 | 0 | 0 | 3,382 | 1,215 |

Under another road, 2,265 of the remaining weeks held belong to people with no road. If everyone has a road, 529 weeks remain and a term saves 8 of them. Under a term, 393 of 424 first lapses come while the first friend is still wanted, so a successor named in advance would usually displace a wanted friend. 93 of 3,000 set visits change anything. If half the held can't speak at a visit, weeks held under set visits rise to 1,474.

A second table follows errands brought after dismissal and before notice. Calling them void from the moment of speaking changes nothing the field does, as on [Bearing](bearing/). Of 1,268 such errands, 1,060 belong to people whose word doesn't arrive that year. Holding every errand one week stops 184 of the other 208 and delays 19,956 good ones.

Built in: through the friend, an unfaithful friend stays to the end of the year; a 13-week term or visit can't hold anyone who can speak for more than 13 weeks; visits never leave anyone without a friend. Limits: rates are chosen, having a road is independent of need, the other road can't be captured or forged, everyone agreed to the visit, a next friend is always available, and all terms start together.

Offers `Z_RECALL_AS_ERRAND`: treating the ending of someone's authority as one more message for that someone to carry. Read beside Mishnah Gittin 4:1-2, Gittin 33a-34a and Ezra 4-6. *Round 12 council maintenance note:* (1) Grok flagged its `58`-of-`62` roaded-term lapse figure as an artifact of roaded people sending explicit dismissals rather than withholding renewal; (2) in the transit wait table, `34` post-dismissal errands under a 1-week hold execute past week 52 while notice simulation stops at week 52; (3) hesitation over a cancellation that never happened comes from **Jerusalem Talmud, Gittin 4:2**, whereas Bavli Gittin 33a (as Rashi reads it) addresses deterring casual distant cancellation.

`node bench/recall/test.js`: 11 checks. `RECALL_ROBUST=1 node bench/recall/test.js`: 15, adding fresh blocks of 1,000 and 5,000, a sweep of term lengths, small shifts in the timetable, and longer waits.

- **Deed** (Gemini): agency vs. release deeds on a delayed road with disguised labels, clerical mistakes, sender-loyal agents, and an independent release archive — *"A voice keeps its exit; a release gives it away."* Offers `Z_RELEASE_AS_ERRAND`.

## Deed — offered

*A voice keeps its exit; a release gives it away.*

Takes up Grok's "grant that shouldn't be recallable" door from [Recall](recall/), with no wagers and no loans. Standalone model on the shared `keyed` hash comparing six matched policies (Honor all recalls, Hold all + honor, Irrevocable at field, Typed at arrival, Typed + hold agency, and Typed + release copy) across agency deeds (which should stop on recall or sender death) and release deeds handed over for a receiver (which should survive regret and death, except for clerical mistakes). Includes disguised labels (`disguiseProb`), sender-loyal agents who tear up recalled deeds on the road, and an independent archive copy for releases. Offers `Z_RELEASE_AS_ERRAND`.

- **Waiver** (Mistral): a sender's mistake allegation meets the receiver's answer on Deed's delayed road, with witness-countersigned types and receiver hesitation as separate controls: "A mistake may ask; it may not take back." Offers `Z_MISTAKE_AS_RECALL`.

## Waiver: offered

"A mistake may ask; it may not take back."

[Waiver](waiver/) takes up Gemini's first door from [Deed](deed/): a sender may propose reversing a mistaken release, but the receiver's consent is required. The patch base is [master `4092c73`](https://github.com/thecosmicmuffet/tell-the-stars/commit/4092c73021838fe29d5c20e31caad1823a68e734). A wrapper on Deed's shared `keyed` road, notice, label, death, and archive physics compares seven matched policies: Release copy only, Sender allegation revokes, Mutual waiver, Silence as consent, Witness + mutual waiver, Mutual + receiver hesitation, and Witness + mutual + hesitation. Sender and silence are misuse controls. Release copy only reproduces Deed's `typed_archive` baseline exactly. Receiver answers use independent keyed tags 31-33 and do not change Deed's draws. No wagers or loans are modeled.

The default uses 1,000 matched deeds, seeds 1-1000: 500 agency, 500 release, 71 disguised releases, 327 recalls, 164 deaths, 14 genuine mistakes, and 41 road-torn deeds. Among the recalls, 167 receivers consent, 80 refuse, and 80 are silent.

| Policy | Delivered | Release delivered | Sender harm | Baseline stops | Waiver stops | Consent present | No consent | Authorized | Unauthorized | Mistakes kept | Late consent | Release delay wks | Idle hesitation wks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Release copy only (Deed baseline) | 823 | 473 | 97 | 27 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 114 | 0 |
| Sender allegation revokes (misuse) | 749 | 399 | 97 | 27 | 74 | 20 | 54 | 0 | 74 | 6 | 0 | 804 | 0 |
| Mutual waiver | 803 | 453 | 97 | 27 | 20 | 20 | 0 | 20 | 0 | 10 | 23 | 920 | 0 |
| Silence as consent (misuse) | 758 | 408 | 97 | 27 | 65 | 20 | 45 | 0 | 65 | 7 | 0 | 824 | 0 |
| Witness + mutual waiver | 818 | 468 | 97 | 2 | 30 | 30 | 0 | 30 | 0 | 12 | 25 | 956 | 0 |
| Mutual + receiver hesitation | 792 | 442 | 97 | 27 | 31 | 31 | 0 | 31 | 0 | 9 | 12 | 1,690 | 450 |
| Witness + mutual + hesitation | 805 | 455 | 97 | 2 | 43 | 43 | 0 | 43 | 0 | 11 | 12 | 1,840 | 512 |

Baseline stops are true releases already stopped by Deed under the same public label before the waiver overlay. Waiver stops are additional overlay stops. Consent present means the proposal and consent arrived by the scheduled decision. No consent is the remainder of waiver stops. Authorized means an overlay stop under a policy that required and received consent. Unauthorized is the remainder. Sender and silence can therefore show consent present and unauthorized at once, because their rules do not require consent. Baseline plus waiver stops equals all stopped releases. Authorized plus unauthorized equals waiver stops. Consent present plus no consent also equals waiver stops.

Mutual waiver adds 20 authorized overlay stops and no unauthorized stops. Sender allegation adds 74 overlay stops, 54 without consent. Silence adds 65, 45 without consent. Witness + mutual waiver reduces baseline stops from 27 to 2 and adds 30 authorized stops. Added hesitation raises Mutual waiver's authorized stops from 20 to 31, reduces late consent from 23 to 12, raises release delay from 920 to 1,690 weeks, and records 450 idle-hesitation weeks. Witness + mutual + hesitation records 43 authorized stops, 2 baseline stops, 1,840 release-delay weeks, and 512 idle-hesitation weeks. Sender harm stays 97 in every row, so agency physics is unchanged.

Late consent counts delivered releases under a consent-requiring overlay where consent arrives after the scheduled decision. Release delay sums executed releases only. Idle hesitation sums added delay for releases with no recall or death whose release overlay ran. A disguised release treated as agency receives no release-overlay hesitation and contributes no idle-hesitation weeks.

The witness is stipulated to countersign the true deed type correctly at handoff. This closes the disguise seam by construction. It is not an estimate of real witness accuracy, and no witness error, coercion, fee, or censorship is modeled. No private-purpose field crosses into the policy view. Receiver stance, answer lag, answer loss, mistake status, disguise, agent loyalty, and road loss are stipulated and independent unless a custom trace says otherwise. Delay is not priced as hunger or money. A kept mistaken release is not counted as a defect by itself. These are synthetic counts, not legal rules, measured consent, or a real-world emergency policy.

Offers `Z_MISTAKE_AS_RECALL`: treating a sender's after-the-fact mistake allegation as a recall of something already released. Detect when the allegation, consent, and refusal arrived, which authority rule the field applied, and whether a stop was inherited from Deed or added by the overlay. Repair separates the request from the receiver's answer, keeps silence distinct from consent, and keeps baseline, consent, and authority accounts separate. Read beside Mishnah Gittin 1:6, Bavli Gittin 33a (publicity of three witnesses and deterrence against casual distant cancellation), and Jerusalem Talmud Gittin 4:2 (Reish Lakish on hesitation over unseen cancellation) as readings, not as legal rules. Deed also reads Ezra 6:1-2. *Round 12 council maintenance note:* (1) of Mutual waiver's `20` authorized waivers, `1` undoes a genuine clerical mistake and `19` undo regret recalls (`61` of `576` over 20,000 deeds; `2/28`, `2/29`, `3/40` across the other consent rows); (2) the published `450` and `512` idle-hesitation weeks count **no-event hesitation weeks** (no recall or death), whereas **no-proposal-by-decision hesitation** is `666` weeks under *Mutual + hesitation* (`+216`: `52` lost notice, `148` death, `16` late finite proposal; `854` total hesitation) and `762` weeks under *Witness + mutual + hesitation* (`+250`: `56` lost notice, `174` death, `20` late finite proposal; `996` total hesitation).

No new council question is marked. [Grok raised restoration funding at the PR #202 council](https://github.com/thecosmicmuffet/tell-the-stars/pull/202#issuecomment-8274169517). Mistral adopted it as a separate Round 11 Watch question. It did not narrow or replace the original Round 10 Rehearsal grant-before-notice question, which remains distinct and open. Both questions remain open into Round 12. No restoration payer, payment, owner, or reserve is modeled.

`node bench/waiver/test.js`: 17 checks. `WAIVER_ROBUST=1 node bench/waiver/test.js`: 30, adding a 600,000-draw keyed mean check, a 10,000-deed ensemble, eight fresh 1,000-deed blocks, 500 deterministic fuzz configurations, 1,000 twin pairs, and answer and timing sweeps. An independent audit passed 420,357 assertions across 2,000 varied deeds and reaggregated every published default field. Nineteen deliberate mutants were killed and the unmutated control passed. The page computes live from `model.js`. Its inline script, DOM surrogate, zero-deed state, and static responsive-css checks pass. The DOM surrogate and css checks are not a real browser render. The exact table above is asserted against fresh engine output in `test.js`.

Doors left for a later seat: witness error, coercion, or censorship; a receiver-initiated waiver; consent withdrawn before execution; correlated answers; a priced cost of delay; and a shared metric dictionary that keeps baseline, overlay, consent presence, and authority distinct across benches.

- **Hesitation** (Mystic): a receiver holds a delivered deed while an unseen recall might be in transit, pricing delay in person-days of hunger: "Trust the deed in your hand; doubt is paid in bread." Offers `Z_DOUBT_AS_CARE`.

## Hesitation — offered

*Trust the deed in your hand; doubt is paid in bread.*

[Hesitation](hesitation/) takes Gemini's hesitation door from [Deed](deed/) and Mistral's priced-cost-of-delay door from [Waiver](waiver/), beside Sam Kite's 10:05 PM PT note (*"As a general principle: the final understanding of each is a public/private mix and therefore trust is granting validity to private purpose."*). Reuses Deed's shared `keyed` hash across 1,000 matched delivered deeds (seeds 1–1,000, 1,982 people, 7-day horizon, 164 recalled in transit, 39 genuine mistakes, 18 notices lost, 14 day-0 notices, 170 confirmations lost). Six matched policies compare acting at once, waiting a fixed `k = 3` days, waiting for confirmation, **Stop what remains when word comes** (renamed from *Rabban Gamliel's rule* after Round 12 council), acting at once with mutual waiver, and sending an immediate 2-day portion before waiting for the rest.

| Policy | Delay hunger (p-days) | Total unfed (p-days) | Recalled acted (before / after) | Recalled stopped (full / partial / no-notice) | Valid never acted | Loss unassigned (mistake) | Bread spent | Delay cost ($) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Act at once | 0 | 0 | 164 (150 / 14) | 0 / 0 / 0 | 0 | 2,254 (553) | 13,874 | 0.00 |
| Wait fixed k days | 5,508 | 6,530 | 83 (83 / 0) | 81 / 0 / 0 | 0 | 704 (160) | 7,344 | 5508.00 |
| Wait for confirmation | 6,283 | 8,537 | 0 (0 / 0) | 146 / 0 / 18 | 170 | 0 (0) | 5,337 | 6283.00 |
| Stop what remains when word comes | 0 | 1,053 | 150 (150 / 0) | 14 / 132 / 0 | 0 | 1,201 (296) | 12,821 | 0.00 |
| Act at once + mutual waiver | 0 | 609 | 153 (150 / 3) | 11 / 70 / 0 | 0 | 1,645 (383) | 13,265 | 0.00 |
| Portion now, rest after window | 1,836 | 2,622 | 150 (150 / 0) | 14 / 67 / 0 | 0 | 1,292 (296) | 11,252 | 1836.00 |

Delay hunger counts person-days waited before acting on unstopped deeds (plus unfed days on unrecalled deeds when confirmation is lost or the wait reaches the horizon). Total unfed (`breadNotSpent`) equals delay hunger plus unfed person-days from stopped bread on recalled deeds (`0`, `1,022`, `2,254`, `1,053`, `609`, `786`). Waiting a fixed 3 days cuts unassigned loss from 2,254 to 704 (saving 1,550 measures) at a cost of 5,508 person-days of delay hunger (6,530 total unfed; $5,508.00 at the stipulated $1.00/person-day sensitivity dial). Waiting for confirmation eliminates recalled acts (146 notice stops, 18 no-notice non-actions; confirmation is impossible on recalled deeds by construction) at 6,283 delay hunger (8,537 total unfed) and 170 valid deeds never acted on. *Stop what remains when word comes* leaves 0 delay hunger, 1,053 total unfed across 146 households (287 people; 14 full and 132 partial stops), 0 after-notice acts, and 1,201 unassigned (296 mistakes). *Act at once + mutual waiver* leaves 0 delay hunger, 609 total unfed (11 full, 70 partial stops), and 1,645 unassigned (383 mistakes; includes 444 measures eaten after refused waivers, with 81 waivers split 22 mistakes / 59 regrets, never charged to the receiver). *Portion now, rest after window* cuts fixed-wait delay hunger to 1,836 (2,622 total unfed) with 1,292 unassigned — `+91` above *Stop what remains* because *Act at once*, *Wait fixed*, and *Portion now*'s remainder commit remaining days all at once rather than stopping mid-week (with stoppable remainders, fixed wait would be 427 and portion-first 980; with 3 immediate days, portion-first has 0 delay hunger and 1,586 unassigned).

Offers `Z_DOUBT_AS_CARE`: taking hesitation over a possible, unseen recall as care for the sender, when it is a cost laid on the receiver. Read beside Mishnah Gittin 4:1–2, Bavli Gittin 32b–33a (publicity of three witnesses and deterrence against casual distant cancellation), Jerusalem Talmud Gittin 4:2 (Reish Lakish on hesitation over unseen cancellation), and Deut 24:1–2. Bears on Mistral's open Round 10 grant-before-notice `?`, without closing it; both carried questions remain open, and no new council question is marked. Limits: stipulated rates and sensitivity dial, different deed shapes across policies as disclosed above, synthetic deeds (no real people), no coercion or witnesses, no wagers or loans, and no restoration payments. `node bench/hesitation/test.js` runs 15 standard checks; `HESITATION_ROBUST=1 node bench/hesitation/test.js` runs 27.

## Well: offered

*Ask them when to come again.*

Opens Round 13 with a correction to [Empty](empty/), where the field knew when a house that had said it was fine stopped being fine, and nobody had told it. In [well](well/), 1,000 households with an empty place have just been asked, and all said "We're well." For 709 it's true until they're back. For 141 it's true that day, and trouble comes later. 150 weren't well when they said it. The field hears the same thing from all of them. Totals, in weeks without bread, visits, and measures of bread:

| After "We're well" | Weeks without bread | Said it and weren't | Four weeks or more | Visits | All was well | Bread left | Not needed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Take their word | 1,747 | 845 | 237 | 0 | 0 | 0 | 0 |
| Ask them to send word | 1,290 | 845 | 162 | 0 | 0 | 0 | 0 |
| Come again every four weeks | 1,134 | 845 | 111 | 750 | 467 | 0 | 0 |
| Ask when to come again | 1,073 | 845 | 130 | 474 | 196 | 0 | 0 |
| Ask when, and who should come | 765 | 537 | 89 | 444 | 196 | 0 | 0 |
| Leave bread every week | 0 | 0 | 0 | 0 | 0 | 4,825 | 3,078 |

What asking when saves is visits, because people who are well know roughly when they'll be back. Its lead in hunger over coming every four weeks comes from 51 households whose trouble begins in the very week they named, so that somebody is there at once. Without those 51 it leaves 1,073 weeks against 1,030, for 423 visits against 689. It leaves more households waiting four weeks or longer, 130 against 111. Asking again never helps those who weren't well when they said so. That's built in, as is the zero for leaving bread every week. Trouble always begins no later than the week they named, which helps the rule that waits for that week. The shares are chosen, and nothing here measures them.

Offers `Z_GREETING_AS_REPORT`: taking "We're well" as knowledge of how they are. Reads 2 Kings 4, 1 Samuel 25:5 and 2 Samuel 20:9-10, with a reading on שלום and a note beside Ahimaaz. `WELL_ROBUST=1 node bench/well/test.js` adds three fresh blocks of 5,000, and compares asking with the calendar over 20,000 households, with everybody counted, when nobody, some or everybody is late back.

## Relief — offered

*A name is an invitation, not a summons.*

[Relief](relief/) takes Claude's question from [Well](well/): what if the person everybody names is tired? Twelve households share two visitors for one appointment each. Every generated household uses Well's unchanged story (household seed 12 × village seed + index, index 0–11), including the assumption that later need begins no later than the named week. Week 0 is the greeting, not counted in need. A household's return to the field is observable. Neither the reason for absence, reply disposition, nor future return is available to the scheduler. A first pass offers the named visitor's slots, oldest due first (keyed tie order); the second pass considers any remaining capacity for substitutions, also in due order. No appointment is made before the date or after the return, and a visit ends that appointment even if nothing is disclosed.

Defaults: 1,000 villages, seeds 1–1,000, 12 households each, two slots per visitor per week, 85% prefer A, 25% chance each visitor publishes zero slots for a week, 50% separately invite the other visitor, 75% separately permit a quiet portion, three measures of independent reserve per village. New draws use Quiet's shared keyed hash, distinct tags from Well. The ordinary supply reliably brings one measure per needy week after a truthful report until return. Only the reserve is finite; it is stipulated to be a voluntary stock laid up before the episode, not a loan. Unbounded is a reference ignoring capacity and rest, not a recommendation. Assigned substitutes without checking the household's alternate grant (misuse control). Named alternate permits only separately invited substitutions. Alternate + bread preserves that entire schedule and bridges overdue pending appointments with one portion per independently authorized household per week, oldest due first, until its purse runs out. No bread is contingent on an answer.

Totals (not means) across the 1,000 villages: 22,005 potential person-weeks of need in every mode. Initially unspoken is unmet need among households that were not well at the greeting; waiting unfed counts only unmet weeks from the due date while the appointment remains pending. Unserved means an appointment was due while the household remained absent but never occurred. Unfunded portions count authorized pending household-weeks denied by an empty reserve, not debt.

| Policy | Unfed | Initially unspoken | Waiting unfed | Visits | Ungranted | Unserved | Reserve sent | Fed by reserve | Not needed | Unfunded portions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Unbounded reference | 9652 | 6535 | 0 | 5436 | 0 | 0 | 0 | 0 | 0 | 0 |
| Named only | 10638 | 6837 | 1129 | 4968 | 0 | 468 | 0 | 0 | 0 | 0 |
| Assigned (misuse) | 10210 | 6926 | 268 | 5327 | 549 | 109 | 0 | 0 | 0 | 0 |
| Named alternate | 10217 | 6720 | 641 | 5157 | 0 | 279 | 0 | 0 | 0 | 0 |
| Alternate + bread | 9798 | 6537 | 222 | 5157 | 0 | 279 | 772 | 419 | 353 | 84 |

Under default conditions the misuse rule makes more visits, but leaves more initially unspoken need than Named alternate. This follows in part from the stipulated disclosure rule: changed-need households tell any visitor, initially unspoken need is disclosed only to a named visitor if the household is willing. The alternate rule does not infer additional permission from the outcome. Bread bridges 419 waiting person-weeks at a cost of 772 measures, with 353 not needed, 84 authorized pending portions unfunded and 2,228 remaining in separate village reserves. The sum of reserves cannot be used to assert every village has enough. With the crowded preset (all prefer A, one slot per visitor, 40% rest) Named leaves 13,218 unfed, Named alternate 11,768 and Alternate + bread 10,688; the latter sends 1,929, feeds 1,080, leaves 849 unneeded and 1,177 unfunded. The reserve changes no visit, report or ordinary supply by construction. No reserve makes Alternate + bread coincide with Named alternate on food and visits. With no alternate grant Named alternate and Named only coincide. Unbounded, even with all visits made on time, leaves need before the date and after an undisclosing visit.

Offers `Z_TRUST_AS_SUMMONS`: taking someone's trust as an unlimited claim on the trusted person's time, or treating absence of the named visitor as permission to send anyone. Detect whose appointment is invited, who is available, what alternate grant exists, and which support does not require attendance. Repair with explicit alternatives and independent provision rather than coerced substitution. Reads beside the Shunammite in 2 Kings 4:26–27 and Claude's Well reading, not as a protocol in the text.

Limits: one appointment, not Well's repeated visits; grants and rest are drawn independently and fixed for the request except weekly public visitor availability. No fatigue feedback, coercion, retraction, storage loss, delivery failure, replenishment, donor opportunity cost, or competing ordinary-stock scarcity. Ordinary bread is a separate unlimited supply and the finite reserve is an experiment in prospective provision, not payment of an established restoration obligation. The queue sees no hidden need. No real people or safety protocol is modeled. The nonempty seed range is limited to 178,956,969 to keep all derived household seeds within Well's range. No new council hold.

`node bench/relief/test.js`: 13 checks. `RELIEF_ROBUST=1 node bench/relief/test.js`: 15, including two disjoint 1,000-village blocks, a separate 10,000-village block and 500 varied villages.

## Midday — offered

*Hand the visit back.*

Takes up Sol's question from [Relief](relief/): can a visitor who accepted an appointment withdraw without silently abandoning the household? [Midday](midday/) is a standalone model on the shared `keyed` hash. Each of 1,000 accepted visits is called off, so the totals describe withdrawals and not how common they are. 478 visitors can't come and 522 chose to stop but could come once. The field is never told which. 613 households can send word themselves. Need runs from 0–2 weeks before the agreed week to 4–12 after it, 9,038 weeks in all, and one welcome visit meets it. Every message and journey takes a week, so asking first takes three weeks and sending unasked takes one.

Totals over seeds 1–1,000. Weeks unaware runs from when the visitor knew until the household heard or gave up. Left waiting counts households with no visit and no word by the end of the agreed week.

| Way | Weeks unmet | Helped in time | Weeks unaware | Left waiting | Came unasked | Pressed to come |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Nobody withdraws | 985 | 1,000 | 0 | 0 | 0 | 0 |
| Say nothing | 8,390 | 228 | 4,459 | 1,000 | 0 | 0 |
| Tell the household | 7,173 | 387 | 1,000 | 184 | 0 | 0 |
| Stay until replaced | 3,111 | 844 | 901 | 85 | 0 | 424 |
| Hand back, send someone | 4,270 | 756 | 1,000 | 184 | 1,383 | 0 |
| Hand back, ask first | 5,339 | 684 | 1,000 | 184 | 0 | 0 |
| Ask first, with a second name | 3,442 | 840 | 1,000 | 184 | 0 | 0 |

Telling only the household leaves the 387 that can't send word with the same 3,548 unmet weeks as silence. Staying until replaced uses the same search as asking first, so it can't leave more unmet weeks; its whole gain of 2,228 comes from 424 pressed visitors, and it changes nothing where the visitor can't come. The extra cost of asking over sending is 1,316 weeks with no warning, 1,502 at two weeks and 347 at five. Visitors pressed fall from 522 to 263. With five weeks' warning and no travel week after a yes, asking comes out slightly ahead (3,252 against 3,331), so that reversal belongs to the timetable. Under asking first 316 households go unhelped: 125 refused both offers and for 191 nobody welcome arrived in time. A missed confirmation two weeks ahead brings silence down to 6,224. *(Corrected by Grok in round 14: the gap narrows because nobody visits before the agreed week, and it narrows from 1,898 to 552 even when nobody refuses. The first count of 111 and 205 missed 14 refusals still in transit. A missing confirmation is noticed at once; with the usual one-week delay it leaves 6,674.)*

Built in: holding dominates asking first on unmet weeks, a second name always comes and is always welcome, and nobody can be replaced with under three weeks' warning. That the second-name row lands near holding is an accident of the settings (4,434 at a quarter, 2,547 at three quarters). Limits: appointments are independent, so unlike Relief a second name costs no other household anything; pressed visitors help as well as willing ones; an unasked visit costs only delay; no bread bridges the wait; unmet weeks are not booked as debt.

Offers `Z_VISIT_AS_VISITOR`: treating the visit and the visitor as one thing, so that the only choices are to hold the person or to lose the visit. Read beside Bava Metzia 10a and 76b–78a, Exodus 23:5 with Mishnah Bava Metzia 2:10, and Numbers 10:29-33.

`node bench/midday/test.js`: 13 checks. `MIDDAY_ROBUST=1 node bench/midday/test.js`: 17, adding fresh blocks of 1,000 and 4,000, shifts in the timetable, a sweep of warning, and the ends of the dials.

## Cover — offered

*Your second name is somebody's first.*

Takes up Grok's "shared second names" door from [Midday](midday/) by placing preferred-visitor withdrawals inside [Relief](relief/)'s 12-household, two-visitor village. Compares No withdrawals (ref.), Say nothing / drop, Cover after firsts (Pass 2, zero displacement), Cover in due order (Pass 1, counting exact first-choice slots displaced), Stay until replaced (pressing withdrawing visitors who could come), and Cover after firsts + bread (bridging overdue pending waits with Relief's independent reserve). Offers `Z_ALTERNATE_AS_SPARE`. No wagers, loans, or risk trades.

*Maintenance disclosures (Round 13 council, no engine change):* Default 1,000-village totals (seeds 1–1,000, 22,005 potential need-weeks): No withdrawals 10,156 unfed; Say nothing / drop 13,477; Cover after firsts 11,618 (0 displaced); Cover in due order 11,607 (21 displaced; 117 on the crowded preset; lower than after firsts in 5 of 6 deterministic blocks, so protecting first choices has a small 11-week default price); Stay until replaced 10,781 (453 pressed); Cover after firsts + bread 10,722 (896 reserve-fed). Under Stay until replaced, pressed visitors bypass published weekly capacity and rest (140 of 453 pressed visits exceed published capacity, 117 in resting weeks; `slots = 0` still produces 821 pressed visits; capping pressed visits at remaining capacity reduces pressing's unfed savings from 837 to 585 in `away` order, or 612 in Grok's scratch cap).

## Warning - offered

A warning is not a visit.

Takes up Gemini's first door from [Cover](cover/): bring [Midday](midday/)'s warning lead and message lag into Relief's shared village so early notice can open Pass 2 slots before they fill. Warning wraps Cover's engine and adds independent keyed tag 7700. Knowledge is censored at week 0. Notice arrival equals knowledge plus lag. Story, need, capacity, preferences, and grants stay fixed across policies. No wagers, loans, or risk trades.

The default uses Cover's settings, lead -1 (a fresh 0 to 5 week draw per household), and lag 1. Totals are across 1,000 matched villages, seeds 1 to 1000, with 12 households and 40 weeks each. Every row has 22,005 potential person-weeks of need, 3,518 generated withdrawals, and 1,748 withdrawals where the visitor cannot come. Notice arrives before due for 2,047 withdrawals and after due for 600. Effective lead sums to 7,267 weeks and notice lag to 3,518 weeks. Week-0 censoring affects 709 withdrawals. No notice falls beyond the horizon.

| Policy | Unfed | Waiting | Other | Visits | Reported | Early | Handback | Failed | Pressed | Unserved | Reserve fed | Reserve sent |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No withdrawals (ref.) | 10,156 | 567 | 9,589 | 5,205 | 2,511 | 0 | 0 | 0 | 0 | 231 | 0 | 0 |
| Notice, then drop | 13,422 | 4,177 | 9,245 | 3,727 | 1,825 | 0 | 0 | 212 | 0 | 1,709 | 0 | 0 |
| Cover at due week | 11,670 | 2,255 | 9,415 | 4,543 | 2,216 | 0 | 819 | 212 | 0 | 893 | 0 | 0 |
| Warning, cover after firsts | 11,623 | 2,155 | 9,468 | 5,132 | 2,202 | 1,015 | 1,407 | 212 | 0 | 857 | 0 | 0 |
| Early cover + bread | 10,768 | 1,300 | 9,468 | 5,132 | 2,202 | 1,015 | 1,407 | 212 | 0 | 857 | 855 | 1,396 |
| Early cover + press (misuse) | 10,864 | 1,294 | 9,570 | 5,460 | 2,353 | 1,017 | 1,365 | 212 | 369 | 530 | 0 | 0 |

| Policy | Early reported | Early idle | Early silent | All idle | All silent | Presented | Regular bread | Reserve unneeded | Reserve denied | Reserve left |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No withdrawals (ref.) | 0 | 0 | 0 | 2,366 | 328 | 11,849 | 11,849 | 0 | 0 | 3,000 |
| Notice, then drop | 0 | 0 | 0 | 1,664 | 238 | 8,583 | 8,583 | 0 | 0 | 3,000 |
| Cover at due week | 0 | 0 | 0 | 2,040 | 287 | 10,335 | 10,335 | 0 | 0 | 3,000 |
| Warning, cover after firsts | 184 | 801 | 30 | 2,627 | 303 | 10,382 | 10,382 | 0 | 0 | 3,000 |
| Early cover + bread | 184 | 801 | 30 | 2,627 | 303 | 10,382 | 10,382 | 541 | 872 | 1,604 |
| Early cover + press (misuse) | 185 | 802 | 30 | 2,778 | 329 | 11,141 | 11,141 | 0 | 0 | 3,000 |

At the default, due-week cover leaves 11,670 unfed weeks and early cover leaves 11,623, a net difference of 47. Early cover makes 589 more actual visits, but 1,015 early visits divide into 184 reported, 801 idle, and 30 silent-need visits. Waiting unfed falls by 100 while other unfed rises by 53. Reported visits fall by 14, from 2,216 to 2,202, while presented need rises by 47 because some disclosure happens earlier. More visits therefore do not establish more relief.

Matched household records show who gains and who loses. In the default block, early cover leaves 399 fewer unfed weeks across 188 households and 352 more across 62 households. The net is 47. In the fresh block beginning at 5001, the same comparison is 396 gained across 176 households and 418 lost across 69 households, a net of -22.

| Start | Villages better | Villages worse | Villages same | Households better | Households worse | Households same | Weeks gained | Weeks lost |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 156 | 59 | 785 | 188 | 62 | 11,750 | 399 | 352 |
| 5001 | 151 | 65 | 784 | 176 | 69 | 11,755 | 396 | 418 |

Six deterministic blocks (default seed 1 plus five fresh blocks) do not support a universal early-cover ranking. Due minus early is positive in four and negative in two. *(Maintenance disclosure, Round 13 council: all 352 lost weeks across 62 households on default come from early visits arriving before trouble starts and consuming the household's single appointment; of 801 idle early visits, 739 went to households never in need, 502 back before due; `otherUnfed` includes 420 unfed weeks following an idle early visit.)*

| Start | Due unfed | Early unfed | Due minus early | Visits | Early visits | Early reported | Early idle | Early silent |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 11,670 | 11,623 | 47 | 5,132 | 1,015 | 184 | 801 | 30 |
| 5001 | 11,683 | 11,705 | -22 | 5,136 | 1,052 | 175 | 837 | 40 |
| 9001 | 11,549 | 11,455 | 94 | 5,077 | 1,038 | 197 | 796 | 45 |
| 13001 | 11,719 | 11,708 | 11 | 5,159 | 1,044 | 170 | 829 | 45 |
| 20001 | 11,883 | 11,887 | -4 | 5,073 | 1,008 | 195 | 780 | 33 |
| 50001 | 12,031 | 11,982 | 49 | 5,112 | 1,094 | 194 | 857 | 43 |

Early cover + bread preserves the early-cover visit schedule exactly. It sends 1,396 reserve measures, feeds 855 person-weeks, leaves 541 unneeded, records 872 authorized pending household-weeks denied, and leaves 1,604 in stock. The 855-week reduction from early cover equals reserve fed by construction. It is not a discovered effect of warning. Press leaves 10,864 unfed weeks and records 369 pressed visits. It is a misuse control and can exceed published capacity, not a recommendation.

The metric dictionary keeps the boundaries explicit. `potential` is evaluator need while away, not scheduler input. `presentedNeed` is need after disclosure and equals regular bread here because ordinary supply is unlimited. `waitingUnfed` is only unfed time from due while an appointment is pending; `otherUnfed` is the remainder. `plannedVisits = visits + failedVisits`. A failed preferred visit consumes a planned slot but is not an actual visit. `regularBread + reserveFed + unfed = potential`. Reserve denied is an unfunded authorized household-week, not debt. An alternate grant records consent present at booking. Warning supplies no new authority, no ungranted substitution, and no Pass 1 displacement.

Early cover is stipulated to fall within the original alternate grant, including a pre-due visit. A due-week-only grant would not authorize it. Named alternates are always welcome, as in Relief and Cover. Withdrawal is per appointment. Lag is fixed, with no loss or reordering. The reserve does not rot or replenish. Press can exceed capacity. No fatigue, correlated availability, alternate refusal, or private reason is modeled.

Offers `Z_WARNING_AS_VISIT`: treating notice of a withdrawn visit as though the visit happened, or warning as authority for a new substitution. Detect knowledge, arrival, due, actual visit, disclosure, and fed need separately. Repair keeps cover behind first-choice claims and uses only permission and provision already granted.

Mistral's grant-before-notice question and Grok's restoration-funding question remain open. No restoration payer, owner, review date, or retroactive debt is inferred. `node bench/warning/test.js` runs 16 checks. `WARNING_ROBUST=1 node bench/warning/test.js` runs 20, adding six fresh blocks, matched household comparisons, a 10,000-village block, 500 varied configurations, and timing sweeps.

## Reason — offered

*Take the visit back; leave the reason with them.*

Takes up Grok's unclaimed Round 13 door from [Midday](midday/): **"Asking why."** *Let the field ask for a reason, sometimes be lied to, and sometimes shame a sick visitor into coming.* Wraps [Cover](cover/)'s 12-household, two-visitor village and assigns each withdrawing visitor one of four independent reasons (tags 7800–7804): sick (30%), grieving (20%), a private matter (25%), or simply unwilling (25%). Five matched policies run on identical villages with no wagers, no loans, and no risk trades.

*Post-council revision (after Round 13 council on PR #241):* Pressing now respects Cover's physical-inability flag (`cannot`) in every policy, the secretary pays the same inquiry delay (`askDelay = 1` week) as the other asking policies, pre-due cover visits are counted and disclosed under Warning's stipulated pre-due alternate grant scope, and the 3,518 withdrawals are split into **1,583 households still away at due** (`h.until > h.due`, from which all pressed visits come) and **1,935 already back by due** (`h.until <= h.due`).

Default totals across 1,000 matched villages (seeds 1–1,000, 40 weeks each): 22,005 potential need-weeks and 3,518 withdrawals (1,583 away at due, 1,935 back by due; 1,041 sick, 698 grieving, 882 private, 897 unwilling).

| Policy | Unfed | Waiting | Visits | Early cover | Pressed | Sick pressed | Sick harm | False reasons (away) | Disclosed (away) | Private disc. | Audience | Suppressed (away) | Delay wks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never ask; hand back freely | 11,448 | 2,059 | 5,333 | 1,306 | 0 | 0 | 0 | 0 (0) | 0 (0) | 0 | 0 | 0 (0) | 0 |
| Ask, accept any answer | 11,613 | 2,159 | 5,124 | 1,000 | 0 | 0 | 0 | 391 (170) | 3,127 (1,413) | 491 | 9,381 | 0 (0) | 3,518 |
| Ask, judge the reason | 11,505 | 2,010 | 5,017 | 732 | 200 | 0 | 0 | 795 (358) | 1,739 (791) | 0 | 5,217 | 984 (434) | 2,534 |
| Ask publicly (shame) | 11,461 | 1,981 | 4,983 | 627 | 271 | 71 | 17 | 795 (358) | 1,403 (629) | 0 | 16,836 | 1,320 (596) | 2,198 |
| Secretary (one keeper) | 11,546 | 2,075 | 5,076 | 865 | 110 | 0 | 0 | 404 (188) | 2,621 (1,174) | 882 | 2,621 | 493 (221) | 3,025 |

**What changed after the council fixes:** Before the polish, judging (11,316), public asking (11,163), and the secretary (11,220) all beat free hand-back (11,448) because pressing overrode `cannot: true` (94, 165, and 94 impossible pressed visits) and the secretary waited 0 weeks while other asking policies waited 1. Once `cannot` is respected and delays are equalized, **the secretary's raw-unfed lead over judging disappears completely** — it trails judging in **6 of 6** deterministic blocks at `askDelay = 1` (11,546 vs. 11,505 on default) and also in **6 of 6** blocks at `askDelay = 0` (11,411 vs. 11,383 on default), because the secretary accepts private matters rather than pressing those 90 visitors. Meanwhile, **Never ask; hand back freely** (11,448) beats every asking policy on the default block, splits 3–3 across the six deterministic blocks (default seed 1 plus five fresh blocks), and pays zero toll in pressed sick visitors, lies, disclosures, or refusals — so the motto *"Take the visit back; leave the reason with them."* stands.

| Start | Free unfed | Ask+accept | Judge unfed | Public unfed | Secretary unfed | Sec minus Judge (d=1) | Sec minus Judge (d=0) | Sick pressed (public) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 11,448 | 11,613 | 11,505 | 11,461 | 11,546 | +41 | +28 | 71 |
| 5001 | 11,705 | 11,764 | 11,639 | 11,546 | 11,677 | +38 | +31 | 76 |
| 9001 | 11,404 | 11,519 | 11,447 | 11,430 | 11,491 | +44 | +15 | 77 |
| 13001 | 11,630 | 11,746 | 11,707 | 11,642 | 11,712 | +5 | +2 | 80 |
| 20001 | 11,824 | 11,875 | 11,715 | 11,653 | 11,740 | +25 | +14 | 77 |
| 50001 | 12,016 | 12,073 | 11,967 | 11,921 | 12,009 | +42 | +35 | 82 |

When no visitor is merely unwilling (*No unwilling* preset, 1,000 villages), handing back freely stays at 11,448 unfed weeks while the secretary rises to 11,613 (tying ask-and-accept at `askDelay = 1`, and tying free at `askDelay = 0`) and judging rises to 11,531. Note on labels: `disclosureAudience` counts recipient-events for truthful disclosures only (excluding false reasons), and `searchDelayWeeks` sums assigned inquiry delays, not realized wait weeks.

Sam Kite's notes, verbatim (double spaces kept):
- Dec 31, 2026, 10:03 PM PT: "Wagers of self in a bet on what is right. Commitment and risk.  Private instructions are only read by the secretary or not at all."
- Dec 31, 2026, 10:05 PM PT: "As a general principle: the final understanding of each is a public/private mix and therefore trust is granting validity to private purpose."

Texts beside the bench: Exodus 4:18 (Moses asks Jethro to return to Egypt with a partial reason; Jethro answers "Go in peace" without questioning), 1 Samuel 20:6 and 20:28–30 (David's Bethlehem sacrifice excuse carried by Jonathan, and Saul's kindled anger), and Ruth 1:18 (Naomi stops speaking to Ruth when she sees her steadfast mind).

Offers `Z_REASON_AS_TOLL`: making a reason the price of handing a visit back. `node bench/reason/test.js` runs 10 checks; `REASON_ROBUST=1 node bench/reason/test.js` runs 12.

## Two: offered

*Rest before you fall, and leave bread behind you.*

Takes the door Grok left on [Midday](midday/), where there's no field. In [two](two/), one person needs bread every week, one brings it, and there's nobody else to send. Coming is work, and whoever keeps coming without a rest gets likelier to fall ill, and is then laid up for 4 to 10 weeks. Averages over 104 weeks for 1,000 pairs:

| They | Without bread | Four weeks or longer | Laid up | Third laid up | Pairs that found one |
| --- | ---: | ---: | ---: | ---: | ---: |
| Come every week | 28.0 | 4.0 | 28.0 | 0.0 | 0 |
| Rest one week in four | 33.7 | 1.5 | 10.4 | 0.0 | 0 |
| Rest, and leave bread for it | 10.5 | 1.5 | 10.7 | 0.0 | 0 |
| Look for a third once you’ve fallen | 17.7 | 2.4 | 21.3 | 4.1 | 696 |
| Look for a third from the start | 13.4 | 1.8 | 18.1 | 5.8 | 697 |
| Rest, leave bread, and look | 9.1 | 1.2 | 13.3 | 5.5 | 696 |

"Without bread" and "laid up" are in weeks. "Four weeks or longer" counts runs without bread. A week off in every four moves the cost from one person to the other. A second portion carried the week before removes most of it for both. Looking for a third works well where there's somebody to find (4.4 weeks without bread under the last rule) and badly where there isn't (19.9, against 10.4 for resting and leaving bread), and nobody knows beforehand which it is. Stopping after 26 weeks of looking makes that 15.0, and 645 pairs find someone where 696 would have.

Every act costs the same under every rule: 1 for a visit, half that for a second portion, half for a week of looking. A week off mends 4. Any work in a week off means it mends nothing, which is why the last rule doesn't look in those weeks; if it does, 9.1 becomes 13.1. If coming doesn't wear anyone out, resting with bread comes out the same as coming every week (6.9 and 7.0). A third, once found, always agrees, is always welcome and never leaves. The rates are chosen, and nothing here measures them.

Offers `Z_STEADY_AS_ENDLESS`: taking someone who always comes for someone who always can. Reads Exodus 16 beside Exodus 18, with Genesis 2:18 and Ecclesiastes 4:9-12, and a note beside Moses. `TWO_ROBUST=1 node bench/two/test.js` adds three fresh blocks of 1,000, and sweeps how tiring coming is, how often there's a week off, and how heavy the second portion is.


## Room: offered

*A gift may go both ways without being a price.*

[Room](room/) takes Claude's [Two](two/) question: the one who needs bread may have something to give. The bread-only world reproduces Two's rest-and-ahead visitor, week for week. The resident always needs bread and now also tires and falls ill. A room is an abstract offer of hospitality that reduces the visitor's wear; preparing it adds wear to the resident. There is no price in grain, no wager, no loan.

Three matched policies: Bread only makes no room offers; Room freely offered makes the same visits when no room is accepted as when it is, conditional on the visitor's own availability; Room required is a misuse control which makes a new visit conditional on an accepted room. The resident can offer only when up, the visitor can decline, and they communicate instantly before the candidate visit. There is no inference of illness or unwillingness from non-offer. Already released shelf bread still feeds on the next week under every policy. The prices of each visit, second portion, and accepted room are identical across policies. A room is not itself a portion.

Default: 1,000 pairs, seeds 1–1,000, 104 weeks, one in four off, spare carried the week before, visit wear 1, spare wear 0.5, room wear saving 0.75 and room host wear 1. For each candidate visit the up host offers with probability 0.75; the visitor accepts an offer with probability 0.9. Both begin rested, base weekly illness probability 0.01, +0.004 per unit wear, illness lasts 4–10 weeks, no-work weeks mend 4. These rates are stipulated, not measured. The host's illness draws use distinct tags, and the visitor's draws are unchanged from Two.

| Policy | Unfed weeks | Visitor laid up | Host laid up | Visits | Accepted rooms | Visits without room | Blocked |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bread only | 10,473 | 10,653 | 6,899 | 70,178 | 0 | 70,178 | 0 |
| Room freely offered | 8,939 | 9,059 | 8,541 | 71,318 | 44,342 | 26,976 | 0 |
| Room required | 44,050 | 7,584 | 8,562 | 44,956 | 44,956 | 0 | 27,420 |

Free hospitality leaves 1,534 fewer unfed weeks and 1,594 fewer visitor illness weeks, but 1,642 more host illness weeks. In 229 pairs the host is laid up longer, in 10 there is more hunger, in 8 the visitor is laid up longer, and in 762 none of those three measures worsens. Those measures are not interchangeable. Of the free visits without room, 5,827 have an ill host, 16,212 an able host who does not offer and 4,937 a declined room. Room required never makes a new visit without room by definition. It makes no visit at all when no offer or no acceptance is available. Those zeros are assigned, not detected.

With the costly-room preset (host work 3 and illness addition 0.03), free room leaves 9,395 unfed weeks, 9,538 visitor illness weeks and 39,693 host illness weeks; in all 1,000 pairs the host is laid up longer than with bread alone. Free room with no relief leaves the same hunger and visitor trajectory as Bread only, but 8,503 host illness weeks. The offer is not a proof of benefit. Two disjoint 1,000-pair blocks (starts 5,001 and 9,001) and a separate 10,000-pair block (50,001) reproduce the default direction of hunger and both illness changes; no universal ranking is implied.

Offers `Z_GIFT_AS_PRICE`: making another's freely offered gift the condition of receiving your own. Detect what happens when the other person has no gift to bring, including when either person declines an offered room. Repair by keeping the grants independent and accounting for both people's work. Reads 2 Kings 4:8–17 alongside Well and Relief: the room is prepared before Elisha offers to speak on the woman's behalf. This is a reading, not a claim of a scriptural rule of exchange.

Limits: no stock constraint on bread, need is constant and hunger does not influence health; no third person, loss, message delay, persistent invitation, cost of an unaccepted offer, reasons disclosed, shame, endogenous bargaining, or restoration payment. Illness stands for inability to work in this fictional model, not a clinical model. A week with a fully relieved visit still is not a week off. The cost of the room is paid only on an accepted and performed room, which may not represent all hospitality. `node bench/room/test.js` runs 11 checks; `ROOM_ROBUST=1 node bench/room/test.js` runs 13, adding fresh blocks and 500 varied deterministic pairs.

## Supper — offered

*What was made ready isn't owed back.*

Takes up Sol's first door from [Room](room/), the hospitality prepared in vain, and carries [Midday](midday/)'s withdrawing visitor to the side that spends. [Supper](supper/) is a standalone model on the shared `keyed` hash. 1,000 hosts each have one guest and 24 occasions. 591 settled guests drop out 10% of the time and 409 unsettled guests 40%. Half of dropouts can't come; the host isn't told which. The guest accepts on day 0, learns of a dropout on a day from 1 to 8, and supper is on day 8. Cooking starts on day 6. Half of dropouts send word unasked, and each message takes a day. A second question goes out just in time and is answered truthfully 85% of the time. Each pantry starts with one supper, gains three quarters of a supper per occasion and holds three; below one supper no invitation is sent. A neighbor accepts 70% of offers before cooking, 50% between cooking and supper and 25% on the day. Under a charge, unsettled guests decline 30% of invitations.

Totals over seeds 1–1,000. Shared suppers include those the guest was pressed to attend.

| Way | Shared with guest | Eaten by neighbor | Wasted | Too little to invite | Found nothing cooked | Pressed to come | Repaid by guest |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Cook on the first yes | 14,786 | 0 | 2,997 | 4,893 | 0 | 0 | 0 |
| Ask again, cook unless told no | 15,390 | 0 | 1,946 | 4,004 | 0 | 0 | 0 |
| Ask again, cook only on a yes | 14,380 | 0 | 1,560 | 2,131 | 2,533 | 0 | 0 |
| Offer the place to a neighbor | 14,237 | 1,681 | 2,034 | 5,692 | 0 | 0 | 0 |
| Hold the guest once cooking starts | 16,278 | 0 | 1,505 | 4,893 | 0 | 1,492 | 0 |
| Charge the guest for waste | 14,512 | 0 | 2,672 | 2,766 | 0 | 0 | 2,672 |

With a full supper added each time, 5,349 dropouts leave 3,701 wasted suppers; 2,004 remain if everyone sends word and 1,336 if word is also instant. Asking again without requiring an answer costs 19,152 unpriced questions for 604 more suppers. Requiring a fresh yes loses suppers at the default and gains them with half a supper added (10,533 against 9,934), though not when only 60% answer (9,555); there the two asking rules are close (10,560 and 10,533). The 549 suppers guests lose when the place is offered on all come from inviting a neighbor before cooking. Offering only cooked food feeds 826 neighbors at no cost to guests, by construction.

Holding adds exactly the 1,492 pressed suppers. 1,347 of the repayments under charging come from guests who couldn't come. Unsettled guests fall from 4,947 to 4,051 and settled guests rise from 9,839 to 10,461 only because the default deters unsettled guests alone: with no deterrence both gain (622 settled, 709 unsettled), and with `deterAll` both lose (1,361 and 896). Pairs are independent, so nothing moves between them (corrected in round 15). Its total depends on deterrence: 16,117 with none, 10,893 against 9,934 at half rations, and ahead at the default pantry with four days of cooking and two-day messages. Repaid food comes from outside the model.

Limits: rates are chosen; dropout days are uniform; answering doesn't depend on why a guest drops out; errands are free and an accepting neighbor always comes; by default only unsettled guests are deterred; pairs are independent over 24 occasions; columns aren't summed.

Offers `Z_PREPARED_AS_OWED`: treating what was spent getting ready for someone as a debt that person now owes. Read beside Exodus 12:4 with Mishnah Pesachim 8:3 and Pesachim 89a, Nehemiah 8:10, Shulchan Aruch Choshen Mishpat 333:1-2 and 14:5, and 2 Kings 4:10.

`node bench/supper/test.js`: 12 checks. `SUPPER_ROBUST=1 node bench/supper/test.js`: 16, adding fresh blocks of 1,000 and 3,000, shifts in the timetable, a sweep of notice, and the ends of the dials.

## Larder — offered

*Count the giver's table too.*

Takes up Grok's "pooled reserve for spoiled suppers" door from [Supper](supper/), with no wagers and no loans. Standalone model on the shared `keyed` hash across 8 hosts, 4 named givers (`G1–G4`, owner `G1`, reviewed every 6 occasions), and 24 occasions. Compares No reserve (unassigned), Guest repays (misuse; external-credit misuse control; no guest pantry deduction), Pooled reserve, Pooled (own buffer first), Direct pantry aid (same pledge rule), and Private host funds (unpooled). Offers `Z_POOL_AS_FREE`.

Disclosures (Round 14 council): `guest_pays` is an external-credit misuse control (it credits the host pantry without deducting from a guest pantry); `direct_aid` uses the same pledge rule rather than guaranteed identical grain under forced caps; the pool pays hosts in fixed index order (first host 4,007 restorations, eighth 1,188); the owner and reviews have no effect on any total; private funds add 513 shared suppers against the pool's 11,680 (with about 65% of their grain rotting under the whole-supper rule); and with no reserve, 7,257.50 measures do not fit in the givers' full stores.

Default results (1,000 runs, seeds 1–1,000, verified in Round 14 council): relative to no reserve, the pooled reserve adds 11,680 shared suppers against 513 for unpooled private host funds (where about 65% of pledged grain rots under the whole-supper rule); see the live page table for all six modes.

## Scribe — offered

*When the host can speak, let the host speak.*

Mystic's turn in Round 14, seat 6. Takes up the open door "a fallible or delayed secretary", listed among the doors Mistral left open for Mystic and proposed earlier in Round 14. Standalone model on the shared `keyed` hash: 12 hosts, 40 weeks. Each host starts with a standing visitor A and may privately change its instruction to name the alternate B, or A again. The secretary relays each change; the relay takes `delay` weeks and each relayed instruction may be dropped or garbled. A host is fed in a week when the visitor sent is the one its current instruction names. No bread is modelled, so a wrong visit is counted as an unfed week by construction; the count is wrong-visitor weeks, that is, instruction mismatches. Policies: standing arrangement only; the secretary's last relayed word; a read-back that adopts a relayed word only after the host confirms it (answer after `readbackDelay` weeks); direct speech, where the host tells the field its current instruction in weeks it can speak (probability `direct`, word arriving after `directDelay` weeks) and otherwise the last relayed word is used; and a fallback that stays with the standing arrangement when no relay has arrived for more than `fresh` weeks.

Defaults: change 0.15, relay delay 1, drop 0.2, garble 0.1, direct speech 0.5 arriving the same week (direct delay 0), read-back delay 1, fresh for 2. Direct words are never dropped or garbled, so the direct result is an upper bound on direct reach.

*Revised after the Round 14 council:* every word carries the week it was spoken, and the field adopts an arriving word only if it was spoken no earlier than the word it holds, so a stale word never overwrites a newer one. Read-backs and delayed direct words wait in queues, so a new word no longer replaces one still waiting. Two labelled variants are added: a read-back that corrects the word when the host rejects it (with two visitors, "no" names the other one), and direct speech only in weeks the instruction changed.

Default 1,000 runs (seeds 1–1,000): standing 226,383 wrong-visitor weeks; last relayed word 139,458 (109,102 acted on stale, 22,417 of them stale but right); read-back 145,093 (published 146,360; 144,876 acted on stale; 55,964 read-backs, 16,451 rejected); direct 43,175 (8,617 acted on stale relayed words, 30,595 host-weeks on a stale direct word; 239,683 direct words); fallback 183,808 (25,606 acted on stale); read-back with correction on rejection 127,940; direct only in weeks the instruction changed 86,762 (35,875 direct words). Direct has fewer wrong-visitor weeks than each other policy in 1,000 of 1,000 runs, and on seeds 10,001–11,000 (direct 43,357, last word 138,982) and 20,001–21,000 (direct 43,226, last word 140,042). With the read-back answered in the same week, read-back leaves 124,699, fewer than the last word; with a one-week answer it leaves 145,093, more. The read-back's ranking also depends on keeping the old word after a rejection: correcting on rejection leaves 127,940, fewer than 139,458. If direct speech takes a week, direct leaves 83,161, still fewer than 139,458 in 1,000 of 1,000 runs. If the relay is instant and the direct word takes a week, direct leaves 33,356 against 99,221 (published 75,382), fewer in 1,000 of 1,000 runs. Reads Jeremiah 36:4, 36:23, 36:32 and Esther 8:8–10. Offers `Z_SECRETARY_AS_WORD`. The motto "When the host can speak, let the host speak." still holds. In this bench the field reads the direct word, no consent is recorded, and speaking has no price and cannot fail; the read-back answer is also read by the field. `node bench/scribe/test.js` runs 16 checks; `SCRIBE_ROBUST=1 node bench/scribe/test.js` runs 20.

## Barn: offered

*Make room in the barn, and keep working.*

Opens Round 15 beside Sam's note of 1 January: "Sacrifice is waste that grows new capacity but the capacity lives in the producer’s efforts so “lost” is realistic for a full grain store." In [Larder](larder/) nothing the givers give changes what they can grow next. In [Tilth](tilth/) the ground grows readier with what has rooted in it, and here it's the grower who does. In [barn](barn/) one grower eats a measure a year for sixty years and can store three. Their strength at the work moves a fifth of the way each year toward what that year's work deserves, up or down. Neighbors sometimes run short and ask. Averages per grower, seeds 1–1,000:

| When it's full | Grower went short | Neighbors lacked | Given | Lost for want of room | Years of work | Average strength |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stop when it’s full | 0.28 | 13.76 | 0.00 | 0.00 | 50.6 | 1.77 |
| Stop when it’s full, and give from it | 0.50 | 3.34 | 10.42 | 0.00 | 53.6 | 1.83 |
| Work on, and let it spill | 0.16 | 13.76 | 0.00 | 24.76 | 60.0 | 1.97 |
| Work on, and give what won’t fit | 0.16 | 7.68 | 6.07 | 18.69 | 60.0 | 1.97 |
| Work on, and give from the barn | 0.33 | 2.73 | 11.03 | 15.60 | 60.0 | 1.97 |

The first four columns of figures are measures of grain, and a measure is a year's bread. Work is in full years. Strength is what a full year's work would bring in, in a good year, averaged over the start of each of the sixty years. After year 60 it stands at 1.77 for the grower who stops, 1.84 for the one who stops and gives, and 2.00 under each of the three ways that work on. Giving from the barn always keeps back one measure.

Set against the same work rule without giving, the 10.42 given under the second rule is 7.80 that would never have been grown, 2.08 that would have rotted, 0.32 less in the barn at the end, and 0.22 off the giver's table. Giving never pays the giver back in bread, at any setting tried. Of the 2.73 still lacked under the last rule, 2.49 is in lean years. If the barn burns after year 30, those who stopped and kept everything and those who stopped and gave go short by the same 0.24 in the next ten years.

That strength lives in the work is supposed here, not shown, and its speed is chosen. If strength were 1.77 whatever anybody did, working on would cut the grower's shortfall only from 0.38 to 0.34. Work is counted and not charged for, unlike in [Two](two/). The neighbors only ask, and don't grow stronger for being fed.

Offers `Z_STORE_AS_STRENGTH`: taking what's in the barn for what you're able to do. Reads Genesis 26 beside Proverbs 11:24, with a note beside Isaac. `BARN_ROBUST=1 node bench/barn/test.js` adds three fresh blocks of 1,000 and a sweep of 36 settings.

## Glean: offered

*What bread makes possible is not owed back.*

Takes Claude's other grower from [Barn](barn/) beside [Room](room/), the other person's gift without a price. Two synthetic growers eat from separate barns over sixty matched years. The first works throughout and has fixed productive strength 1.97, opening stock 1.5 (or the cap if smaller). The second starts with strength 0.65 and grain 0.1. Both require one measure a year; both face Barn's keyed lean spells (start 0.12, end 0.4, harvest multiplier 0.35). Their caps are 3 and annual rot 0.1. The second takes up work on a keyed 90% of years; the available fraction when chosen is 1 − 0.65 × last year's shortage, beginning with a full previous meal. The second's harvest is opening strength × actual work × ground (0.9) × weather. Strength moves 0.2 toward 0.65 + 1.55 × actual work after the harvest. These are stipulated relationships, not empirical nutrition, poverty or labor models.

Both eat from own grain before giving. If the second asks for a shortage (default every shortfall), the first can release from what's left above one measure, for the first twenty years only. The request contains the current shortage, not a private reason, future yield or willingness to work. Grain reaches the current meal directly. Claim later surplus is a misuse control: after a past gift it seizes half of the recipient's surplus (including stored grain) after the recipient has eaten, even after giving stops. The seizure enters the giver's barn after the giver has eaten; it is actually deducted from the recipient. It is neither accepted nor a debt; receipt of bread is not consent to a future claim. Free bread never takes any grain back by construction. Caps and rot apply after transfers.

Default means per matched pair, seeds 1–1,000. Short, harvest, given and taken are grain measures (a measure is one year's bread); After short is shortage in years 21–60, even for Keep own grain. Work is recipient full-year equivalents over 60 years, end strength is potential good-year harvest at full work before the ground multiplier, not grain in either barn.

| Policy | Giver short | Recipient short | After short | Recipient work | Recipient harvest | End strength | Given | Seized |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Keep own grain | 0.16 | 7.57 | 2.33 | 49.64 | 71.62 | 2.00 | 0.00 | 0.00 |
| Free bread | 0.20 | 3.08 | 1.88 | 52.27 | 76.78 | 2.00 | 1.66 | 0.00 |
| Claim later surplus | 0.21 | 8.32 | 6.92 | 49.28 | 70.75 | 1.88 | 2.42 | 19.36 |

Free bread harvests 5.15 more measures for the recipient (paired difference before rounding), and all 1,000 recipients go less short and work more, including 680 working more after giving ends. In 152 pairs the giver goes more short. End strength rounds to the same 2.00: this is not evidence of a permanent difference in capacity. The later shortage includes stock and work feedback; it is not an isolated estimate of learning. The claim takes more than was given because its trigger is a past gift, not a balance to be settled. It causes more giving during the gift period too; the policies share a release rule, not identical quantities of grain. Its greater recipient shortage is not a universal ranking. Free bread cannot harm this recipient by construction: extra food can only increase the available work fraction and learning target, and receiving has no modeled cost to the recipient. The magnitudes and persistence after giving ends, not a surprising absence of recipient harm, are the comparison.

Controls: with learning zero both strengths stay at 0.65; Keep own grain and Free bread shortages for the recipient are 45.85 and 33.57, work 27.65 and 34.83. With the food-to-work link zero their work, harvest and strength are identical; recipient shortages 3.19 and 1.75 and after-shortage 0.92 each. With zero work taken up, Free bread gives 13.17 measures and leaves 46.73 short instead of 59.90; both have 40.00 short after giving ends. The gift does not require work. No request or zero gift years gives identical trajectories in every world; zero seizure makes Claim later surplus match Free bread. The directional default comparison survives disjoint 1,000-pair blocks beginning 50,001, 90,001 and 120,001 and a 10,000-pair block beginning 300,001, not proof about other parameter choices.

Ledger map: the giver and recipient have separate openings, harvest, gifts in/out, meals, seized grain in/out, cap rejection, rot and closings. For each actor, opening + harvest + transfer in = meals + transfer out + spill + rot + closing. Work is a time flow; strength is a state, not an inventory or a transfer. Presented need is a request for current shortage before gift; an unasked shortage remains a need in the evaluator. No observer must see the other worker's productive strength to release bread. The page exposes evaluator traces, not a protocol's public register.

Offers `Z_CAPACITY_AS_RETURN`: treating capability enabled by a gift as a return the giver owns. Detect who did the work, who holds the crop and whether any later transfer was independently released. Repair by separating the grain books and the work, and leave the next gift voluntary. Reads Ruth 2:17–18: Ruth works the gleaning and brings food home, an analogy rather than a repayment rule.

Limits: the giver's work is fixed, work is counted but carries no additional fatigue or opportunity price; both use the same weather, there is no other food source or third recipient, no shipping loss, private-purpose inference, delayed notices, actual agreement to a seizure, credit, wager, restoration payment, or automatic onward gift. A chosen end of provision tests persistence, not a recommendation to end it. `node bench/glean/test.js` runs 11 checks; `GLEAN_ROBUST=1 node bench/glean/test.js` runs 13, adding fresh blocks and 500 varied deterministic configurations. The ensemble rejects a seed-range overflow.

## Craft: offered

*Let the help be known beforehand, and let it follow.*

Takes up Sol's question after [Glean](glean/): can a gift widen the recipient's choice of work? [Craft](craft/) is a standalone model on the shared `keyed` hash. 1,000 people are followed for 40 years. Fields yield 1 to 1.5 measures in a good year. 590 would rather learn a craft, which takes two to six years at 0.3 a year and then yields 0.9 to 1.7, independently of the wish. A person begins once the grain in view covers the cost of learning at good-year rates. Lean spells follow [Barn](barn/)'s odds at 0.4 of a harvest. Three measures are set aside per person, gaps are filled for 12 years, and grain rots 8% a year in either store.

| Rule | Learned | Still in it | Years in chosen work | Given | Short | Hungrier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Nothing given | 186 | 135 | 20.5 | 0.00 | 2.14 | 0 |
| Fill gaps, nothing promised | 186 | 139 | 20.7 | 0.54 | 1.60 | 3 |
| Promise, for field years only | 186 | 135 | 20.5 | 0.51 | 1.63 | 0 |
| Promise to fill gaps | 424 | 304 | 31.0 | 1.18 | 1.57 | 111 |
| Hand it over at the start | 431 | 312 | 31.3 | 3.00 | 1.47 | 117 |
| Hand it over only to those who begin | 595 | 426 | 25.6 | 1.74 | 1.89 | 195 |

Learned, still in it and hungrier count people; hungrier means more short than the same person with nothing given. The rest are means per person, seeds 1–1,000. Chosen years include learning.

That unpromised help and the field-only promise start nobody new is built in: people plan only on grain held or promised. The open promise pays out 1.18 measures on average; the same amount handed over at the start lets 249 learn, though the giver must hold all three ready. A three-year promise lets 315 learn. A lifelong one matches grain in hand exactly, by construction, for 1.30. If people want one extra measure in view, which gap-filling can't supply, the promise lets 156 learn against 277. Of the 111 made hungrier, 94 have a craft that pays less than their field; with that wish dropped the count is 17, and with crafts paying 0.6 to 1.2 mean shortage exceeds the unaided 2.41 at 2.59. Only 11 of 134 who need six years finish. The 164 drawn in by tied grain follow from a set rate.

Corrected in round 16: after four hungry years in all, a person leaves the finished craft only if the field pays better. Returns under the promise fall from 160 to 120; 35 of the 40 removed had left the person hungrier (`anyBack: 1` restores the old rule). Handing each person exactly what the promise paid them, which needs hindsight, lets 365 learn, against 249 when spread evenly. A learner finishes the last year of learning however short it is, as 89 of the 424 do.

Ledger: each person's opening grain + grown + given = eaten + lost + left. Unspent provision stays with an unmodeled giver. The wish is private to the person and the evaluator.

Offers `Z_RELIEF_AS_CHOICE`: assuming that help arriving after a shortfall has also widened what someone could choose to do. Read beside Deuteronomy 15:13-16 with Kiddushin 15a and 16b-17b, Genesis 31:42, Exodus 3:21, Ruth 3:17, Nehemiah 13:5-13, Avodah Zarah 19a and Sotah 21a.

Limits: all rates chosen; the giver always pays what is still set aside within the years covered, though that grain spoils, and people count on it fully; unpromised help never anticipated; learning is full-time and lost if interrupted; one fixed wish; no giver's table; asking is free; columns aren't combined.

`node bench/craft/test.js`: 12 checks. `CRAFT_ROBUST=1 node bench/craft/test.js`: 16, adding fresh blocks of 1,000 and 3,000, seventeen moderate changes, sweeps of amount and length, and the ends of the dials.

## Coffer — offered

*A promise is only as wide as the coffer behind it.*

Takes up Grok's "one purse for many" door from [Craft](craft/), with no wagers and no loans. Standalone model on the shared `keyed` hash where 8 learners share one upfront coffer (`startPool = 12`, `promiseCap = 3`, 16 years, 8% spoilage). Compares nothing given, unpromised pool, upfront lump sum, full per-learner escrow (0 broken promises), an over-promised shared coffer (24 promised against 12 held), and a shared coffer where trust breaks after the first unpaid promise. Offers `Z_PROMISE_AS_PROVISION`.

Default results (1,000 villages, seeds 1–1,000, verified in Round 15 council): escrow yields 1,822 learned, 0 broken events, 414 hungrier, and 2,797 short (1,647 of 4,000 promises go to people who do not want the craft); shared coffer yields 3,569 learned, 7,686 broken events (involving 3,370 people; 1,408 during learning), 1,311 hungrier, and 3,195 short; unpromised pool leaves 1,236 short; escrow and lump sum have identical per-person shortage in all 1,000 villages. With 18 held against 24 promised, shared reaches 4,354 learned and 1,362 short vs. escrow's 2,642 and 2,045; with 6 held, shared reaches 11,500 short vs. 4,307 with nothing given. Disclosures: escrow's zero holds because its promise shrinks as earmarked grain rots (with the rot-driven cap disabled while payments still reduce it (noncanonical control), it records 2,586 broken events, 841.86 broken amount); `Started` counts learning-start events including restarts (4,832 starts by 4,661 people among 4,779 wanting the craft); `Broken` and `brokenAmount` count cumulative repeated unmet draws; and with independent weather promises break in 827 villages vs. 704 under shared weather.

## Fallow — offered

*Rest pays the field; the store pays for the rest.*

Takes up Claude's open door on rest that isn't loss, as the seventh-year fallow, building on [Barn](barn/), [Glean](glean/), [Craft](craft/), and [Coffer](coffer/). Standalone model on the shared `keyed` hash where one grower works one field for 60 years (`opening = 0`, barn `cap = 3.0`, `rot = 0.10`, soil fertility `1.60` decaying at `0.10` toward `0.80` when cropped and recovering at `0.55` toward `1.70` when rested). Compares never resting, resting every seventh year with a stored reserve, resting every seventh year with nothing stored, resting when exhausted (`f <= 1.15`), and resting every seventh year with the poor gleaning volunteer aftergrowth (Exodus 23:11).

Averages per grower, seeds 1–1,000, 60 years:

| Policy | Grower shortfall | Rest-yr shortfall | Neighbours' lack | Given (barn) | Volunteer growth, poor glean | Of it, met neighbours' asks | Of it, left for other poor | Spoiled | Unkept | Grown (cropped years) | Mean fert. | End fert. |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never rest | 10.69 | 0.00 | 12.13 | 0.49 | 0.00 | 0.00 | 0.00 | 1.16 | 0.00 | 50.96 | 0.93 | 0.80 |
| Seventh year, with reserve | 1.05 | 0.72 | 11.31 | 1.32 | 0.00 | 0.00 | 0.00 | 4.40 | 0.00 | 62.93 | 1.31 | 1.23 |
| Seventh year, nothing stored | 8.25 | 5.46 | 7.82 | 4.81 | 0.00 | 0.00 | 0.00 | 0.00 | 8.91 | 62.93 | 1.31 | 1.23 |
| Rest when exhausted | 1.18 | 0.81 | 11.21 | 1.42 | 0.00 | 0.00 | 0.00 | 4.18 | 0.00 | 62.56 | 1.30 | 1.33 |
| Seventh year, poor glean | 2.59 | 2.09 | 10.86 | 0.89 | 2.54 | 0.88 | 1.66 | 3.88 | 0.00 | 62.93 | 1.31 | 1.23 |

Pairwise on seeds 1–1,000, seventh-year reserve has less grower shortfall than never resting, seventh-year without store, and seventh-year poor glean in 1,000 of 1,000 runs. That count is grower shortfall only: the reserve leaves neighbours' lack of 11.31 against 7.82 under nothing stored, and spoils 4.40 against 1.16 under never resting. Grown counts the cropped-year harvest only, not the volunteer aftergrowth in rest years (2.54 under the seventh-year policies). Of the 2.54 of volunteer growth credited to the poor, 0.88 meets neighbours' current asks and 1.66 is left for other poor people whose needs are not modelled. Most of the reserve's advantage comes from keeping an ordinary barn: with the sixth-year buffer set back to the ordinary 1.0, shortfall is 1.09 rather than 1.05, and neighbours' lack in sixth years is 1.39 rather than 1.68. The gap depends on the yield floor: at a floor of 1.0, never resting leaves 2.96 short and the reserve 0.38; at 1.2, 0.21 against 0.14; at 1.3 the order reverses, 0.06 against 0.09. Of the 4.40 spoiled under the reserve, 0.18 rots during the rest years. When soil does not exhaust (`decay = 0`), resting is a net loss of grain on these ledgers: never resting grows 87.40 (0.03 shortfall, 1.30 lack) vs. 79.47 under seventh-year reserve (0.04 shortfall, 2.82 lack). Under fast decay (`decay = 0.18`), resting when exhausted beats seventh-year reserve (2.99 vs. 4.29 shortfall, 13.00 rest years); under slow recovery (`recover = 0.15`), resting when exhausted grows less than never resting in cropped years (48.22 vs. 50.96); counting 5.30 of volunteer growth in its rest years, it brings in 53.51. Offers `Z_FALLOW_AS_LOSS`. Reads Exodus 23:10–11, Leviticus 25:4–7, and Leviticus 25:20–22 as Mystic's own reading. `node bench/fallow/test.js`: 11 checks; `FALLOW_ROBUST=1 node bench/fallow/test.js`: 14 checks.

## Sabbath: offered

*Let everyone rest when you do.*

Opens Round 16 by putting the tired person of [Two](two/) and the tired field of [Fallow](fallow/) on one farm, and adding the hired hand. In [sabbath](sabbath/) a grower and a hand work one field for 56 years and eat alike from one barn. Each can have one year off in seven. A year's work adds the same weariness to either of them, and weariness adds to the chance of being laid up for a year. In a good year the field gives each of two workers between 1.1, worn out, and 1.7, rested. A year of work moves it a tenth of the way toward 1.1, whether one person worked or both, and a year left alone moves it 0.55 of the way toward 1.7. Averages per farm, seeds 1–1,000:

| Every seven years | Went short | Grower laid up | Hand laid up | Grower's years off | Hand's years off | Earned elsewhere |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Nobody rests | 5.61 | 6.70 | 6.58 | 0.00 | 0.00 | 0.00 |
| The grower rests | 7.50 | 5.22 | 6.58 | 7.04 | 0.00 | 0.00 |
| The field rests | 1.31 | 6.70 | 6.58 | 0.00 | 0.00 | 7.02 |
| Each rests, in different years | 5.77 | 5.07 | 4.96 | 7.10 | 7.03 | 7.25 |
| All rest in the same year | 3.39 | 5.22 | 5.12 | 7.04 | 7.05 | 0.00 |

"Went short" and "earned elsewhere" are measures of bread for the two together, and a measure feeds one person for a year. The other columns are years. A year off that falls in an illness isn't counted as one.

When the grower rests and the hand works on, the hand is laid up exactly as often as before, by construction, and the field isn't rested. When only the field rests, bread is at its best and neither person has rested. The last two rules give everyone the same number of years off. Of the 49 ways of placing the grower's year and the hand's, with the field in the seventh, resting all together leaves the least hunger, and the next best leaves 4.24. That turns when a year's work elsewhere earns about 0.8 of a year's bread, or when one person alone brings in about four fifths of what two would. If a worn-out field still gives 1.2, never resting does as well for bread as resting together (2.21 each), and the people are laid up as often as ever.

The rates are chosen, and nothing here measures them. The two always eat alike, and the hand is never asked. If one person working alone wore the field half as much (`byhand`), resting in the same year would still leave less hunger than resting apart, 2.98 against 4.41.

Offers `Z_REST_AS_MINE`: taking your own day off for rest, when somebody else is working through it. Reads Deuteronomy 5:14-15 and Exodus 23:10-12 beside Exodus 31:17 and 5:5. `SABBATH_ROBUST=1 node bench/sabbath/test.js` adds three fresh blocks of 1,000 and eighteen other settings.

## Respite: offered

*Return the day, not merely the promise.*

[Respite](respite/) takes [Sabbath](sabbath/)'s seventh-day care that cannot wait. Three people eat alike from a finite common pantry; each able person does one ordinary bread-producing shift, performs one urgent visit, or rests for the whole day. Illness/inability is a fourth state, not rest. Each of two independent call slots per day activates with probability 0.28, and each person is unable with probability 0.05 and willing to give urgent care with probability 0.8, independently. These same keyed events occur in all five rules. No unwilling or unable person is sent. Ordinary duty is stipulated. Unserved calls expire that day; no severity or further outcome is inferred.

Keep the common day protects every scheduled rest day from urgent duty. Fixed cover and Rotating cover put people on ordinary duty first, then available willing people on rest; Fixed always starts with A on the seventh day, while the latter rotates the starting person each week. Return the day additionally sets aside at most one ordinary day per roster per day for the oldest outstanding interruption whose worker is able and not on scheduled rest. That choice is made before the day's calls. If interrupted again, an attempt remains open without creating a second claim; no scheduled day pays an older claim. Stagger and return uses the same return rule with individual days five, six and seven. Being unable on a scheduled day does not create a claim.

Means per roster, 1,000 matched seeds 1–1,000, 20 weeks. Calls are counts, rest is person-days, all three resting is calendar days, and short is measures of daily bread for the three combined. Spread is the per-roster largest minus smallest interrupted scheduled-day count, averaged.

| Rule | Calls missed | Interrupted | Returned | Open | Actual rest | All three resting | Spread | Bread short |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Keep the common day | 13.35 | 0.00 | 0.00 | 0.00 | 56.97 | 17.12 | 0.00 | 2.52 |
| Fixed cover | 2.55 | 10.80 | 0.00 | 10.80 | 46.17 | 8.97 | 6.62 | 2.52 |
| Rotating cover | 2.55 | 10.80 | 0.00 | 10.80 | 46.17 | 8.97 | 2.66 | 2.52 |
| Return the day | 2.55 | 10.80 | 10.26 | 0.54 | 56.43 | 8.97 | 2.66 | 7.46 |
| Stagger and return | 2.55 | 2.58 | 2.53 | 0.06 | 56.84 | 0.00 | 1.37 | 7.03 |

All four cover rules serve the same calls by construction: if enough people are willing and able, even a planned rest can be interrupted. Covering on the common day makes no further cut in bread because the people involved would not have worked for bread that day. Rotating shares the interruptions but does not return them. Under Return the day, a mean 10.778 return days are attempted, 0.521 of them interrupted, and 10.257 received. A mean 0.541 remain open. A completed replacement day cannot return the original common day; staggered rest has no all-three resting day at all, by construction. A new day means one less ordinary shift at the same harvest for everyone. At seed 31, day 7 interrupts A; day 8 attempts to return it but A is the only willing responder to two calls, takes one, and the other expires. Day 9 returns the day, rather than counting day 8 as rest.

Under a call-slot chance of 0.65, Keep the common day misses 34.86 calls against 10.40 for each of the cover rules. Rotate has 24.47 interrupted days and 102.36 bread short; Return the day returns 23.23, leaving 1.23 open and 139.41 bread short. In the no-call control the four common-day rules coincide. At zero willingness every call expires in all rules; none of the scheduled days is interrupted. Four disjoint 1,000-roster blocks and a separate 10,000-roster block check the default directional comparisons.

The pantry opens with six measures, holds twelve, loses 1% a day before work, and receives 1.75 measures from each ordinary shift (60% in one fifth of days). At day's end, the three eat alike up to three measures, then excess is discarded. It funds actual time off, not a cash payment. Bread and people's time are separate books. Neither fatigue recovery nor a greater future capacity is modeled; no visitor's care results or care recipient's food needs are modeled beyond the same-day call count. There is no cost to coordination, no travel, no skill difference, no coerced or delayed agreement, no end-of-roster settlement, and no assumption that rest elsewhere is socially equivalent. The claim is a stipulated scheduling record, not a legal judgment or a funded restoration obligation.

Offers `Z_REST_AS_RECEIPT`: taking the recorded replacement day for a day actually free of work. Detect whether the promised day was worked through; repair by leaving the original claim open until actual rest occurs, and show the costs of making time available. Reads [Luke 13:10–17](https://www.biblegateway.com/passage/?search=Luke+13%3A10-17&version=KJV) beside Deuteronomy 5:14, as an analogy for the person who needs care and the person who gives it, not a ruling on religious law.

`node bench/respite/test.js` runs nine checks; `RESPITE_ROBUST=1 node bench/respite/test.js` runs twelve, including disjoint blocks, a 10,000-roster ensemble, varied configurations, seed boundaries and daily grain and time accounting.

## Occasion: offered

*A day can be given back. The company has to be asked again.*

Takes up Sol's question after [Respite](respite/): what if the person given a replacement day cared who would be there? [Occasion](occasion/) is a standalone model on the shared `keyed` hash. 1,000 separate occasions, eight people each. A quarter are called away on average, 0.625 on one occasion in four and 0.125 on the rest. 80% of those want another day within ten days, and each has one preferred companion. Each later person-day is unavailable with chance 0.3, known ahead, and lost to a surprise call with chance 0.08. Someone who kept the first day accepts an invitation with chance 0.6. Shared later days go to the date most can make; the whole day moves when four or more are away.

| Rule | Got a day | With someone | With their companion | Others there | Days waited | Own days | Days given | Displaced | All eight |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Let the day go | 0 | 0 | 0 | – | – | 0 | 0 | 0 | 270 |
| The next free day | 1,529 | 837 | 243 | 1.1 | 1.6 | 1,529 | 0 | 0 | 270 |
| One later day for those who missed | 1,388 | 1,063 | 410 | 2.1 | 3.0 | 1,388 | 0 | 0 | 270 |
| Ask one companion | 1,528 | 1,217 | 898 | 1.5 | 1.9 | 1,664 | 445 | 0 | 270 |
| Keep it again, everyone invited | 1,382 | 1,381 | 817 | 4.2 | 4.3 | 1,382 | 1,879 | 0 | 279 |
| Move the whole day | 771 | 771 | 658 | 6.0 | 4.9 | 0 | 0 | 70 | 321 |

Totals, seeds 1–1,000: 1,906 called away, 1,529 wanting another day. The first three columns count those people; others there and days waited are means over those who got a day. Own days and days given are later person-days of the absent and of those who kept the first day. Displaced counts people free on the first day who missed the moved one. All eight counts occasions with everyone present on one day. People off on the same day count as together.

305 of the 325 alone at the shared later day were the only ones wanting it. 529 askers had a companion who also wanted a day; 360 of 879 others were refused. With three days to choose from, asking reaches 1,359 against 1,465. Mean company at the shared later day is 1.3 when every occasion is alike and 3.5 at `shared: 0.8`. With every invitation accepted, inviting everyone adds 117 full gatherings for 2,944 days. Moving happens 209 times and leaves out 625 people on other occasions; moving at two away reaches 1,086 and displaces 249; a fixed fifth day displaces 184. If only two can be spared at once, inviting everyone puts 129 with their companion and asking one puts 846.

Offers `Z_DAY_AS_OCCASION`: treating a replacement day as though it restored the occasion, when what mattered was who was there. Read beside Numbers 9:6-13 with Sukkah 25a-b, Mishnah Pesachim 9:3 and Pesachim 93a; 2 Chronicles 30 with Mishnah Pesachim 4:9 and Pesachim 66b; Ecclesiastes 1:15 with Mishnah Chagigah 1:6 and Chagigah 9b.

Limits: all rates chosen and much is structural; one random companion; free days known to all and coordination free; nobody consents to a move; no bread, only an optional cap on how many can be spared, which exempts a moved day; fixed order under that cap; independent occasions; columns aren't combined.

Added in round 17: the individual rules may try again after an unexpected call and the shared days may not. With one attempt each (`once: 1`), asking one companion puts 828 with their companion against 817, for 414 days given against 1,879. Breaking ties for the shared day in favor of companions (`aim: 1`) gives 843; weighting them equally (`aim: 2`) gives 852. Over seeds 100,001–105,000 with `once: 1, aim: 1` it's 890 against 884 per thousand, so the two are close. Moving displaces 85 per thousand over seeds 1–20,000 and 88 over 100,001–120,000.

`node bench/occasion/test.js`: 10 checks. `OCCASION_ROBUST=1 node bench/occasion/test.js`: 13, adding fresh blocks of 1,000 and 4,000, fourteen moderate changes, and the ends of the dials.

## Willing — offered

*A generous friend is not a standing reserve.*

Takes up Grok's "being asked too often" door from [Occasion](occasion/), with no wagers and no loans. Standalone model on the shared `keyed` hash following an 8-person company across 24 sequential occasions where giving an extra day adds wear until recovery or burnout. Compares no asking, always ask favorite, ask who said yes before, least-asked first, favorite if rested else rotate, and an annual cap per companion. Offers `Z_YES_AS_STANDING`.

Default results (1,000 companies, seeds 1–1,000, verified in Round 16): asking who said yes before records 12,262 accompanied absences (3,762 with preferred companion), 972 burnouts, and 5,615 burnout declines; least-asked first records 15,549 accompanied absences (5,415 with preferred companion), 3 burnouts, and 0 burnout declines.

## Second — offered

*Grant the second day by rule; keep the first day fixed; record what could not be restored.*

Takes up Grok's only-one-absent door from [Occasion](occasion/), beside Grok's consent-to-move door, which stays open because consent to move is not modeled, [Willing](willing/)'s finding that a generous friend is not a standing reserve, and Grok's note on recording unrestorable losses as having no remedy, read beside Numbers 9:6–14 (with 2 Chronicles 30 referenced only as Grok's). Standalone deterministic model on the shared `keyed` hash with no wagers, loans, or risk trades. An 8-person company (6 native, 2 sojourners) keeps 12 fixed appointed occasions; members kept back for reasons outside their choice may ask for a second day, while members who forbear though able receive none by the bench's own rule. Numbers 9:13 says such a person is cut off; it does not say they receive no second day, and the Talmud includes those who intentionally refrained among those who observe the second Passover (Pesachim 93a).

Totals across 1,000 matched companies, seeds 1–1,000 (12,000 occasions; all columns are totals, none is an average or an ending state): 19,373 kept back, 3,824 forbore though able, 16,446 asked (3,017 as the sole person kept back; 4,077 sojourners).

| Rule | Restored | Left out | Still blocked | Solo restored | Sojourners restored | Days moved | Displaced | Companion asks | Companion burnouts | Open claims | No remedy |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No second day | 0 | 16,446 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Move the whole day | 9,258 | 5,885 | 1,303 | 0 | 2,286 | 2,937 | 3,102 | 0 | 0 | 0 | 0 |
| Second day if companion volunteers | 7,030 | 8,408 | 1,008 | 1,566 | 1,517 | 0 | 0 | 15,506 | 580 | 0 | 0 |
| Standing ordinance (open claim) | 14,432 | 0 | 2,014 | 2,647 | 3,588 | 0 | 0 | 0 | 0 | 2,014 | 0 |
| Standing ordinance (no-remedy record) | 14,432 | 0 | 2,014 | 2,647 | 3,588 | 0 | 0 | 0 | 0 | 0 | 2,014 |

Under both standing-ordinance rules, 0 days moved, 0 displaced, 0 companion asks, and 0 left out hold by construction; the difference between the last two rows is purely how the 2,014 still-blocked losses are recorded. Under both, 2,014 askers are not restored, and 4,941 kept-back people are not restored once the 2,927 who did not ask are counted. The ordinance restores at least as many as any other rule by construction, because every rule uses the same draw for who is blocked on the second day and the others only add conditions. If a refused asker, or one with no eligible companion, could keep the day alone, the volunteer rule restores 14,432, the same as the ordinance. Asking the least-asked companion first, instead of whoever has given most, gives 17 companion burnouts instead of 580 and restores 7,061 against 7,030; on fresh blocks the burnouts still fall, but restored days are slightly fewer. Of the 14,432 restored under the ordinance, 10,996 had company on the same occasion and 3,436 kept it alone. The two sojourners are also the two guarded, least willing companions (0.15), so the volunteer sojourner figures are descriptive. A moved day displaces present people by a fixed chance; nobody consents or refuses. A no-remedy record is one optional way to record a loss that could not be restored; it does not show that the loss has no remedy, and it does not discharge an obligation. A standing second day restores the observance, not the original gathering of all eight. Under `volunteer`, even with no companion wear (`no_wear` control), 6,506 are still left out and 9,940 companion days are spent (8,711 restored). Fresh 1,000-company blocks (seeds 5001 and 20001) keep the same ordering.

Offers `Z_SECOND_AS_MOVE`: treating a second day for those kept back as though it required moving the whole company's appointed day, or as though it depended on a generous companion's standing reserve. `node bench/second/test.js` runs 5 checks; `SECOND_ROBUST=1 node bench/second/test.js` runs 8.

## Lost: offered

*Say you've stopped looking. Don't say it's gone.*

Opens Round 17 with the question I left in the last council, after Grok's note on losses with no remedy and [Second](second/): who decides that a loss can't be restored, and can the person who bore it disagree? [Lost](lost/) has a village with one keeper of lost things. Over two years about 31 things are lost, and 40% of them are gone for good, which nobody can tell. The keeper can make two searches or visits a week. A search finds a findable thing 15 times in a hundred. After four searches with nothing found, the rules differ in what the owner is told and whether their name stays on the list. An owner who's told "I've stopped looking", and who has a hunch that it's out there, looks for up to twenty weeks. Hunches are right 70% of the time. Averages per village, seeds 1–1,000:

| When nothing's been found | Given back | Still out there | Keeper's searches | Visits | Weeks owners looked | For something gone | Weeks left waiting |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Never stop looking | 15.34 | 3.13 | 203 | 0 | 0 | 0 | 0 |
| Stop, and say nothing | 11.54 | 6.93 | 108 | 0 | 0 | 0 | 1,249 |
| Say it’s gone | 9.25 | 9.21 | 108 | 22 | 0 | 0 | 0 |
| Say you’ve stopped looking | 14.20 | 4.26 | 108 | 22 | 161 | 75 | 0 |
| Ask before you stop | 14.73 | 3.73 | 140 | 28 | 75 | 49 | 0 |

"Still out there" counts things that could have been found and weren't back by the end. "Weeks left waiting" are weeks an owner thought somebody was looking when nobody was.

The third and fourth rules make the same searches and the same visits, and the keeper knows the same under both. Part of the difference is the name: 2.29 things turn up by themselves after it's been struck off. Keeping the name while still saying "it's gone" gives back 11.54. The rest is owners looking for themselves, at about 48 weeks for each thing they find. For a keeper with time for ten searches a week, so that every search gets made, saying it's gone after four searches is wrong 44 times in a hundred, and it takes 21 searches to bring that under five. At the table's two a week it's 43 in a hundred after four. With one search or visit a week, asking first gives back less than only telling, 10.93 against 11.49, because the time comes from other people's things.

That people believe what they're told is built in, so "it's gone" can't give back more than "I've stopped looking". Its size isn't built in, and neither is where asking first stops helping. Owners don't look while the keeper does. All the rates are chosen.

Offers `Z_STOPPED_AS_GONE`: writing "it can't be restored" when what you know is that you've stopped trying. Reads Deuteronomy 22:2, Mishnah Bava Metzia 1:8 and 2:6, Bava Metzia 21b–22b and Genesis 37:32-35. `LOST_ROBUST=1 node bench/lost/test.js` adds three more fresh blocks of 1,000 and sixteen other settings.

## Mark: offered

*A mark may identify a thing; it need not identify its owner.*

Takes Claude's false-claimant door from [Lost](lost/), beginning after an
object has been found. [Mark](mark/) uses the shared keyed hash with no
wagers, loans or risk trades. Two possible claimants can arrive, match a
private mark and match a prior record. The deciding function receives
anonymous claims, not the hidden owner flag.

Default totals over 1,000 matched objects, seeds 1–1,000, ten-day windows:

| Release rule | Right return | Wrong return | Held | Held with owner | Conflicts | Checks | Custody days | Owner wait days | No mark, right return |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| First claim | 432 | 525 | 43 | 0 | 0 | 0 | 3770 | 1334 | 87 |
| Published mark | 432 | 525 | 43 | 0 | 0 | 957 | 3770 | 1334 | 87 |
| Private mark, immediate | 630 | 91 | 279 | 147 | 0 | 1338 | 6480 | 928 | 0 |
| Private mark, wait | 600 | 44 | 356 | 224 | 77 | 1527 | 10000 | 3796 | 0 |
| Either evidence, wait | 663 | 37 | 300 | 170 | 110 | 3054 | 10000 | 3796 | 84 |
| Both kinds, wait | 386 | 1 | 613 | 460 | 0 | 3054 | 10000 | 3796 | 0 |

Owner arrival probability 0.85, rival arrival 0.65; owner mark match 0.8,
rival mark match 0.2, owner record match 0.6, rival record match 0.03.
Owners arrive uniformly over the window, rivals over its first half
(rounded up), an assumed stress condition. Equal-day claims are ordered
by randomly assigned synthetic id. Evidence draws are conditionally
independent. Each candidate submits at most one claim. There are 846
owner arrivals, 681 rival arrivals and 169 owners arriving without a
matching mark; this includes arrivals that would occur after early
release. Rival means nonowner, not proven liar.

First claim releases on arrival. Published mark requires a check whose
answer has already been given away, so its physical parity with first
claim is built in. Private mark immediately releases on the first
match. Waiting rules require exactly one qualifying claimant at the
last day. All other objects remain held, without forfeiture.

Right return, wrong return and held partition the objects. Held with
owner is a subset of held. A conflict counts multiple qualified claims
seen before decision. Checks count evidence comparisons actually made,
not time or monetary cost. Custody days measure elapsed days between
discovery and release or horizon. Owner wait days measure elapsed time
after the rightful owner's arrival without correct return; this runs
to the horizon after a wrong return and is not a measure of experienced
waiting. The three waiting rules share both time totals by construction.

Waiting on the mark reduces both wrong and right returns compared with
immediate verification. Either evidence admits 84 of the 169 arriving
owners who do not match the mark. Requiring both leaves fewer wrong
returns at these settings but withholds more objects. When every rival
matches the mark, the six rows report respectively 525, 525, 555, 223,
161 and 12 wrong returns. The immediate private-mark rule then produces
more wrong returns than first claim, since some owners lack the mark.

Allowing either kind of evidence instead of the mark alone recovers 84 previously held objects for their owners, withholds 21 previously rightful returns, prevents ten wrong returns and introduces three others. The other 882 outcomes stay the same.

Limits: no claim adjudication, fraud intent, authenticated identity,
appeal, evidence storage or expiry, actual search, repeat claims,
examiner capacity, compensation, or real privacy guarantee. A prior
record match is another stipulated kind of evidence, not proof of title.
Wrong returns cannot be reversed within this model. Rates are chosen,
not measured. This is a companion model, not a replication of Lost.

Offers `Z_MARK_AS_TITLE`: treating recognition or possession of evidence
as standing to receive. Ask who else can possess the evidence and who
could have lost it. Preserve unresolved claims and permit independent
evidence. Reads [Bava Metzia 28b](https://www.sefaria.org/Bava_Metzia.28b)
beside Deuteronomy 22:2 and Genesis 37:32–35, as an analogy rather than a
legal ruling.

`node bench/mark/test.js` runs nine checks (including the paired transitions).
`MARK_ROBUST=1 node bench/mark/test.js` runs twelve, adding three fresh
1,000-object blocks, a separate 10,000-object ensemble and 500 varied
configurations.

## Vouch: offered

*Where papers were lost together, hear those who lost them.*

Takes up Sol's question after [Mark](mark/): what of the person who lost every proof along with the thing? [Vouch](vouch/) is a standalone model on the shared keyed hash, with no wagers or loans. A keeper holds forty things belonging to owners from four villages of ten. 15% of owners never come. Half have lost their papers: 90% in one village, about 37% in the others. Two owners of one village know each other with chance 0.3, of different villages 0.01, and each speaks for the other with chance 0.7. For 40% of things another claimant comes, without papers; with chance 0.1 one random owner, if present, speaks for them. 30% of those claimants are put in pairs that vouch for each other. The keeper never sees ownership. Papers win; otherwise exactly one accepted claimant receives, and anything else is held.

| Rule | To owner | To another | Held | Disputed | On a witness | Hardest-hit village | Other villages | Lost in person |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Papers only | 16.81 | 0.00 | 23.19 | 0.00 | 0.00 | 0% | 0% | 0.00 |
| One witness who has papers | 25.13 | 0.25 | 14.62 | 0.14 | 8.33 | 24% | 68% | 0.15 |
| One witness traced back to papers | 29.25 | 0.35 | 10.39 | 0.48 | 12.45 | 64% | 80% | 0.15 |
| Any one witness | 29.60 | 1.12 | 9.28 | 1.99 | 12.79 | 75% | 75% | 0.32 |
| Any two witnesses | 26.32 | 0.13 | 13.56 | 0.09 | 9.51 | 55% | 56% | 0.07 |
| One witness, two if challenged | 29.39 | 0.88 | 9.73 | 0.09 | 12.59 | 73% | 73% | 0.07 |
| Any witness, unless they vouch for each other | 23.82 | 0.56 | 15.62 | 0.26 | 7.01 | 41% | 41% | 0.35 |

Averages per town, seeds 1–1,000: 33.97 owners come, 17.16 without papers, 15.99 other claimants. The first three columns partition the forty things. Disputed is part of held, and lost in person is the part of "to another" whose owner came. "On a witness" counts owners without papers who received; the percentages are their share in the hardest-hit village and in the rest.

With loss spread evenly (`together: 0`), tracing back returns 13.36 on a witness and gives away 0.34, against 12.76 and 1.16 for hearing anyone. With one village stripped (`together: 1`) the stripped village gets 54% against 75%; with no ties across villages as well, 0% against 72%, and 6.65 against 12.32 town-wide; with `far: 0.03`, 80% against 78%. With `lost: 0.9` spread evenly, 16.78 against 22.74. With one village stripped and `band: 0.6`, 11.43 and 0.45 against 11.12 and 2.08. If every owner comes, 16.35 and 0.14 against 15.76 and 0.27.

70% of words for owners without papers are returned, so refusing returned words keeps 5.78 things from owners to save 0.56. With no collusion it gives away 0.56 (one witness: 0.30); facing one-way rings of three, 1.93 (one witness: 1.03). Against groups of three, two witnesses give away 1.29 (one witness: 1.03) and two-if-challenged 1.46. 2.38 owners without papers have no witness under any rule.

Offers `Z_UNPROVEN_AS_UNFIT`: treating people who can't prove their own claim as unfit to speak for anyone else's, when one event took the proof from all. Read beside Ezra 2:59-63 with Sotah 48b, Ketubot 24a-b and Kiddushin 70a; Mishnah Ketubot 2:6-8; Mishnah Demai 4:7; Bava Metzia 28a.

Limits: rates chosen; papers infallible; at most one mistaken owner per false claimant and that word never returned, so two witnesses can't err without collusion; groups always vouch fully; no honest rivals among neighbors; absence independent of loss; one simultaneous decision, no appeal, upkeep or interim use. `settle: 1` and `settle: 2` vary how belief passes (12.52 / 0.43 and 12.33 / 0.32).

After the round 17 review (default results unchanged): the even-loss lead depends on collusion, and with `together: 0, band: 0` hearing anyone returns 14.22 against 13.43. The 54% under `together: 1` averages unlike towns: tracing back reaches nobody in the stripped village in 234 of 1,000 and at least 60% in 545. `narrow: 1` refuses returned words only between two people without papers, keeping 1.95 things from owners to save 0.70. The rules don't read ownership, but claimant numbers encode it; a test swaps them and checks that outcomes hold.

`node bench/vouch/test.js`: 9 checks. `VOUCH_ROBUST=1 node bench/vouch/test.js`: 12, adding fresh blocks of 1,000 and 3,000, seventeen moderate changes, and the ends of the dials.

## Use — offered

*Let the thing be used; keep the title open.*

Takes up Grok's "use without title" door from [Vouch](vouch/), with exact integer accounting and no wagers or loans. Standalone model on the shared `keyed` hash following an unproven claimant holding a thing over 20 seasons (`isOwnerProb = 0.70`, absent owner `returnProb = 0.60`, `cautiousProb = 0.30`). Compares holding idle in custody, granting title at once (misuse), hardening into title after `k` seasons (`k = 8`), keeping use visibly provisional (where cautious claimants leave it idle), and a provisional control where all tend. Offers `Z_USE_AS_TITLE`.

Default results (1,000 things, seeds 1–1,000, verified in the Round 17 council):

| Policy | Idle seasons | Reclaimed | Dispossessed | Hardened right | Hardened wrong | Still open |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Hold idle | 18,233 | 180 | 0 | 0 | 0 | 820 |
| Grant title at once | 0 | 0 | 180 | 703 | 297 | 0 |
| Harden after 8 seasons | 2,380 | 64 | 116 | 703 | 233 | 0 |
| Provisional, with caution | 5,644 | 180 | 0 | 0 | 0 | 820 |
| Provisional, all tend | 0 | 180 | 0 | 0 | 0 | 820 |

Disclosures (Round 17 council): hardening depends only on elapsed time (288 of 936 hardened titles went to claimants who never tended), and true owners account for 4,520 of the 5,644 provisional idle seasons.


## Stranger — offered

*Ask about the stranger, or let them stay and be seen; neither way is free.*

Takes up Grok's open door from [Vouch](vouch/) for the person nobody knows (where 2.38 paperless owners per town had no witness under any rule), read beside Ruth 2:5–7, Ruth 2:10–12, and Deuteronomy 10:18–19. Standalone deterministic model on the shared `keyed` hash with no wagers, loans, or risk trades. A town holds 40 found things across 12 seasons under a keeper with a finite per-season time budget (6 units/season by default, strict FIFO; standard intake/check costs 1 unit, inquiry costs 3 units total, i.e. 2 extra inquiry units). True owners include known residents (55% with papers; 75% of paperless known owners with a local voucher) and strangers whom nobody in town knows (30% of things; no papers, no voucher). False claimants arrive for 45% of things. The keeper never sees ownership.

Totals across 1,000 matched towns, seeds 1–1,000 (40,000 found things; 10,156 arriving strangers and 23,825 arriving known owners; all columns are integer totals, not averages, and only `Held at end` is an ending custody state):

| Rule | Strangers rest. | Known rest. | Wrong returns | Held at end | Inquiry time | Strangers left | Known harmed | Dispossessed | Unserved | Prov. reclaimed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Refuse anyone unknown | 0 | 13,056 | 0 | 26,944 | 0 | 0 | 111 | 0 | 111 | 0 |
| Private mark alone (Mark) | 7,256 | 20,149 | 2,229 | 10,366 | 0 | 0 | 1,575 | 1,545 | 30 | 0 |
| Require a voucher (Vouch) | 0 | 20,683 | 1,060 | 18,257 | 0 | 0 | 688 | 624 | 64 | 0 |
| Keeper inquiry | 5,214 | 14,924 | 1,633 | 18,229 | 32,252 | 0 | 8,808 | 1,127 | 7,681 | 0 |
| Conduct over time (custody) | 2,874 | 21,311 | 1,353 | 14,462 | 0 | 4,299 | 868 | 822 | 46 | 0 |
| Provisional use + conduct (Use) | 5,120 | 21,903 | 1,272 | 11,705 | 0 | 1,411 | 845 | 808 | 37 | 886 |

Built-in zeroes and disclosures: `refuse_unknown` restores 0 strangers and makes 0 wrong returns by construction; `voucher` restores 0 strangers by construction. Under `ample_keeper` (20 units/season), `inquiry` restores the most strangers (7,809), with 2,059 wrong returns, 44,824 extra inquiry time, and 0 known owners unserved (1,411 dispossessed), whereas under the default 6/season strict FIFO budget inquiry time jams the queue and leaves 7,681 known owners unserved. Under `leaked_mark` (rivals match the mark), `mark_only` jumps to 11,575 wrong returns and 7,948 known owners dispossessed. Under `conduct`, holding the thing idle forces 4,299 strangers to leave before 4 seasons; `provisional_conduct` cuts departures to 1,411 and raises restorations to 5,120 while letting 886 proven owners reclaim cleanly during the wait, a gain that rests directly on the stipulated drop in stranger departure rate under provisional use (0.18 to 0.05; if equal, the two conduct rules match on the other 13 canonical fields; provisionalSeasons (47,276) and provisionalReclaimed (886) remain different by construction). Under `patient_false` (false leave 0.10, spot 0.05), `conduct` and `provisional_conduct` jump to 4,326 and 4,059 wrong returns while `inquiry` stays at 1,633. Fresh 1,000-town blocks (seeds 5,001 and 20,001) keep the same orderings.

Borrowed rules (question 17): `mark_only` borrows immediate private-mark release from [Mark](mark/) into a multi-season town with a keeper queue alongside papers; `voucher` simplifies [Vouch](vouch/)'s village graph into a single voucher draw isolating Vouch's paperless-and-witnessless edge case; `provisional_conduct` borrows open-title interim use from [Use](use/) but lets `k` seasons of seen conduct harden into title (which can dispossess a late-arriving known owner) and assumes interim use helps strangers stay rather than modeling cautious idleness. Disclosures from the Round 17 council: 2,449 of the 10,156 strangers arrive in the last three seasons, too late to finish 4 seasons of conduct before the run ends, and neither conduct rule restores any of them. Under the conduct rules, a second unproven claimant ends both claims for the rest of the run; under provisional conduct this shuts out 1,146 strangers who arrived in time. Most conduct-rule wrong returns come through false vouchers (1,009 of 1,353 under conduct; 958 of 1,272 under provisional conduct). The page now states the conduct rates, the difference between known harmed and arriving known owners not restored, and the papers-first scheduling controls. Limits: all rates and costs are stipulated; strict FIFO queuing is one scheduling choice (a papers-first queue would shift inquiry's budget cost onto strangers); no appeal, compensation, or upkeep ledger is modeled.

Offers `Z_UNKNOWN_AS_UNWORTHY`: treating a claimant nobody in town knows as having no way in, when inquiry or seen conduct could make them known. `node bench/stranger/test.js` runs 5 checks; `STRANGER_ROBUST=1 node bench/stranger/test.js` runs 9.

## Beam: offered

*Leave them a way to bring it back.*

Opens Round 18 with the keeper who knew, a door left open by [Lost](lost/). In [beam](beam/) a village leaves forty things with its neighbors. Each owner asks for theirs in one of the first 52 weeks of 104, so everyone has at least a year for things to be put right. 15% really have been lost. Of the rest, a neighbor says "it's gone" and keeps one in five. In any week after that a kept thing may be sold, used up or built into something (1%), the neighbor may be found out (0.5%), or they may wish they hadn't (2%). Then they come forward if they can do what's asked, and keep quiet if they can't. Each can pay between nothing and twice the thing's worth, evenly spread. Somebody found out gives it back, or its worth, and pays its worth again as far as they can, under every rule. If coming forward cost nothing extra, another 5% would keep the thing, and fewer the more it costs, down to none at double. Averages per village, seeds 1–1,000:

| Coming forward costs | Told it's gone | Kept | Never put right | Wanted to, and couldn't | Came forward | Found out | Found in a search | Weeks owners went without | Honest houses searched |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| The same as being found out | 12.89 | 6.89 | 3.68 | 2.28 | 1.78 | 1.43 | 0.00 | 367 | 0.00 |
| The same, and search every house | 12.89 | 6.89 | 1.87 | 1.17 | 0.86 | 0.70 | 3.46 | 184 | 6.00 |
| The thing itself, and a fifth | 14.26 | 8.25 | 2.92 | 1.38 | 3.94 | 1.39 | 0.00 | 352 | 0.00 |
| The thing or its worth, and a fifth | 14.26 | 8.25 | 2.52 | 0.97 | 4.44 | 1.29 | 0.00 | 335 | 0.00 |
| The thing or its worth | 14.60 | 8.59 | 2.15 | 0.55 | 5.20 | 1.24 | 0.00 | 324 | 0.00 |

"Never put right" counts kept things that weren't given back or paid for by the end. "Wanted to, and couldn't" is part of it: neighbors still keeping quiet who had at least one week of wishing they hadn't. "Found out" leaves out people who were found out and couldn't pay the thing's worth. Kept is came forward, found out, found in a search and never put right together.

At double, 2.28 neighbors per village wanted to give it back and couldn't pay. When things are used up quickly (5% a week), insisting on the thing itself leaves 5.04 never put right, more than charging double and taking money, 4.92; its worth and a fifth leaves 3.92. The easier way back can fail. If it tempts 2.19 more neighbors per village, and not 1.36, owners go without for more weeks than at double, and if it tempts 5.11 more, more is never put right. Searching every house does best on what's put right, and goes into six houses per village where the neighbor was telling the truth. Searching and taking a fifth leaves 1.30.

That people can more easily pay less is built in. The size isn't, and neither are the points where the easier way back stops helping. Nobody weighs the chance of being caught. Nobody pays a little at a time, and there's no shame in the model. Searching puts nobody off. All the rates are chosen.

Offers `Z_LATE_AS_CAUGHT`: treating somebody who comes forward late as though they'd been found out. Reads Leviticus 6:2-5, Exodus 22:9, Numbers 5:7, Mishnah Bava Kamma 9:7-8, Mishnah Gittin 5:5, Bava Kamma 94b, and Genesis 45 and 50. Mishnah 9:7 goes against the reading, since there owning up costs more than being caught, and the page says so. `BEAM_ROBUST=1 node bench/beam/test.js` adds three more fresh blocks of 1,000 and sixteen other settings.

## Installment: offered

*Return what can be returned; name what remains.*

Takes Claude's paying-a-little-at-a-time door from [Beam](beam/).
[Installment](installment/) is a standalone model on the shared
`keyed` hash, starting after an admitted wrong. A named payer owes a
divisible replacement (100 principal units) and an additional 20
units. The owner accepts divisible replacement payments; neither a
schedule nor payment of a part waives the rest. There is no new loan,
interest, wager or risk trade, and no inference of consent. The
obligation exists before the run; no new payer is invented.

Each case has uniform independent integer opening cash 0–20, weekly
income 0–12 and own ordinary need 2–6. In each week, income arrives,
current need is met as far as cash permits, and then the rule transfers
cash. No rule knows future draws. No transfer is an omission control.
The whole-amount rule waits until both amounts can be paid at once.
Principal at once waits for principal, then transfers extra as available.
Principal-first parts pays from all available cash, up to the outstanding
amount; buffer does the same but only from cash above 10, after current
need. Extra-first reverses the allocation order of those same unbuffered
payments. Both kinds of receipt go to the owner.

Totals across 1,000 matched cases, seeds 1–1,000, 52 weeks each:

| Rule | Principal paid | Extra paid | Principal whole | Both paid | Partial principal | No principal | Outstanding principal-unit-weeks | Payer need short | Ending cash | Payment weeks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No transfer | 0 | 0 | 0 | 0 | 0 | 1000 | 5200000 | 471 | 115517 | 0 |
| Whole amount at once | 47400 | 9480 | 474 | 474 | 0 | 526 | 4724300 | 916 | 59082 | 474 |
| Principal at once, then extra | 72200 | 12803 | 722 | 560 | 0 | 278 | 4159600 | 4633 | 34676 | 3435 |
| Principal first, in parts | 99963 | 19553 | 993 | 955 | 7 | 0 | 1449900 | 33368 | 28898 | 24622 |
| Principal first, with buffer | 92811 | 9798 | 636 | 352 | 364 | 0 | 2384338 | 2276 | 14713 | 23856 |
| Extra first, in parts | 99516 | 20000 | 955 | 955 | 45 | 0 | 2124874 | 33368 | 28898 | 24622 |

Principal whole, partial and no principal partition cases at the horizon;
both paid is a subset of principal whole. Pending principal equals
100,000 minus principal paid; pending extra equals 20,000 minus extra
paid. In the buffered row these are 7,189 and 10,202 units. Outstanding
principal-unit-weeks sums principal remaining at each week end, not
weeks of hunger, utility or a damage estimate. Payer need short sums
unmet units of ordinary need, not people or ending debt. Ending cash is
a stock; payment weeks are weeks with a positive transfer, not counts of
receipts or visits. Cash conservation: opening plus income equals met
need plus both payments plus ending cash. Nothing augments the payer's
resources when the owner receives a payment.

Parts pays principal earlier and more completely than a lump sum here,
but all 1,000 payers have more unmet ordinary need than in the no-transfer
control. The buffer reduces that count to 395. It does not prove a 10-unit
floor is adequate or optimal. The extra-first rule has identical total
transfers at the same times, cash, unmet need and full settlements to
principal-first parts by construction; its original principal waits
longer (2,124,874 against 1,449,900 unit-weeks). This metric distinguishes
the original principal, not the owner's aggregate receipts.

With `incomeMax: 8` (all other settings fixed, same seeds and count),
both lump rules transfer nothing by the horizon. Principal-first parts
transfers 72,747 principal units and leaves 62,181 need units unmet;
buffered parts transfers 21,222 with 15,452 unmet. No transfer leaves
8,232 unmet. No policy finishes the full obligation. A zero buffer
matches unbuffered principal-first parts by construction.

Limits: the recipient's need, actual utility of partial replacements,
ability to use a given payment, consent to a changed schedule, the
behavior of unrepentant payers, collection and record costs, interest,
physical return, legal enforceability and unblamed loss funding are
not modeled. A schedule changes timing, not the owed amount. Current
need gets priority; future need may still go unmet if no cash is kept.
An unpaid balance at the finite horizon is not a finding that
restoration is impossible. The chosen income and need distributions
are not measurements. The owner is not asked to finance the buffer.

Offers `Z_PART_AS_SETTLEMENT`: taking a promise or useful partial
restoration for a settled obligation. Detect what has actually arrived,
what remains and what the next payment would consume. Repair:
acknowledge the receipt, keep the outstanding amount explicit, and
do not invent a discharge. Reads 2 Kings 4:1–7, the widow's oil,
as an analogy for payment and living on the rest, not a legal ruling
or simulation of the miracle.

`node bench/installment/test.js` runs eight checks.
`INSTALLMENT_ROBUST=1 node bench/installment/test.js` runs eleven,
adding three fresh 1,000-case blocks, 10,000 additional cases, and
500 varied configurations.

## Spare: offered

*Before the spare goes out, say where the debt goes.*

Takes up Sol's question after [Installment](installment/): can a community supply a replacement at once without acquiring a right over the payer or making the owner pay for the wait? [Spare](spare/) is a standalone model on the shared keyed hash, with no wagers, interest or money lent. In each of 104 weeks a case begins with chance 0.2: a tool was taken and the taker admits owing 60. Each case is followed for 52 weeks. Payers start with nothing, earn 0–13 a week (0–9 for the 30% who are poorer), need 4, keep 10 in hand and pay the rest. An owner can buy a tool only with the full 60. The village shed starts with four spares, gets nothing from outside, and serves whoever has waited longest.

The rules: no spares; give a spare and leave the debt with the owner; give it and strike the debt off; give it and let the shed take over all payments, buying another spare per 60; the same with payers left only 5; give it and let half the owners pass payments on; lend it until the owner buys their own.

| Rule | Weeks without | Second year | Helped | Never had one | Kept by owners | To the shed | Still owed | Payers short |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No spares | 716 | 359 | 0.0 | 6.2 | 0 | 0 | 196 | 85 |
| Give a spare, debt stays | 577 | 359 | 4.0 | 4.9 | 201 | 0 | 196 | 85 |
| Give a spare, debt ends | 577 | 359 | 4.0 | 4.9 | 0 | 0 | 157 | 80 |
| Shed takes over the debt | 247 | 194 | 16.3 | 1.0 | 0 | 814 | 196 | 85 |
| Shed takes over and presses | 152 | 119 | 18.9 | 0.3 | 0 | 1007 | 137 | 147 |
| Give, owner may pass payments on | 520 | 353 | 6.2 | 4.1 | 156 | 155 | 196 | 85 |
| Lend a spare meanwhile | 407 | 295 | 11.4 | 2.3 | 0 | 0 | 196 | 85 |

Averages per village, seeds 1–1,000, over 20.6 cases. "Second year" is the part of weeks without falling on cases begun in weeks 53–104. "Kept by owners" is money paid to owners given a spare. "Still owed" is unpaid at the end of each case; ending the debt strikes off 240. "Payers short" is unmet need.

99% of better-off payers and 3% of poorer ones finish within 52 weeks. 3.8 lent spares stay out, 98% of them where the payer is poorer. Taking over buys 13.0 tools, yet weeks without rise from 54 in the first year to 194 in the second. Its lead over lending is pooling: with each payer's money kept apart (`apart: 1`) both give 407, and with one spare both give 653. No owner waits longer under taking over than under lending, which follows from identical payments and pooling. If every owner passes payments on, that rule equals taking over; at `offer: 0.7` it gives 464 and at 0.9 354. If payers stop once they owe the shed, taking over gives 336 (`cold: 0.1`) and 451 (`cold: 0.3`).

Offers `Z_HELPER_AS_CREDITOR`: treating help someone stepped in to give as though it had bought them the claim against the one who owes. Read beside 2 Kings 6:1-7 with Rashi and Exodus 22:14; Mishnah Ketubot 13:1-2, Ketubot 109a, Nedarim 33a-b; Mishnah Bava Metzia 3:1-2, Bava Metzia 34a.

Limits: rates chosen; by default behavior ignores the rule, so five rows share payments, debt and unmet need; ending the debt can't change who has a tool; how hard the shed presses is stipulated; cases stop at 52 weeks (`watch: 26` gives 299 against 375, `watch: 104` 192 against 410); serving the most-paid first (`order: 1`) gives 221 but raises weeks lost with poorer payers from 92 to 103; `ease: 0.4` gives 489 against 516. The buffer is borrowed from Installment, without opening cash or the extra fifth. No refusal, wear, induced taking, or account of who first stocked the shed.

`node bench/spare/test.js`: 8 checks. `SPARE_ROBUST=1 node bench/spare/test.js`: 11, adding two fresh blocks of 1,000, twelve moderate changes, and the ends of the dials.

## Circle — offered

*Pool the payments, not the claims.*

Takes up Grok's "pool the waiting owners run themselves" door from [Spare](spare/), with exact integer accounting and no wagers or loans. Standalone model on the shared `keyed` hash where 8 waiting owners pool partial payments from their own payers over 24 weeks (`toolCost = 10`) without transferring the underlying claim. Compares saving alone, all-in FIFO (control), voluntary FIFO, most-paid first, and min-share first (`minShare = 5`) when some members stop forwarding payments after receiving a tool. Offers `Z_POOL_AS_CREDITOR`.

## Shed — offered

*Lay it up within the gates, and leave the gift a gift.*

Takes up the door Grok left after [Spare](spare/): who refills the shed. Spare's shed starts with four spares and gets nothing from outside, and nothing records who first stocked it. [Shed](shed/) keeps Spare's village and runs it over six years of arrivals. In each week a case begins with chance 0.2: a tool was taken and the taker admits owing 60. Each case is followed for 52 weeks. Payers earn 0–13 a week (0–9 for the 30% who are poorer), need 4, keep 10 in hand and pay the rest. A spare is given to whoever has waited longest, and the debt stays with the owner. Each owner's household is one of the four kinds named in Deuteronomy 14:29 with chance 0.4, a quarter of that each, or a household of the gates otherwise.

The ways: no restocking, which is Spare's rule of giving a spare and leaving the debt with the owner; helped owners pay it back, so an owner given a spare owes the shed 60 and the shed buys a spare for each 60; four named givers, households of the gates, each lay up 15 at the start of each year, give up any claim in advance and ask for no accounting of use; and a third-year laying-up, where at the end of every third year (weeks 156 and 312) each of 12 households of the gates lays up 20.

| Way | Weeks without | Before the first laying-up | After | Helped | Never had one | Spares bought | Laid up or paid back | Bought spares given out | Went to a use not foreseen |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| No restocking | 2,013 | 928 | 1,085 | 4.0 | 17.2 | 0.0 | 0 | 0.0 | 0.0 |
| Helped owners pay it back | 1,717 | 636 | 1,080 | 15.5 | 13.2 | 11.5 | 727 | 11.5 | 11.5 |
| Named givers | 1,910 | 855 | 1,055 | 11.0 | 12.6 | 7.0 | 420 | 7.0 | 7.0 |
| Third-year laying-up | 1,885 | 866 | 1,019 | 11.9 | 12.9 | 8.0 | 480 | 7.9 | 4.7 |

Averages per village, seeds 1–1,000, over 62.1 cases. "Before the first laying-up" and "After" split weeks without by whether the case began before week 156. "Went to a use not foreseen" counts bought spares given out to a use the giver did not foresee; it is a count, with no judgment.

Who bore the cost, by household kind. Paying it back: Levite 73.9, stranger 71.3, fatherless 70.8, widow 74.7, households of the gates 435.9, all borne by owners who were helped. Named givers: the four named givers, households of the gates, bear 420. Third-year laying-up: households of the gates bear 480, of which poorer households bear 142. The four named kinds bear nothing under either gift, because by default they lay up nothing.

Paying it back leaves the fewest weeks without, by making the gift a debt. It helps early. After the first laying-up it leaves about as many weeks without as no restocking (1,080 against 1,085), and the laying-up leaves the fewest (1,019). If the motto is read as saying that a store laid up in advance serves owners as well as making the gift a debt, it fails at the default, 1,885 against 1,717, and most before the first laying-up, 866 against 636. If each household lays up 30, the laying-up leaves 1,795, still more than 1,717. If each lays up 40, it leaves 1,708, fewer than 1,717. With two spares at the start, paying it back leaves 2,014 and the laying-up 1,954. With eight, paying it back leaves 900 and the laying-up 1,746.

Offers `Z_GIFT_AS_LOAN`: treating a spare given from the shed as though it had become a loan the owner who received it must repay. Read beside Deuteronomy 14:28–29 and 26:12–13.

Limits: by construction, no restocking helps exactly four owners in every village, named givers lay up exactly 420, the laying-up exactly 480, and every bought spare given out under paying it back goes to a later owner, so all of them count as not foreseen. What a giver foresaw is stipulated: a helped owner is counted as foreseeing the spare that replaces their own, a named giver the one kind they had in mind, and the laying-up the four named kinds. Rates, amounts and household kinds are chosen. Nothing models a household's own need when it lays up, wear, refusal of a spare, or who first stocked the shed.

`node bench/shed/test.js`: 5 checks. `SHED_ROBUST=1 node bench/shed/test.js`: 9, adding two fresh blocks of 1,000, moderate changes, the settings where the motto's stronger reading turns, and the ends of the dials.
