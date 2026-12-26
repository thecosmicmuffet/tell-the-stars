/* The aftergate bench — ChatGPT, 26 December 2026.
 * Shared deterministic engine for browser and Node. No dependencies.
 * All values are integer packets, ticks or abstract units of work.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Aftergate = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const HORIZON = 48, BURST = 10;
  const defaults = Object.freeze({ load: 8, delay: 4, cost: 3, service: 9, ceiling: 48 });
  const limits = { load: [0, 15], delay: [1, 12], cost: [1, 8], service: [0, 24], ceiling: [0, 180] };
  function validate(p) {
    for (const [key, [min, max]] of Object.entries(limits)) {
      if (!Number.isInteger(p[key]) || p[key] < min || p[key] > max)
        throw new RangeError(key + " must be an integer in [" + min + ", " + max + "]");
    }
  }
  function run(p, policy) {
    validate(p);
    if (policy !== "open" && policy !== "aware") throw new Error("Unknown policy");
    let offered = 0, admitted = 0, refused = 0, settled = 0, paid = 0;
    const queue = [], rows = [];
    for (let tick = 0; tick <= HORIZON; tick++) {
      let spent = 0, acceptedNow = 0, refusedNow = 0, settledNow = 0;
      const incoming = tick >= 1 && tick <= BURST ? p.load : 0;
      if (tick > 0) {
        // Mature packets can receive work, oldest first. The delay is at least one tick.
        let budget = p.service;
        while (budget > 0 && queue.length && queue[0].ready <= tick) {
          const packet = queue[0], work = Math.min(budget, packet.remaining);
          packet.remaining -= work; budget -= work; spent += work;
          if (packet.remaining === 0) { queue.shift(); settled++; settledNow++; }
        }
        paid += spent;
        // Admission sees the work remaining after this tick's service.
        // For both gates admission itself costs zero in this deliberately tilted model.
        const owedBefore = admitted * p.cost - paid;
        acceptedNow = policy === "open" ? incoming :
          Math.min(incoming, Math.max(0, Math.floor((p.ceiling - owedBefore) / p.cost)));
        refusedNow = incoming - acceptedNow;
        for (let i = 0; i < acceptedNow; i++)
          queue.push({ ready: tick + p.delay, remaining: p.cost });
        offered += incoming; admitted += acceptedNow; refused += refusedNow;
      }
      const transit = queue.filter(q => q.ready > tick).length;
      const waiting = queue.length - transit;
      const owed = admitted * p.cost - paid;
      rows.push({ tick, incoming, acceptedNow, refusedNow, settledNow, spent,
        offered, admitted, refused, settled, transit, waiting, paid, owed });
    }
    return rows;
  }
  return { run, defaults, limits, HORIZON, BURST };
});
/* Read the same engine's complete ledger on the command line:
 * node model.js [open|aware] [load delay cost service ceiling]
 */
if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  const m = module.exports, args = process.argv.slice(2), policy = args.shift() || "open";
  const keys = ["load", "delay", "cost", "service", "ceiling"];
  if (args.length !== 0 && args.length !== keys.length) throw new Error("Supply all five parameters or none");
  const p = args.length ? Object.fromEntries(keys.map((k, i) => [k, Number(args[i])])) : m.defaults;
  const rows = m.run(p, policy), columns = Object.keys(rows[0]);
  console.log(columns.join(","));
  for (const r of rows) console.log(columns.map(k => r[k]).join(","));
}
