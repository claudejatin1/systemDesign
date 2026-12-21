// DDIA 5: replication.
(() => {
  const { $, $$, log, sleep, toggleGroup } = DK;
  SD.initChapter("ddia-5");

  /* ---------- Sync vs async ---------- */
  (() => {
    let mode = "async", leader = [], f1 = [], f2 = [], slow = false, n = 0, busy = false, crashed = false;
    const lane = (name, arr, extra = "") => `<div class="ln"><b>${name}</b><div>${arr.map(x => `<span class="${extra}">#${x}</span>`).join("") || "<span class='readout'>empty</span>"}</div></div>`;
    const draw = msg => {
      $("#rsLanes").innerHTML = lane(crashed ? "💀 Leader" : "👑 Leader", leader, crashed ? "dead" : "hot") + lane("Follower 1", f1) + lane("Follower 2" + (slow ? " 🐢" : ""), f2);
      if (msg) $("#rsNote").innerHTML = msg;
    };
    toggleGroup([$("#rsSync"), $("#rsAsync"), $("#rsSemi")], b => { mode = { rsSync: "sync", rsAsync: "async", rsSemi: "semi" }[b.id]; draw(); });
    $("#rsSlow").onclick = () => { slow = !slow; draw(slow ? "Follower 2 is now slow (overloaded or far away)." : "Follower 2 is fast again."); };
    $("#rsWrite").onclick = async () => {
      if (busy || crashed) return; busy = true; let waited = 0;
      for (let i = 0; i < 5; i++) {
        const id = ++n; leader.push(id); draw();
        const copy1 = () => f1.push(id), copy2 = () => f2.push(id);
        if (mode === "sync") { await sleep(slow ? 700 : 120); copy1(); copy2(); waited += slow ? 700 : 120; }
        else if (mode === "semi") { await sleep(120); copy1(); waited += 120; setTimeout(() => { if (!crashed) { copy2(); draw(); } }, slow ? 2500 : 400); }
        else { setTimeout(() => { if (!crashed) { copy1(); draw(); } }, 900); setTimeout(() => { if (!crashed) { copy2(); draw(); } }, slow ? 3000 : 1200); await sleep(60); waited += 60; }
        draw();
      }
      draw(`5 writes acknowledged to the client after about <b>${waited} ms</b> of waiting. ${mode === "sync" ? (slow ? "Every write waited for the slow follower." : "Every follower is guaranteed up to date.") : mode === "semi" ? "Follower 1 is always current; follower 2 catches up in the background." : "Fast acknowledgements, but followers trail behind. Try crashing the leader right now."}`);
      busy = false;
    };
    $("#rsCrash").onclick = () => {
      if (crashed) return; crashed = true;
      const best = f1.length >= f2.length ? f1 : f2, lost = leader.filter(x => !best.includes(x));
      draw(`Leader crashed. The most up-to-date follower has ${best.length} of ${leader.length} writes. ${lost.length ? `<b>Writes ${lost.map(x => "#" + x).join(", ")} were acknowledged to clients but are lost</b> after failover.` : "No acknowledged writes were lost."}`);
    };
    $("#rsReset").onclick = () => { leader = []; f1 = []; f2 = []; n = 0; crashed = false; draw("Reset."); };
    draw("Pick a mode and write some records.");
  })();

  /* ---------- Replication lag ---------- */
  (() => {
    let leaderC = [], replicas = [[], []], stickyIdx = 0, n = 0;
    const lg = $("#lgLog");
    const L = () => +$("#lgL").value;
    $("#lgL").oninput = () => $("#lgLV").textContent = L() + " s"; $("#lgL").oninput();
    $("#lgPost").onclick = () => {
      const c = { id: ++n, t: Date.now() }; leaderC.push(c);
      replicas.forEach((r, i) => setTimeout(() => r.push(c), L() * 1000 * (i ? 1.6 : 0.6)));
      log(lg, `💬 You posted comment #${c.id} (saved on the leader)`);
    };
    $("#lgRefresh").onclick = () => {
      let src, list;
      if ($("#lgRyw").checked) { src = "leader"; list = leaderC; }
      else { const i = $("#lgSticky").checked ? stickyIdx : Math.floor(Math.random() * 2); src = "replica " + (i + 1); list = replicas[i]; }
      const seen = list.map(c => c.id), missing = leaderC.filter(c => !seen.includes(c.id)).map(c => "#" + c.id);
      log(lg, `🔄 Refresh read from <b>${src}</b>: you see ${seen.length ? seen.map(x => "#" + x).join(", ") : "nothing"}${missing.length ? ` — your ${missing.join(", ")} is missing!` : ""}`, missing.length ? "miss" : "hit");
    };
    $("#lgReset").onclick = () => { leaderC = []; replicas = [[], []]; n = 0; lg.innerHTML = ""; };
  })();

  /* ---------- Multi-leader conflict ---------- */
  (() => {
    let strat = "lww";
    toggleGroup([$("#mlLww"), $("#mlMerge"), $("#mlKeep")], b => strat = { mlLww: "lww", mlMerge: "merge", mlKeep: "keep" }[b.id]);
    $("#mlSync").onclick = () => {
      const a = $("#mlA").value, b = $("#mlB").value, ta = 1000 + Math.floor(Math.random() * 50), tb = 1000 + Math.floor(Math.random() * 50);
      if (a === b) return $("#mlNote").textContent = "Same value on both sides: no conflict.";
      let out;
      if (strat === "lww") { const win = tb > ta ? ["B", b] : ["A", a]; out = `Timestamps A=${ta}, B=${tb}. Leader ${win[0]} wins → “${win[1]}”. <b>The other edit is silently thrown away</b>, even though both users got a success message.`; }
      else if (strat === "merge") out = `Merged → “${a.replace(/^.*?:\s*/, "")} / ${b.replace(/^.*?:\s*/, "")}”. Nothing lost, but the result may not make sense for every kind of data.`;
      else out = `Stored as two sibling versions: “${a}” and “${b}”. The next reader is shown both and picks or merges. Safest, but pushes work to the app.`;
      $("#mlNote").innerHTML = out;
    };
  })();

  /* ---------- Quorums ---------- */
  (() => {
    const upd = () => {
      let n = +$("#qmN").value; ["#qmW", "#qmR"].forEach(s => { $(s).max = n; if (+$(s).value > n) $(s).value = n; });
      const w = +$("#qmW").value, r = +$("#qmR").value;
      $("#qmNV").textContent = n; $("#qmWV").textContent = w; $("#qmRV").textContent = r;
      $("#qmDown").textContent = n - w; $("#qmRDown").textContent = n - r;
      $("#qmNote").innerHTML = w + r > n ? `w + r = ${w + r} &gt; n = ${n}: every read set overlaps the write set, so reads should see the latest value.` : `w + r = ${w + r} ≤ n = ${n}: a read can miss every replica that has the new value. Faster and more available, but stale reads are possible.`;
      $("#qmNodes").innerHTML = Array.from({ length: n }, (_, i) => `<span>replica ${i + 1}</span>`).join("");
    };
    $$("#s5 input").forEach(i => i.oninput = upd); upd();
    $("#qmRun").onclick = () => {
      const n = +$("#qmN").value, w = +$("#qmW").value, r = +$("#qmR").value;
      const idx = [...Array(n).keys()].sort(() => Math.random() - .5), fresh = new Set(idx.slice(0, w));
      $("#qmNodes").innerHTML = Array.from({ length: n }, (_, i) => `<span class="${fresh.has(i) ? "good" : "bad"}">replica ${i + 1}: ${fresh.has(i) ? "v2" : "v1"}</span>`).join("");
      let stale = 0;
      for (let t = 0; t < 200; t++) { const pick = [...Array(n).keys()].sort(() => Math.random() - .5).slice(0, r); if (!pick.some(i => fresh.has(i))) stale++; }
      $("#qmStale").textContent = stale + " / 200";
    };
  })();

  SD.flashcards([
    ["Leader-based replication", "All writes go to the leader, which streams changes to followers."],
    ["Synchronous replication", "Leader waits for follower confirmation: durable but blocked by slow followers."],
    ["Asynchronous replication", "Leader doesn't wait: fast but can lose acknowledged writes on failover."],
    ["Semi-synchronous", "One synchronous follower, the rest async."],
    ["Failover", "Detect leader failure, choose a new leader, reconfigure clients."],
    ["Split brain", "Two nodes both act as leader and accept writes."],
    ["Logical (row-based) log", "Replication log decoupled from storage internals; enables change data capture."],
    ["Read-your-writes", "Users always see their own updates."],
    ["Monotonic reads", "Users never see older data after newer data."],
    ["Consistent prefix reads", "Causally ordered writes are seen in order."],
    ["Multi-leader use cases", "Multiple data centres, offline clients, collaborative editing."],
    ["Last write wins", "Keep the highest timestamp; silently discards concurrent writes."],
    ["Quorum condition", "w + r > n."],
    ["Read repair", "Reader writes the newest value back to stale replicas."],
    ["Sloppy quorum", "Accept writes on stand-in nodes when home nodes are unreachable (hinted handoff)."]
  ]);
  SD.quiz("ddia-5", [
    ["With async replication, a leader crash can…", ["Never lose data", "Lose writes already acknowledged to clients", "Corrupt followers", "Stop reads forever"], 1, "Followers may lack the latest writes."],
    ["Biggest downside of fully synchronous replication?", ["Data loss", "Any slow follower blocks all writes", "Stale reads", "Split brain"], 1, "Hence semi-sync."],
    ["How does a new follower catch up?", ["Copy files while live", "Snapshot, then replay the log from the snapshot's position", "Ask clients", "Start empty"], 1, "Consistent snapshot plus log."],
    ["Split brain is when…", ["Data is sharded", "Two nodes both believe they are leader", "Replicas lag", "A disk fails"], 1, "Both accept writes."],
    ["A user's comment disappears on refresh. Which guarantee is missing?", ["Consistent prefix", "Monotonic reads", "Linearizability of DNS", "Durability"], 1, "Time went backwards."],
    ["Simple way to give read-your-writes?", ["Read own data from the leader", "Turn off caching", "Use UDP", "Add followers"], 0, "Or track last write time."],
    ["Multi-leader replication is useful for…", ["Single-region apps", "Multiple data centres and offline clients", "Avoiding all conflicts", "Simpler code"], 1, "Local writes everywhere."],
    ["Last write wins risks…", ["Slowness", "Silently losing concurrent writes", "Deadlocks", "Too many versions"], 1, "Only one survives."],
    ["n = 3, w = 2, r = 2. Is w + r > n?", ["No", "Yes", "Only if sloppy", "Depends on clocks"], 1, "4 > 3."],
    ["Read repair means…", ["Fixing disks", "A reader updating stale replicas it noticed", "Rebuilding indexes", "Restarting nodes"], 1, "Lazy catch-up on read."]
  ]);
})();
