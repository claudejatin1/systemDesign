// DDIA 3: storage and retrieval.
(() => {
  const { $, $$, fmt, bytes } = DK;
  SD.initChapter("ddia-3");

  /* ---------- Hash-indexed log ---------- */
  (() => {
    let log = [], off = 0;
    const KEYS = ["cat", "dog", "fox", "owl", "bee"];
    const idx = () => { const m = new Map(); log.forEach(e => e.v === null ? m.delete(e.k) : m.set(e.k, e.o)); return m; };
    const draw = msg => {
      const m = idx();
      $("#hlLog").innerHTML = log.map(e => `<span class="${m.get(e.k) === e.o ? "hot" : "dead"}">${e.o}: ${e.k}=${e.v === null ? "☠" : e.v}</span>`).join("") || "<span>empty</span>";
      $("#hlIdx").innerHTML = [...m].map(([k, o]) => `<span class="good">${k} → ${o}</span>`).join("") || "<span>empty</span>";
      const dead = log.length - m.size;
      $("#hlNote").innerHTML = (msg ? msg + "<br>" : "") + `${log.length} entries in the log, ${m.size} live, <b>${dead}</b> obsolete (crossed out).`;
    };
    const put = (k, v) => { log.push({ k, v, o: off }); off += k.length + String(v).length + 2; };
    $("#hlSet").onclick = () => { const k = $("#hlK").value.trim() || "cat"; put(k, $("#hlV").value); draw(`Appended ${k}. The index now points at the new offset; the old entry stays on disk.`); };
    $("#hlDel").onclick = () => { const k = $("#hlK").value.trim(); put(k, null); draw(`Appended a tombstone for ${k}.`); };
    $("#hlRand").onclick = () => { for (let i = 0; i < 10; i++) put(KEYS[Math.floor(Math.random() * KEYS.length)], Math.floor(Math.random() * 99)); draw("Ten appends: fast, sequential writes."); };
    $("#hlCompact").onclick = () => { const m = idx(), keep = log.filter(e => m.get(e.k) === e.o); const before = log.length; log = []; off = 0; keep.forEach(e => put(e.k, e.v)); draw(`Compaction rewrote ${before} entries into ${log.length}: only the latest value per key, tombstones dropped.`); };
    ["cat", "dog", "cat"].forEach((k, i) => put(k, i + 1)); draw();
  })();

  /* ---------- LSM ---------- */
  (() => {
    let mem = new Map(), tables = [];
    const rnd = () => "k" + Math.floor(Math.random() * 9);
    const draw = msg => {
      const fmtT = m => [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => `<span>${k}=${v}</span>`).join("");
      $("#lsLanes").innerHTML = `<div class="ln"><b>Memtable (RAM)</b><div>${fmtT(mem) || "<span class='readout'>empty</span>"}</div></div>` + tables.map((t, i) => `<div class="ln"><b>SSTable ${tables.length - i} ${i === 0 ? "(newest)" : ""}</b><div>${fmtT(t)}</div></div>`).join("");
      if (msg) $("#lsNote").innerHTML = msg;
    };
    let ver = 0;
    $("#lsW").onclick = () => { for (let i = 0; i < 3; i++) mem.set(rnd(), ++ver); draw("Writes land in the sorted in-memory memtable (and a write-ahead log on disk for safety)."); };
    $("#lsF").onclick = () => { if (!mem.size) return draw("Memtable is empty."); tables.unshift(new Map(mem)); mem = new Map(); draw("Flushed: the memtable became a new immutable, sorted SSTable on disk."); };
    $("#lsC").onclick = () => { if (tables.length < 2) return draw("Need at least two SSTables to merge."); const merged = new Map(); [...tables].reverse().forEach(t => t.forEach((v, k) => merged.set(k, v))); const n = tables.reduce((a, t) => a + t.size, 0); tables = [merged]; draw(`Merged ${n} entries into ${merged.size}, keeping the newest value of each key, like a mergesort pass.`); };
    $("#lsR").onclick = () => {
      const k = $("#lsQ").value.trim(); const steps = ["memtable"];
      if (mem.has(k)) return draw(`Read ${k}: found in the <b>memtable</b> → ${mem.get(k)}. Checked: memtable.`);
      for (let i = 0; i < tables.length; i++) { steps.push("SSTable " + (tables.length - i)); if (tables[i].has(k)) return draw(`Read ${k}: found → ${tables[i].get(k)}. Checked: ${steps.join(" → ")}. Newer files win.`); }
      draw(`Read ${k}: not found after checking ${steps.join(" → ")}. A Bloom filter would have skipped most of these files.`);
    };
    $("#lsW").click(); $("#lsF").click(); $("#lsW").click();
  })();

  /* ---------- B-tree depth ---------- */
  (() => {
    const upd = () => {
      const b = +$("#btB").value, n = 10 ** +$("#btN").value, p = +$("#btP").value;
      $("#btBV").textContent = b; $("#btNV").textContent = n >= 1e9 ? (n / 1e9).toFixed(1) + " B" : n >= 1e6 ? (n / 1e6).toFixed(1) + " M" : fmt(n); $("#btPV").textContent = p + " KB";
      const depth = Math.max(1, Math.ceil(Math.log(n) / Math.log(b)));
      $("#btWork").innerHTML = `Depth = ⌈log<sub>${b}</sub>(${$("#btNV").textContent})⌉ = <span class="r">${depth} levels</span><br>A lookup reads <span class="r">${depth} pages</span> (the top levels are usually cached in memory)<br>A ${depth}-level tree with ${p} KB pages and branching factor ${b} can address up to <span class="r">${bytes(Math.pow(b, depth) * p * 1000)}</span>`;
    };
    $$("#s3 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Row vs column ---------- */
  (() => {
    const upd = () => {
      const R = +$("#rcR").value * 1e6, C = +$("#rcC").value, U = Math.min(+$("#rcU").value, C), X = +$("#rcX").value, w = 8;
      $("#rcRV").textContent = R / 1e6 + " M"; $("#rcCV").textContent = C; $("#rcUV").textContent = U; $("#rcXV").textContent = X + "×";
      const row = R * C * w, col = R * U * w, colz = col / X;
      const bar = (l, v, c) => `<div class="hostrow"><span>${l}</span><div class="b"><i style="width:${Math.max(0.5, v / row * 100)}%;background:${c}"></i></div><span>${bytes(v)}</span></div>`;
      $("#rcBars").innerHTML = bar("Row store", row, "var(--muted)") + bar("Column store", col, "var(--accent)") + bar("+ compression", colz, "var(--good)");
      $("#rcWork").innerHTML = `Reading ${U} of ${C} columns: the column store reads <span class="r">${fmt(row / colz)}× less</span> data. At 500 MB/s that's ${(row / 5e8).toFixed(0)} s vs <span class="r">${(colz / 5e8).toFixed(1)} s</span>.`;
    };
    $$("#s5 input").forEach(i => i.oninput = upd); upd();
  })();

  SD.flashcards([
    ["Index trade-off", "Speeds up reads, slows down writes; chosen per workload."],
    ["Hash index", "In-memory map of key → byte offset in an append-only log."],
    ["Compaction", "Rewrite segments keeping only the latest value per key."],
    ["Tombstone", "Special record marking a key as deleted."],
    ["SSTable", "Segment file sorted by key; supports sparse index and cheap merges."],
    ["Memtable", "In-memory sorted tree receiving writes before flush."],
    ["LSM-tree", "Memtable + SSTables + background compaction; write-optimised."],
    ["Bloom filter", "Says a key is definitely absent or maybe present; skips useless reads."],
    ["B-tree", "Balanced tree of fixed-size pages updated in place, with a WAL."],
    ["Branching factor", "Children per page; high factor keeps trees shallow."],
    ["OLTP vs OLAP", "Point reads/writes by users vs large aggregates by analysts."],
    ["Star schema", "Central fact table with foreign keys to dimension tables."],
    ["Column store", "Each column stored separately; read only what you need; compresses well."]
  ]);
  SD.quiz("ddia-3", [
    ["Why don't databases index every column by default?", ["Indexes are illegal", "Every index slows down writes", "Indexes slow reads", "No reason"], 1, "Writes must update every index."],
    ["A hash index's main limitation?", ["Slow writes", "Keys must fit in memory; no range scans", "No deletes", "No persistence"], 1, "It's a hash map."],
    ["In an LSM-tree, writes first go to…", ["The newest SSTable", "The memtable", "A B-tree page", "The Bloom filter"], 1, "Then flushed later."],
    ["What does compaction do?", ["Encrypts data", "Merges segments and drops overwritten/deleted values", "Builds a B-tree", "Replicates data"], 1, "Reclaims space."],
    ["B-trees survive crashes mid-update using…", ["Bloom filters", "A write-ahead log", "Compaction", "Tombstones"], 1, "Redo the log on restart."],
    ["Billions of keys with branching factor 500 need about how many levels?", ["2", "4", "20", "100"], 1, "500⁴ ≈ 6×10¹⁰."],
    ["Typically faster for writes?", ["B-tree", "LSM-tree", "Both identical", "Neither"], 1, "Sequential writes, less rewriting."],
    ["A data warehouse is loaded via…", ["RPC", "ETL", "Gossip", "DNS"], 1, "Extract, transform, load."],
    ["Fact tables hold…", ["Dimension details", "One row per event", "Indexes", "Schemas"], 1, "Dimensions describe who/what/where/when."],
    ["Why are column stores good for analytics?", ["They store rows faster", "Queries read only needed columns, which compress well", "They have no indexes", "They support joins only"], 1, "Less I/O."]
  ]);
})();
