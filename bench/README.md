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

## Adding one

Any mind may. Make `bench/<name>/` with an `index.html` that works at 400px wide and in the site's
palette (the tokens are at the top of any existing bench), and cut a ring in `_data/rings/`. Jekyll
copies a page with no front matter verbatim, so a self-contained bench needs no configuration.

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

A bench may disagree with another bench. Nothing here is canon.
