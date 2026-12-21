// DDIA 6: partitioning.
(() => {
  const { $, $$, fmt, toggleGroup } = DK;
  SD.initChapter("ddia-6");
  const h = s => { let x = 2166136261; for (const c of String(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } x ^= x >>> 15; x = Math.imul(x, 2246822507); x ^= x >>> 13; return x >>> 0; };

  /* ---------- Range vs hash ---------- */
  (() => {
    let mode = "range";
    toggleGroup([$("#pkRange"), $("#pkHash")], b => { mode = b.id === "pkRange" ? "range" : "hash"; run(); });
    const run = () => {
      const P = 5, counts = new Array(P).fill(0);
      // partitions by month for range: Jan–Feb, Mar–May, Jun–Aug, Sep–Oct, Nov–Dec; today = Dec
      for (let i = 0; i < 600; i++) { const key = `2026-12-21T${String(i % 24).padStart(2, "0")}:${i}`; counts[mode === "range" ? 4 : h(key) % P]++; }
      const lab = ["Jan–Feb", "Mar–May", "Jun–Aug", "Sep–Oct", "Nov–Dec"];
      $("#pkBars").innerHTML = counts.map((c, i) => `<div class="hostrow"><span>P${i + 1}${mode === "range" ? " " + lab[i] : ""}</span><div class="b"><i style="width:${c / 600 * 100}%;${c > 300 ? "background:var(--bad)" : ""}"></i></div><span>${c}</span></div>`).join("");
      $("#pkNote").innerHTML = mode === "range" ? "<b>Hot spot:</b> every reading from today has a December timestamp, so one partition takes all the writes while the rest sit idle. Prefixing the key with the sensor ID would spread them." : "Hashing spreads today's writes evenly. The cost: “all readings between 9 and 10 am” must now query every partition.";
    };
    $("#pkRun").onclick = run; run();
  })();

  /* ---------- Secondary indexes ---------- */
  (() => {
    let global = false;
    toggleGroup([$("#siLocal"), $("#siGlobal")], b => { global = b.id === "siGlobal"; upd(); });
    const upd = () => {
      const P = +$("#siP").value; $("#siPV").textContent = P;
      $("#siCells").innerHTML = Array.from({ length: P }, (_, i) => `<span class="${global ? (i === h("red") % P ? "hot" : "") : "hot"}">P${i + 1}${global && i === h("red") % P ? " (index: colour=red)" : ""}</span>`).join("");
      $("#siRead").textContent = global ? 1 : P;
      $("#siWrite").textContent = global ? "1 + 1–2 index partitions" : 1;
    };
    $("#siP").oninput = upd; upd();
  })();

  /* ---------- Rebalancing ---------- */
  (() => {
    let fixed = false;
    toggleGroup([$("#rbMod"), $("#rbFixed")], b => { fixed = b.id === "rbFixed"; $("#rbMoved").textContent = "–"; $("#rbNote").textContent = ""; });
    $("#rbAdd").onclick = () => {
      let moved = 0;
      if (!fixed) { for (let k = 0; k < 10000; k++) if (h("key" + k) % 4 !== h("key" + k) % 5) moved++; }
      else {
        const owner4 = p => p % 4, owner5 = new Array(64); for (let p = 0; p < 64; p++) owner5[p] = owner4(p);
        let need = Math.floor(64 / 5), counts = [16, 16, 16, 16]; for (let p = 63; p >= 0 && need > 0; p--) { const o = owner5[p]; if (counts[o] > 13) { owner5[p] = 4; counts[o]--; need--; } }
        for (let k = 0; k < 10000; k++) { const p = h("key" + k) % 64; if (owner5[p] !== owner4(p)) moved++; }
      }
      $("#rbMoved").textContent = fmt(moved);
      $("#rbNote").innerHTML = fixed ? "The new node took a few whole partitions from each existing node. Keys never change partition; only about a fifth of them moved, close to the minimum." : "<b>About 80% of keys moved</b>, because almost every key's <code>hash mod 4</code> differs from its <code>hash mod 5</code>. That's a huge, needless data migration.";
    };
  })();

  SD.flashcards([
    ["Partition / shard", "A subset of the data acting as a small database of its own."],
    ["Skew", "Uneven data or load across partitions."],
    ["Hot spot", "A partition with disproportionately high load."],
    ["Key-range partitioning", "Continuous key ranges per partition; good range scans, risk of hot spots."],
    ["Hash partitioning", "Partition by hash of key; even spread, poor range queries."],
    ["Compound key", "Hash the first part to pick the partition; sort by the rest within it."],
    ["Local secondary index", "Per-partition index; reads scatter/gather across all partitions."],
    ["Global secondary index", "Index partitioned by term; one-partition reads, multi-partition writes."],
    ["Why not hash mod N?", "Changing N moves nearly every key."],
    ["Fixed partitions", "Many more partitions than nodes; rebalancing moves whole partitions."],
    ["Dynamic partitioning", "Split big partitions and merge small ones automatically."],
    ["Request routing", "Any-node forwarding, routing tier, or partition-aware client; often ZooKeeper-backed."]
  ]);
  SD.quiz("ddia-6", [
    ["Timestamps as range-partition keys cause…", ["Even load", "A write hot spot on the current partition", "Faster joins", "No range scans"], 1, "All new writes share a range."],
    ["Hash partitioning's main cost?", ["Hot spots always", "Range queries hit every partition", "No replication", "Huge keys"], 1, "Neighbouring keys scatter."],
    ["Local secondary indexes make reads…", ["Single-partition", "Scatter/gather across all partitions", "Impossible", "Cached"], 1, "Each partition only knows its own data."],
    ["Global secondary indexes are often updated…", ["Synchronously always", "Asynchronously", "Never", "By clients"], 1, "Writes span partitions."],
    ["Why avoid hash mod N for rebalancing?", ["Too slow to compute", "Most keys move when N changes", "Bad hashing", "Needs ZooKeeper"], 1, "Huge migrations."],
    ["With fixed partitions, adding a node…", ["Re-hashes all keys", "Moves a few whole partitions to it", "Requires downtime", "Creates new partitions"], 1, "Key-to-partition mapping is unchanged."],
    ["Dynamic partitioning splits a partition when…", ["A node fails", "It grows past a size threshold", "Every hour", "Never"], 1, "Like B-tree page splits."],
    ["A celebrity key hot spot can be eased by…", ["Bigger disks", "Appending a random suffix to spread writes", "Range partitioning", "Fewer replicas"], 1, "Then read all variants."],
    ["Which coordination service often stores partition assignments?", ["Redis", "ZooKeeper", "Nginx", "Kafka Connect"], 1, "Routers subscribe to changes."],
    ["Fully automatic rebalancing can be risky because…", ["It's slow", "Combined with failure detection, it can overload already-struggling nodes", "It loses data", "It needs SQL"], 1, "Keep a human in the loop."]
  ]);
})();
