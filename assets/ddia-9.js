// DDIA 9: consistency and consensus.
(() => {
  const { $, $$, log, sleep, drill } = DK;
  SD.initChapter("ddia-9");

  drill([
    { q: "x starts at 0.\nClient A writes x=1 (finishes at t=5).\nClient B starts a read at t=7 and gets 0.", a: "Not linearizable", why: "The write completed before B's read began, so B must see 1." },
    { q: "x starts at 0.\nA's write of x=1 runs from t=2 to t=10.\nB reads at t=4 → 1.\nC reads at t=6 → 0.", a: "Not linearizable", why: "Once any read has returned the new value (B), later reads (C) must not go back to the old one." },
    { q: "x starts at 0.\nA's write of x=1 runs from t=2 to t=10.\nB reads at t=4 → 0.\nC reads at t=6 → 1.", a: "Linearizable", why: "The write can take effect between t=4 and t=6; both reads overlap the write, and the order is consistent." },
    { q: "x starts at 0.\nA writes x=1 (t=1 to t=3).\nA writes x=2 (t=4 to t=6).\nB reads at t=8 → 1.", a: "Not linearizable", why: "Both writes finished before the read; the read must return 2." },
    { q: "Username 'kai' is free.\nAlice and Bob both try to claim it at the same moment.\nOne succeeds, the other gets 'taken'.", a: "Linearizable", why: "Exactly one winner, as with a single copy: what uniqueness constraints need." }
  ], ["Linearizable", "Not linearizable"], { q: "#lnQ", opts: "#lnOpts", note: "#lnNote", score: "#lnScore", next: "#lnNext" }, true);

  /* ---------- Lamport ---------- */
  (() => {
    let C = { A: 0, B: 0, C: 0 }, ev = { A: [], B: [], C: [] };
    const draw = msg => { $("#lcLanes").innerHTML = ["A", "B", "C"].map(n => `<div class="ln"><b>Node ${n} (counter ${C[n]})</b><div>${ev[n].map(e => `<span class="${e.k}">${e.t}</span>`).join("")}</div></div>`).join(""); if (msg) $("#lcNote").innerHTML = msg; };
    $$("[data-ev]").forEach(b => b.onclick = () => {
      const e = b.dataset.ev;
      if (e.length === 1) { C[e]++; ev[e].push({ t: `local (${C[e]},${e})`, k: "" }); draw(`Local event on ${e}: counter → ${C[e]}.`); }
      else {
        const [s, r] = e.split(""); C[s]++; const sent = C[s]; ev[s].push({ t: `send→${r} (${sent},${s})`, k: "hot" });
        const before = C[r]; C[r] = Math.max(C[r], sent) + 1; ev[r].push({ t: `recv←${s} (${C[r]},${r})`, k: "good" });
        draw(`${s} sends with counter ${sent}. ${r} had ${before}, takes max(${before}, ${sent}) + 1 = <b>${C[r]}</b>. The receive is guaranteed a bigger timestamp than the send.`);
      }
    });
    $("#lcReset").onclick = () => { C = { A: 0, B: 0, C: 0 }; ev = { A: [], B: [], C: [] }; draw("Reset."); };
    draw();
  })();

  /* ---------- 2PC ---------- */
  (() => {
    let busy = false;
    $("#pcRun").onclick = async () => {
      if (busy) return; busy = true; const lg = $("#pcLog"); lg.innerHTML = "";
      const no = $("#pcNo").checked, crash = $("#pcCrash").checked;
      const S = [["🧭 Coordinator: transaction T writes to A (orders DB) and B (inventory DB)", ""], ["📨 Phase 1: PREPARE sent to A and B", ""], ["A: wrote changes to disk, holds locks → votes YES", "hit"], [no ? "B: stock check failed → votes NO" : "B: wrote changes to disk, holds locks → votes YES", no ? "miss" : "hit"]];
      if (no) S.push(["🧭 Coordinator logs ABORT → tells A and B to roll back", ""], ["✅ Atomic: neither database kept the change.", "hit"]);
      else if (crash) S.push(["💥 Coordinator crashes before sending its decision", "miss"], ["A and B are IN DOUBT: they promised to commit if told, so they can't abort alone, and they can't commit without the decision.", "miss"], ["🔒 Their locks on those rows stay held. Other transactions touching them block until the coordinator recovers and reads its log.", "miss"]);
      else S.push(["🧭 Coordinator writes COMMIT to its log (point of no return)", ""], ["📨 Phase 2: COMMIT sent; A and B commit and release locks", "hit"], ["✅ Both committed. If a COMMIT message is lost, the coordinator retries forever.", "hit"]);
      for (const [t, c] of S) { log(lg, t, c); await sleep(500); }
      busy = false;
    };
  })();

  SD.flashcards([
    ["Linearizability", "System behaves as if there's one copy and each operation is atomic at one instant."],
    ["Recency guarantee", "After any read sees a new value, all later reads see it or newer."],
    ["Uses of linearizability", "Locks, leader election, uniqueness constraints, cross-channel ordering."],
    ["CAP (useful core)", "During a network partition, choose consistency or availability."],
    ["Causal consistency", "Respects happens-before; concurrent ops unordered; stays available."],
    ["Lamport timestamp", "(counter, node ID); receiver jumps to max + 1; total order consistent with causality."],
    ["Total order broadcast", "Reliable delivery of the same messages in the same order to all nodes."],
    ["2PC phases", "Prepare (vote) then commit/abort decided by the coordinator."],
    ["In doubt", "Participant voted yes but hasn't heard the decision; must wait, holding locks."],
    ["Consensus properties", "Agreement, integrity, validity, termination."],
    ["Epoch / term", "Increasing number per leader; votes prevent stale leaders' decisions."],
    ["Raft, Paxos, Zab", "Fault-tolerant consensus algorithms (really total order broadcast)."],
    ["ZooKeeper / etcd", "Coordination services: elections, locks, membership, service discovery."]
  ]);
  SD.quiz("ddia-9", [
    ["Linearizability is also called…", ["Eventual consistency", "Strong (atomic) consistency", "Causal consistency", "BASE"], 1, "Single-copy illusion."],
    ["Which replication method can't be linearizable?", ["Single-leader", "Consensus", "Multi-leader", "Synchronous single-leader"], 2, "Concurrent writes on different leaders."],
    ["During a partition, a linearizable system must…", ["Accept all writes", "Make some nodes unavailable", "Use LWW", "Drop reads"], 1, "CAP's trade-off."],
    ["Causal consistency's big advantage?", ["Total order", "Stays available during partitions and fast under delay", "Simpler than eventual", "No metadata"], 1, "Strongest model without that cost."],
    ["A Lamport clock receiver sets its counter to…", ["Its own + 1", "max(own, received) + 1", "The received value", "Wall-clock time"], 1, "Causality-preserving."],
    ["Total order broadcast is equivalent to…", ["Gossip", "Consensus", "2PC", "Sharding"], 1, "Each solves the other."],
    ["In 2PC, after voting yes, a participant…", ["Can abort any time", "Must commit if told, even after crashing", "Becomes coordinator", "Releases locks"], 1, "It made a promise."],
    ["2PC's main problem?", ["Too many messages", "Blocks if the coordinator fails", "No atomicity", "Needs clocks"], 1, "In-doubt participants hold locks."],
    ["Consensus algorithms need…", ["All nodes alive", "A majority (quorum) of nodes alive", "Synchronised clocks", "One node"], 1, "To tolerate failures."],
    ["Most apps get consensus by…", ["Writing Paxos", "Using ZooKeeper or etcd", "Using LWW", "Using DNS"], 1, "Outsource it."]
  ]);
})();
