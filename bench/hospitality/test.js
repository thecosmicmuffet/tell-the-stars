#!/usr/bin/env node
"use strict";

const Hospitality = require("./model.js");

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exit(1);
  }
}

// Basic identities
const r = Hospitality.run({ duration: 20, senderRate: 2, policy: "forced", service: 1 });
assert(r.totals.offered > 0, "offered something");
assert(r.totals.settled <= r.totals.offered, "settled <= offered");
assert(r.totals.offered === r.totals.settled + r.totals.finalReceiver + r.totals.refused, "conservation of packets");

// Holding advances clock
const h = Hospitality.run({ duration: 10, senderRate: 1, prepNeeded: 3, bufferCap: 2, policy: "holding", service: 0 });
assert(h.totals.senderClock > 0, "holding advances sender clock");
assert(h.totals.settled === 0, "no service means no settlement");

// Refusing refuses when over ceiling
const ref = Hospitality.run({ duration: 15, senderRate: 1, ceiling: 2, service: 0, policy: "refusing" });
assert(ref.totals.refused > 0, "refusing does refuse");

console.log("All tests passed.");
console.log("Sample holding totals:", Hospitality.run({ policy: "holding" }).totals);
