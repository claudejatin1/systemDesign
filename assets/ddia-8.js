// DDIA 8: the trouble with distributed systems.
(() => {
  const { $, $$, svgEl, log, sleep } = DK;
  SD.initChapter("ddia-8");

  /* ---------- Timeouts ---------- */
  (() => {
    const upd = () => {
      const T = +$("#toT").value, C = +$("#toC").value;
      $("#toTV").textContent = T + " ms"; $("#toCV").textContent = C + "/10";
      // reply delay: lognormal-ish with heavier tail under congestion
      const delays = Array.from({ length: 1000 }, (_, i) => { const u = ((i * 7919) % 1000 + 0.5) / 1000; return 20 + 40 * Math.exp(Math.sqrt(-2 * Math.log(u)) * (0.5 + C * 0.12)) * (1 + C * 0.15); });
      const falseP = delays.filter(d => d > T).length;
      $("#toFalse").textContent = falseP; $("#toDetect").textContent = "≈ " + T + " ms";
      const svg = $("#toSvg"); svg.innerHTML = ""; const max = 3000, bins = new Array(60).fill(0);
      delays.forEach(d => bins[Math.min(59, Math.floor(d / max * 60))]++); const top = Math.max(...bins);
      bins.forEach((c, i) => svgEl("rect", { x: 10 + i * 11.3, y: 120 - c / top * 105, width: 9.5, height: c / top * 105, rx: 2, fill: (i + 1) / 60 * max > T ? "var(--bad)" : "var(--accent)" }, svg));
      const x = 10 + T / max * 680; svgEl("line", { x1: x, x2: x, y1: 5, y2: 122, stroke: "var(--text)", "stroke-dasharray": "4 3" }, svg);
      svgEl("text", { x: x + 4, y: 16, "font-size": 11, fill: "var(--text)" }, svg).textContent = "timeout";
      svgEl("text", { x: 10, y: 136, "font-size": 11, fill: "var(--muted)" }, svg).textContent = "reply delay of healthy nodes →";
    };
    $$("#s2 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Clock skew ---------- */
  (() => {
    $("#ckS").oninput = () => $("#ckSV").textContent = $("#ckS").value + " ms"; $("#ckS").oninput();
    $("#ckRun").onclick = () => {
      const s = +$("#ckS").value, lg = $("#ckLog"); lg.innerHTML = "";
      const real = 10000, tA = real + s, tB = real + 30;
      log(lg, `Real time ${real} ms: A writes x=1, stamped ${tA} by A's clock`);
      log(lg, `Real time ${real + 30} ms: B writes x=2, stamped ${tB} by B's clock`);
      const win = tA > tB ? "A (x=1)" : "B (x=2)";
      log(lg, `Replicas apply last write wins → keep ${win}`, tA > tB ? "miss" : "hit");
      log(lg, tA > tB ? `❌ B's newer write was silently discarded because A's clock runs ${s} ms fast.` : "✅ Correct this time: the skew is smaller than the gap between the writes.", tA > tB ? "miss" : "hit");
    };
  })();

  /* ---------- Fencing tokens ---------- */
  (() => {
    let busy = false;
    $("#fnRun").onclick = async () => {
      if (busy) return; busy = true; const lg = $("#fnLog"); lg.innerHTML = ""; const on = $("#fnOn").checked;
      const S = [["🔒 Lock service grants lease to Client 1, token 33", ""], ["⏸ Client 1 pauses for a long garbage collection…", ""], ["⌛ Lease expires. Lock service grants lease to Client 2, token 34", ""], ["✍️ Client 2 writes file with token 34 → accepted", "hit"], ["▶️ Client 1 wakes up, still believes it holds the lease, writes with token 33", ""],
        on ? ["🛡 Storage: 33 &lt; 34 already seen → REJECTED", "hit"] : ["💥 Storage accepts it: Client 2's data is overwritten and corrupted", "miss"]];
      for (const [t, c] of S) { log(lg, t, c); await sleep(550); }
      busy = false;
    };
  })();

  SD.flashcards([
    ["Partial failure", "Some components fail while others work; results can be unknown."],
    ["Asynchronous network", "No bound on message delay; messages may be lost."],
    ["Timeout trade-off", "Short: false positives and cascades. Long: slow failure detection."],
    ["Why do delays vary?", "Queueing at switches, OS, VMs; TCP retransmissions; noisy neighbours."],
    ["Time-of-day clock", "Wall-clock time; can jump; unsuitable for durations."],
    ["Monotonic clock", "Always increases; for measuring elapsed time on one machine."],
    ["Clock reading", "Really a confidence interval, not an exact point."],
    ["LWW with skewed clocks", "A fast clock's older write can silently beat a newer one."],
    ["Process pause", "GC, VM suspend, swapping: a process freezes and resumes unaware."],
    ["Fencing token", "Increasing number with each lease; storage rejects stale tokens."],
    ["Quorum truth", "The majority decides, e.g. whether a node is dead."],
    ["Byzantine fault", "A node lies or behaves maliciously."],
    ["Safety vs liveness", "Nothing bad ever happens vs something good eventually happens."]
  ]);
  SD.quiz("ddia-8", [
    ["You send a request and get no reply. You know…", ["The node is dead", "The request was lost", "Nothing for sure", "The reply was lost"], 2, "Any of them, or just slow."],
    ["A very short timeout risks…", ["Slow detection", "Declaring healthy-but-slow nodes dead, causing cascades", "Data loss always", "Nothing"], 1, "Extra load from moving work."],
    ["Which clock should measure a timeout?", ["Time-of-day", "Monotonic", "NTP server", "Lamport"], 1, "It never jumps."],
    ["Why is LWW dangerous across nodes?", ["Too slow", "Clock skew can drop newer writes", "Needs locks", "Uses too much disk"], 1, "Timestamps lie."],
    ["A GC pause can cause a leader to…", ["Speed up", "Act after its lease expired", "Lose its disk", "Become Byzantine"], 1, "It doesn't know time passed."],
    ["Fencing tokens work because…", ["They're encrypted", "Storage rejects writes with older tokens", "They expire", "They use NTP"], 1, "Monotonically increasing."],
    ["Who decides a node is dead?", ["The node itself", "A quorum of nodes", "The client", "The clock"], 1, "Majority rules."],
    ["Byzantine faults involve…", ["Slow disks", "Nodes sending false or malicious messages", "Network partitions", "Clock drift"], 1, "Lying nodes."],
    ["Uniqueness of a lock holder is a…", ["Liveness property", "Safety property", "Clock property", "Network property"], 1, "Nothing bad happens."],
    ["Most realistic system model for datacenters?", ["Synchronous, crash-stop", "Partially synchronous, crash-recovery", "Asynchronous, Byzantine", "Synchronous, Byzantine"], 1, "Usually bounded, sometimes not; nodes restart."]
  ]);
})();
