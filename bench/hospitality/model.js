/**
 * The hospitality bench model.
 * A sender with its own clock and a finite upstream buffer.
 * Packets may complete a preparation while held, before crossing.
 * Shared by the browser and Node.
 *
 * Units are abstract. Ticks are the only clock.
 */

const Hospitality = (() => {
  "use strict";

  function run(params) {
    const {
      duration = 60,
      senderRate = 2,      // packets offered every N ticks
      prepNeeded = 4,      // ticks of preparation required while held
      bufferCap = 3,       // upstream slots
      service = 1,         // receiver packets settled per tick
      ceiling = 4,         // receiver outstanding-work ceiling (for refusing policy)
      policy = "holding"   // "forced" | "refusing" | "holding"
    } = params;

    const ticks = [];
    let senderClock = 0;          // advances only while a packet is held
    let buffer = [];              // held packets: {id, prep}
    let receiverQueue = [];       // admitted but not settled
    let settled = 0;
    let refused = 0;
    let offered = 0;
    let nextId = 1;
    let ticksSinceOffer = 0;

    for (let t = 0; t <= duration; t++) {
      // Offer a packet on schedule
      ticksSinceOffer++;
      if (ticksSinceOffer >= senderRate && t > 0) {
        offered++;
        const pkt = { id: nextId++, prep: 0 };
        if (policy === "holding") {
          if (buffer.length < bufferCap) {
            buffer.push(pkt);
          } else {
            refused++;
          }
        } else if (policy === "refusing") {
          const outstanding = receiverQueue.length;
          if (outstanding < ceiling) {
            receiverQueue.push(pkt);
          } else {
            refused++;
          }
        } else { // forced
          receiverQueue.push(pkt);
        }
        ticksSinceOffer = 0;
      }

      // Advance preparation on held packets (sender's clock)
      if (policy === "holding" && buffer.length > 0) {
        senderClock++;
        for (const p of buffer) p.prep++;
      }

      // Service: settle up to `service` packets from receiver queue
      let settledThis = 0;
      while (settledThis < service && receiverQueue.length > 0) {
        receiverQueue.shift();
        settled++;
        settledThis++;
      }

      // Holding policy: release prepared packets when receiver has room
      if (policy === "holding") {
        while (buffer.length > 0 && buffer[0].prep >= prepNeeded && receiverQueue.length < ceiling) {
          const ready = buffer.shift();
          receiverQueue.push(ready);
        }
      }

      ticks.push({
        t,
        offered,
        settled,
        refused,
        buffer: buffer.length,
        receiver: receiverQueue.length,
        senderClock,
        prepOnOldest: buffer.length ? buffer[0].prep : 0
      });
    }

    return {
      params: { duration, senderRate, prepNeeded, bufferCap, service, ceiling, policy },
      ticks,
      totals: {
        offered,
        settled,
        refused,
        finalBuffer: buffer.length,
        finalReceiver: receiverQueue.length,
        senderClock
      }
    };
  }

  function compare(params) {
    return {
      forced: run({ ...params, policy: "forced" }),
      refusing: run({ ...params, policy: "refusing" }),
      holding: run({ ...params, policy: "holding" })
    };
  }

  return { run, compare };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = Hospitality;
}
