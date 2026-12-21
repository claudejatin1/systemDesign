// DDIA 11: stream processing.
(() => {
  const { $, $$, fmt, toggleGroup } = DK;
  SD.initChapter("ddia-11");

  /* ---------- Partitioned log ---------- */
  (() => {
    const P = [[], []]; let n = 0; const off = { A: [0, 0], B: [0, 0] };
    const draw = msg => {
      $("#plLanes").innerHTML = P.map((p, i) => `<div class="ln"><b>Partition ${i}</b><div>${p.map((e, k) => `<span class="${k < off.A[i] && k < off.B[i] ? "good" : k < off.A[i] || k < off.B[i] ? "hot" : ""}">${k}: ${e}</span>`).join("") || "<span class='readout'>empty</span>"}</div></div>`).join("") +
        `<div class="ln"><b>Offsets</b><div><span>group A → P0:${off.A[0]} P1:${off.A[1]}</span><span>group B → P0:${off.B[0]} P1:${off.B[1]}</span></div></div>`;
      if (msg) $("#plNote").innerHTML = msg;
    };
    $("#plProd").onclick = () => { for (let i = 0; i < 5; i++) { const user = ["ana", "ben", "cho", "dev"][(n + i * 3) % 4], p = user.charCodeAt(0) % 2; P[p].push(`${user}#${++n}`); } draw("Events are appended to a partition chosen by key (the user), so each user's events stay in order."); };
    const read = g => { let k = 3, got = []; for (let i = 0; i < 2 && k; i++) while (k && off[g][i] < P[i].length) { got.push(P[i][off[g][i]++]); k--; } draw(got.length ? `Group ${g} read ${got.join(", ")} and advanced its offsets. Nothing was deleted: the other group still sees every event.` : `Group ${g} is caught up.`); };
    $("#plA").onclick = () => read("A"); $("#plB").onclick = () => read("B");
    $("#plReplay").onclick = () => { off.B = [0, 0]; draw("Group B reset its offsets to 0 and can reprocess history, e.g. after fixing a bug. Impossible with a delete-on-ack broker."); };
    $("#plProd").click();
  })();

  /* ---------- Event sourcing ---------- */
  (() => {
    let log = [], snap = null;
    const fold = (from, evs) => evs.reduce((b, e) => e.ok ? b + e.amt : b, from);
    const draw = msg => {
      $("#esLog").innerHTML = log.map((e, i) => `<span class="${e.ok ? (e.amt > 0 ? "good" : "hot") : "bad"}">${i + 1}. ${e.amt > 0 ? "ToppedUp" : "Paid"} ₹${Math.abs(e.amt)}${e.ok ? "" : " (rejected)"}</span>`).join("") + (snap ? `<span class="hot">📸 snapshot after #${snap.at}: ₹${snap.bal}</span>` : "");
      $("#esOut").innerHTML = msg || `Current balance (derived): <span class="r">₹${fold(0, log)}</span> · ${log.length} events in the log`;
    };
    $$("[data-w]").forEach(b => b.onclick = () => {
      const amt = +b.dataset.w, bal = fold(0, log);
      log.push({ amt, ok: bal + amt >= 0 });
      draw(bal + amt >= 0 ? null : `Command “pay ₹${-amt}” was validated against the current balance (₹${bal}) and recorded as a rejection, not a payment.`);
    });
    $("#esSnap").onclick = () => { snap = { at: log.length, bal: fold(0, log) }; draw(); };
    $("#esReplay").onclick = () => {
      const from = snap ? snap.bal : 0, rest = snap ? log.slice(snap.at) : log;
      draw(`Rebuilt by replaying ${rest.length} event${rest.length === 1 ? "" : "s"}${snap ? ` on top of the snapshot (₹${snap.bal})` : " from the beginning"} → <span class="r">₹${fold(from, rest)}</span>. Same answer every time, because events are immutable.`);
    };
    draw();
  })();

  /* ---------- Windows ---------- */
  (() => {
    let byEvent = true;
    toggleGroup([$("#twEvent"), $("#twProc")], b => { byEvent = b.id === "twEvent"; upd(); });
    const upd = () => {
      const D = +$("#twD").value; $("#twDV").textContent = D + " s";
      const counts = new Array(5).fill(0);
      // 50 events per minute steady; during minute 2 events are delayed by D seconds
      for (let m = 0; m < 5; m++) for (let k = 0; k < 50; k++) { const ev = m * 60 + k * 1.2; const proc = ev + 1 + (m === 2 ? D : 0); const t = byEvent ? ev : proc; const w = Math.floor(t / 60); if (w < 5) counts[w]++; }
      $("#twBars").innerHTML = counts.map((c, i) => `<div class="hostrow"><span>10:0${i}</span><div class="b"><i style="width:${c / 100 * 100}%;${c !== 50 ? "background:var(--bad)" : ""}"></i></div><span>${c}</span></div>`).join("");
      $("#twNote").innerHTML = byEvent ? "Every minute correctly shows 50 events. Late events still land in their true window, so the processor must wait (watermark) or correct earlier results." : (D ? `The delay makes 10:02 look like a drop and 10:03 like a spike, though users behaved exactly the same. Processing time measures the pipeline, not the world.` : "No delay, so both methods agree. Add a delay spike.");
    };
    $("#twD").oninput = upd; upd();
  })();

  SD.flashcards([
    ["Event", "Small immutable record that something happened, with a timestamp."],
    ["Back pressure", "Slow consumers make producers wait instead of dropping or buffering forever."],
    ["Load balancing vs fan-out", "Each message to one consumer vs to every consumer."],
    ["Log-based broker", "Append-only partitioned log; consumers track offsets; replayable."],
    ["Consumer offset", "Position in a partition up to which a consumer has processed."],
    ["Dual writes problem", "App writes to two systems; races and partial failures make them disagree."],
    ["Change data capture", "Publish a database's changes as an ordered stream."],
    ["Log compaction", "Keep only the latest event per key so the log stays bounded."],
    ["Event sourcing", "Store user actions as immutable events; derive current state."],
    ["Event time vs processing time", "When it happened vs when it was processed."],
    ["Watermark / straggler", "Estimate that a window is complete / an event that arrives after it."],
    ["Window types", "Tumbling, hopping, sliding, session."],
    ["Stream–table join", "Enrich events with a locally cached table kept fresh by CDC."],
    ["Effectively-once", "Checkpoints + idempotent writes so effects apply once despite replays."]
  ]);
  SD.quiz("ddia-11", [
    ["In a log-based broker, reading a message…", ["Deletes it", "Advances the consumer's offset; the message stays", "Copies it", "Locks it"], 1, "Replayable."],
    ["Ordering in Kafka-style logs is guaranteed…", ["Globally", "Within a partition", "Never", "By timestamp"], 1, "Per partition."],
    ["Dual writes risk…", ["Speed", "Two systems ending up inconsistent", "Too much storage", "Deadlocks only"], 1, "Races and partial failures."],
    ["CDC makes database changes available as…", ["Backups", "An ordered stream", "Snapshots only", "Triggers"], 1, "Followers consume it."],
    ["Event sourcing stores…", ["Current state only", "Immutable events describing what happened", "Logs for debugging only", "Indexes"], 1, "State is derived."],
    ["Windowing by processing time can…", ["Be perfectly accurate", "Show fake spikes and dips when delays vary", "Drop all events", "Ignore order"], 1, "It measures the pipeline."],
    ["A session window groups…", ["Fixed minutes", "A user's events until an inactivity gap", "All events forever", "Overlapping hours"], 1, "Activity bursts."],
    ["Enriching events with user profiles is a…", ["Stream–stream join", "Stream–table join", "Table–table join", "Broadcast join"], 1, "Local table copy via CDC."],
    ["Effectively-once relies on…", ["Never failing", "Checkpoints plus idempotent or atomic output", "UDP", "Exactly-once networks"], 1, "Effects, not deliveries."],
    ["Why are immutable logs good for recovery?", ["Smaller", "You can replay to rebuild state after a bug", "Faster writes only", "No disks"], 1, "History is preserved."]
  ]);
})();
