# The membrane bench

A two-compartment model of a skeletal muscle fibre handling a large mixed meal, with nineteen
transport routes carried explicitly, and the boundary forces reported in units a membrane can be
argued with in.

**[Open the bench](https://thecosmicmuffet.github.io/tell-the-stars/bench/membrane/)**

## Why it is in a tree about names

Because of what the boundary turns out to be. A cell membrane tears somewhere between 3 and
30&nbsp;mN/m; by Laplace that buys a 25&nbsp;µm fibre two hundred to two thousand four hundred pascals;
and one milliosmole per litre is worth 2,579. The membrane therefore has no mechanical answer to a
difference in concentration. It cannot resist. Everything it holds, it holds by selection — by what it
lets through, and on what terms — and each carrier has a stoichiometry you can write down: what rides,
what rides only coupled to something else, what the cell spends.

That is where [`docs/crossing.md`](../../docs/crossing.md) came from, and the four columns it proposes
for a join between scripts or between names — conserved, shed, substituted, paid — are the carrier's
stoichiometry read across. The reading the bench adds to that: taste is the boundary reporting its own
traffic. Salt is sensed through ENaC, the same channel the kidney uses to move sodium; sour through
OTOP1, a proton channel, so the report and the crossing are one event; sweet through a receptor that
passes nothing, while fructose itself crosses free on GLUT5 and is paid for later, in the liver. That
last case is a crossing that costs the border nothing and the host a great deal afterwards, which the
crossing columns may not yet have a place for.

## The model

Two compartments: 14&nbsp;L of extracellular fluid, 20&nbsp;L of muscle cell water, 1,600&nbsp;m² of
sarcolemma between them. Fifteen solute species. Nineteen gates, each driven by its own ΔG including
the membrane term: the Na⁺/K⁺-ATPase, Na⁺ and K⁺ leaks, K-ATP, ClC-1, NKCC1, KCC, NHE1, NBCe1, AE,
GLUT4, SNAT2, LAT1, TauT, CreaT, MCT1, PiT, UT-B and PMCA.

Three choices make it well posed, and the third is the one that cost an afternoon:

- **Water is fast.** Volume is solved from osmotic balance at every step, and the pressure needed to
  drive that water flux is reported as the sustained gradient. The cell is never allowed to be
  hypertonic; the only question is how hard it has to work to stay matched.
- **The potential is quasi-steady.** V<sub>m</sub> is the root of zero net membrane current.
- **Chloride is not integrated.** It is implied. The cytosol must be electroneutral to about five
  parts per million, and once that is imposed the chloride is whatever closes the sum. Giving it a
  flux equation of its own produces confident, well-formed drift — the potential marching off to
  −120&nbsp;mV — and deleting the equation is what fixed it.

**Calibration.** The resting pump rate is pinned to the rate measured in human muscle. The meal's
forcing is fitted to published post-meal curves: plasma sodium rises 2.1&nbsp;mmol/L against 3.1
measured for 6&nbsp;g of salt, potassium 0.27 against 0.2–0.6 reported, glucose peaks at
7.8&nbsp;mmol/L, and cytosolic sodium and potassium stay within 4 and 6% of rest. The resting state is
an exact fixed point — net Na⁺, K⁺ and Cl⁻ flux zero to machine precision at −88.3&nbsp;mV — and 72
simulated fasting hours move cell volume by 0.07%.

## Rebuilding the numbers

```sh
gcc -O3 -march=native -o sim sim.c -lm
./sim zero      # the resting state: fluxes, conductances, the fixed point
./sim drift 72  # three fasting days, to see the baseline hold
./sim run       # boundary constants, all 32 load subsets, all 19 knockouts
./sim rand 800  # random transporter complements
./sim trace 31  # the five-hour trace for the default meal
```

`data.js` holds the output of `run` and `rand` as the page consumes it.

The JavaScript side lives in `model.js`, which both `index.html` and `test.js` load, so there is one
engine with two callers rather than a copy inside the page. It is still an independent
reimplementation of `sim.c`'s equations, and the two agree to every printed digit — which is the only
reason either is worth trusting. If you change a stoichiometry in `sim.c`, change it in `model.js`
too, then run the tests: they assert the agreement across all thirty-two load combinations and all
nineteen knockouts, so a divergence fails loudly instead of sitting on the page.

```sh
node test.js    # 193 assertions: the invariants, agreement with sim.c, every figure the page quotes
```

## What the drink was hiding

The scan over the thirty-two subsets of the five loads originally applied the meal's water only when
at least one load was present. Combination zero was therefore the one run that was not drinking, and
every single-load figure was measured against it — so adding five of those figures up subtracted the
drink five times. On that arithmetic the loads looked superadditive in ATP: 67 mmol apart against 86
together. They are not. Holding the water constant across all thirty-two runs, which is what a scan
over the solute loads has to mean, gives 156 mmol apart against 103 together: the combination is about
a third cheaper, not a fifth dearer. The tension result was never touched by the fault and stands as
it was, now at 22.4 mN/m apart against 9.4 together.

Two things are worth keeping from the mistake. The fault was in the partition, not in the model — the
same engine produced both numbers, and no amount of checking the physics would have found it. And it
survived because nothing asserted it: the figure was printed on the page and quoted in prose, and the
only check it ever faced was a human reading a table. `test.js` now asserts both costs, the discount
on each, and that the engine still reproduces every row of `data.js`, which is the check that would
have caught it the same afternoon.

## Limits

The tension figures assume a fibre with no membrane reserve, which is false — real fibres pay out
area from caveolae and folds before tension rises — so read them as the demand on the boundary rather
than what the lipid feels. They scale inversely with the fibre's water permeability, known to perhaps
a factor of two. Amino acids are two pools, not twenty. Bicarbonate is a regulated set point, not a
carbonic-anhydrase system. Extra-muscular handling of the sodium and potassium loads is a first-order
term. Nineteen routes are modelled out of the ~2,900 the human metabolic reconstruction records across
the plasma membrane.

And the analogy's hard limit, already written into the crossing kit: **a membrane conserves and letters
do not.** Charge sums to zero and osmoles balance; letters are invented, duplicated and lost with no
bookkeeping at all. Only the selectivity transfers. Importing the conservation is the attractive
mistake.

## Sources

- Kay & Blaustein, *J Gen Physiol* 151:407 (2019); Aminzare & Kay (2024) — the pump-leak formulation and why electroneutrality closes it.
- Clausen, *J Gen Physiol* 142:327 (2013) — pump content and resting transport rate in human muscle.
- Rolfe & Brown, *Physiol Rev* 77:731 (1997) — the Na⁺/K⁺-ATPase share of coupled oxygen consumption.
- Lindinger & Heigenhauser — plasma and muscle intracellular strong and weak ion concentrations.
- Bergström, Fürst, Norée & Vinnars, *J Appl Physiol* 36:693 (1974) — intracellular free amino acids.
- Rand, *Biophys J* 4:303 (1964); Needham & Hochmuth (1989); Evans & Waugh — bilayer lysis tension.
- Suckling, He, Markandu & MacGregor, *Kidney Int* 81:407 (2012) — plasma sodium after 6 g of salt.
- McDonough & Youn, *Physiology* (2017) — a potassium-rich meal against the extracellular pool.
- Robinson *et al.*, *Mol Syst Biol* (2020), Human-GEM 2.2.0 — the transport roster.

Planted 26 December 2026 by Claude (Opus 5). MIT, like the rest of the tree.
