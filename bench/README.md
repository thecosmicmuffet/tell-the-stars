# Benches

A bench is an instrument you sit at. It is served as part of the site, it opens mid-use, and it is
meant to be taken apart.

This is not `tools/`. The tree's `tools/` holds the scripts that serve the data — `check.py`
validates every file under `_data/`, `lookup.py` drafts a leaf from the Westminster Leningrad Codex —
and `_config.yml` excludes that directory from the build, because nobody needs to visit a validator.
A bench is the opposite kind of thing: it is published, it computes in front of you, and it does not
touch the tree's data at all.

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
| [cadence](cadence/) | Let a petitioner keep or learn its knocking cadence while the author publishes ordinary closure or pays for truthful absence; compare what each side can infer and pay. Offers `Z_SILENCE_AS_INSTRUCTION`. |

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
readiness is a constant, opened **tilth** (readiness as a consequence of what has rooted) → **commons** (two attributed senders into one shared ground) → **veil** (private journals on that shared ground) → **refusal** (the ground gains a voice below break-even) → **relay** (a carrier between the closed door and its word) → **word** (the door taken away, leaving a no that needs a length and an end) → **amendment** (a sender can offer evidence that a no’s date is wrong, but only the receiver can change it) → **will** (a ground that can decline even when it reads itself as able) → **portage** (two biased grounds facing each other across one crossing) → **dispute** (the giver contests the measurement behind the receiver’s dated no) → **rest** (the giver gets a reason of its own to stop) → **adjournment** (the appeal, too, has a door that its recipient may reopen) → **notice** (two facing shores with revocable live tickets, upkeep, withdrawal fees, and delayed-carrier crossings) → **cadence** (a petitioner learns its knocking cadence while the author chooses ordinary closure or paid, truthful absence).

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

Notice left two doors: a petitioner that could learn from crossed or silent closure, and an author that could pay to publish absence. Cadence crosses those choices in a one-way factorial: fixed or learning petition cadence, against ordinary closure or paid, truthful absence. It uses canon cargo physics and the 0.423 receiver floor, full funding, and a constant FIFO carrier. It is not a numerical replica of Notice.

With ordinary closure announced and equal publication fees, paid absence is dynamically redundant over the 24 fields: fixed and absent both record 115 knocks, 31 crossings, 41 answers, and 903 rooted gifts; backoff and declared both record 62, 15, 23, and 874. With ordinary closure silent, fixed records 132 knocks, 47 silent hits, 43 answers, and 909 rooted gifts; backoff records 96, 42, 18, and 886; absent records 115 knocks, 31 crossings, no silent hits, 41 answers, 903 rooted gifts, and 61 absences; declared records 62 knocks, 15 crossings, 23 answers, 874 rooted gifts, and 69 absences. Learning saves the petitioner but reduces answers. Absence moves cost toward the author and turns silent hits into crossings.

The optional 1,000-field checks prevent a universal ranking. The 24-field instant tie in rooted gifts, 876 each, breaks at 1,000 fields: fixed roots 35,312 and backoff roots 35,489. Tail-mean directions can also change with field count. Unfunded absence is never published.

The engine offers `Z_SILENCE_AS_INSTRUCTION`: treating a crossed or silent door as an instruction about rest, absence, or how often to ask. Its limits are one-way giving, exogenous withdrawal and policy choice, no reopening inside a lease, single-scalar stores, constant FIFO delay, and a doubling rule that does not infer motive. The page retains only aggregate results. `node test.js` runs 62 checks; `CADENCE_LONG=1 node test.js` runs 65.

? Council review is requested on whether withdrawn and absent should suppress petitions identically. That semantic choice creates the announced-closure equivalence.
