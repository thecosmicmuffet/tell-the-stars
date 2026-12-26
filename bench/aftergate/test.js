/* node test.js — independent accounting and small hand-worked cases */
"use strict";
const assert = require("node:assert/strict");
const m = require("./model.js");
function check(p, policy) {
  const rows = m.run(p, policy);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], prev = rows[i-1];
    for (const x of Object.values(r)) assert(Number.isInteger(x) && x >= 0);
    assert.equal(r.offered, r.admitted + r.refused);
    assert.equal(r.admitted, r.transit + r.waiting + r.settled);
    assert.equal(r.admitted * p.cost, r.paid + r.owed);
    assert(r.owed >= r.transit*p.cost);
    if (policy === "aware") assert(r.owed <= p.ceiling);
    assert(r.spent <= p.service);
    if (prev) {
      assert.equal(r.admitted - prev.admitted, r.acceptedNow);
      assert.equal(r.refused - prev.refused, r.refusedNow);
      assert.equal(r.paid - prev.paid, r.spent);
      assert.equal(r.settled - prev.settled, r.settledNow);
      assert.equal(r.incoming, i <= m.BURST ? p.load : 0);
      if (i <= p.delay) assert.equal(r.paid, 0);
    }
  }
  return rows;
}
// One packet per tick, 2 work each, 1 service each, minimum delay 2.
// At tick 3 the first packet has half its work paid but is not settled.
const tiny = {load:1, delay:2, cost:2, service:1, ceiling:3};
const a = check(tiny,"open"), b = check(tiny,"aware");
assert.equal(a[2].paid,0);
assert.equal(a[3].paid,1); assert.equal(a[3].settled,0); assert.equal(a[3].owed,5);
assert.equal(a[4].settled,1);
assert.equal(b[2].refused,1); assert.equal(b[3].admitted,2); assert.equal(b[3].owed,3);
assert.equal(b[4].refused,2); assert.equal(b[4].settled,1);
let cases = 0;
for (const load of [0,1,8,15])
for (const delay of [1,4,12])
for (const cost of [1,3,8])
for (const service of [0,1,9,24])
for (const ceiling of [0,2,48,180]) {
  const p = {load,delay,cost,service,ceiling};
  check(p,"open"); check(p,"aware"); cases+=2;
}
const d = check(m.defaults,"open"), e = check(m.defaults,"aware");
assert.equal(d[10].admitted,80); assert.equal(d[10].settled,18);
assert.equal(d[10].owed,186);
assert.equal(e[10].admitted,34); assert.equal(e[10].settled,18);
assert.equal(e[10].owed,48);
console.log("Passed hand-worked cases, defaults, and "+cases+" policy/parameter combinations.");
// Execute the browser export branch in a separate JS realm and compare all rows
// against the command-line module. This is one implementation, two entry points.
const vm = require("node:vm"), fs = require("node:fs");
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(require.resolve("./model.js"),"utf8"),context);
for (const policy of ["open","aware"]) {
  assert.equal(JSON.stringify(context.Aftergate.run(m.defaults,policy)),
               JSON.stringify(m.run(m.defaults,policy)));
}
console.log("Browser-global and Node-module entry points agree for the default ledgers.");
