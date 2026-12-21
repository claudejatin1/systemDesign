// DDIA 10: batch processing.
(() => {
  const { $, $$, fmt } = DK;
  SD.initChapter("ddia-10");

  /* ---------- Unix pipeline ---------- */
  (() => {
    const pages = ["/", "/about", "/pricing", "/blog/caching", "/blog/sharding", "/docs", "/signup"], w = [9, 2, 5, 7, 4, 6, 3];
    const lines = Array.from({ length: 60 }, (_, i) => { let r = (i * 7919 + 13) % 36, p = 0; while (r >= w[p]) { r -= w[p]; p++; } return `10.0.${i % 7}.${(i * 31) % 250} - - [21/Dec/2026:10:${String(i % 60).padStart(2, "0")}:00] "GET ${pages[p]} HTTP/1.1" 200 ${1000 + (i * 97) % 9000}`; });
    const S = [
      ["cat access.log", l => l],
      ["awk '{print $7}'", l => l.map(x => x.split(" ")[6])],
      ["sort", l => l.slice().sort()],
      ["uniq -c", l => { const o = []; l.forEach(x => { const last = o[o.length - 1]; if (last && last[1] === x) last[0]++; else o.push([1, x]); }); return o.map(([c, x]) => String(c).padStart(7) + " " + x); }],
      ["sort -rn", l => l.slice().sort((a, b) => parseInt(b) - parseInt(a))],
      ["head -n 5", l => l.slice(0, 5)]
    ];
    let k = S.length;
    const draw = () => {
      $("#upSteps").innerHTML = S.map((s, i) => `<button class="btn ${i < k ? "on" : ""}" data-i="${i}">${i + 1}. ${s[0].split(" ")[0]}</button>`).join("");
      $$("#upSteps button").forEach(b => b.onclick = () => { k = +b.dataset.i + 1; draw(); });
      $("#upCmd").textContent = S.slice(0, k).map(s => s[0]).join(" |\n  ");
      let d = lines; for (let i = 0; i < k; i++) d = S[i][1](d);
      $("#upOut").textContent = d.slice(0, 14).join("\n") + (d.length > 14 ? `\n… (${d.length} lines)` : "");
    };
    draw();
  })();

  /* ---------- MapReduce word count ---------- */
  (() => {
    const docs = ["cache the hot data", "shard the hot table", "cache misses hurt"];
    const map = docs.map(d => d.split(" ").map(w => [w, 1]));
    const all = map.flat(), R = 2, part = w => (w.charCodeAt(0) + w.length) % R;
    const shuffled = [0, 1].map(r => { const g = {}; all.filter(([w]) => part(w) === r).forEach(([w]) => (g[w] ||= []).push(1)); return Object.entries(g).sort((a, b) => a[0].localeCompare(b[0])); });
    const P = [
      ["Input", "Three input files, one per mapper, stored in the distributed filesystem.", () => docs.map((d, i) => [`Mapper ${i + 1} input`, `<span>${d}</span>`])],
      ["Map", "Each mapper emits (word, 1) for every word, independently and in parallel.", () => map.map((m, i) => [`Mapper ${i + 1}`, m.map(([w, c]) => `<span>(${w}, ${c})</span>`).join("")])],
      ["Shuffle", "Pairs are partitioned by a hash of the key, so every pair for a word lands on the same reducer, then sorted by key.", () => shuffled.map((g, r) => [`Reducer ${r + 1}`, g.map(([w, v]) => `<span class="hot">${w}: [${v.join(",")}]</span>`).join("")])],
      ["Reduce", "Each reducer sums the values for each key and writes its output file.", () => shuffled.map((g, r) => [`Output ${r + 1}`, g.map(([w, v]) => `<span class="good">${w} ${v.length}</span>`).join("")])]
    ];
    let i = 0;
    const draw = () => { $("#mrLanes").innerHTML = P[i][2]().map(([l, h]) => `<div class="ln"><b>${l}</b><div>${h}</div></div>`).join(""); $("#mrNote").innerHTML = `<b>${i + 1}/4 · ${P[i][0]}.</b> ${P[i][1]}`; };
    $("#mrNext").onclick = () => { i = (i + 1) % 4; draw(); };
    $("#mrPrev").onclick = () => { i = (i + 3) % 4; draw(); };
    draw();
  })();

  /* ---------- Join strategy ---------- */
  (() => {
    const upd = () => {
      const s = 10 ** +$("#jnS").value / 10, m = +$("#jnM").value, part = $("#jnPart").checked, hot = $("#jnHot").checked;
      $("#jnSV").textContent = s < 1 ? s.toFixed(2) : s.toFixed(1); $("#jnMV").textContent = m;
      let pick, why;
      if (s * 1.5 < m) { pick = "Broadcast hash join (map-side)"; why = `The small side (${$("#jnSV").textContent} GB) fits comfortably in each mapper's memory, so load it as a hash table everywhere and skip the shuffle.`; }
      else if (part) { pick = "Partitioned hash join (map-side)"; why = "Both inputs are partitioned the same way, so each mapper joins just its matching pair of partitions."; }
      else { pick = "Sort-merge join (reduce-side)"; why = "Nothing fits in memory and the inputs aren't co-partitioned, so shuffle both sides by key and merge in the reducers."; }
      if (hot && pick.startsWith("Sort-merge")) why += " With hot keys, spread each hot key over several reducers and replicate the other side's matching records to all of them.";
      $("#jnOut").innerHTML = `Use: <span class="r">${pick}</span><br>${why}`;
    };
    $$("#s3 input").forEach(i => i.oninput = i.onchange = upd); upd();
  })();

  SD.flashcards([
    ["Batch job", "Processes a bounded input fully; judged by throughput."],
    ["Unix philosophy", "Do one thing well; compose via a uniform interface; immutable inputs."],
    ["HDFS", "Distributed filesystem: blocks spread and replicated across machines."],
    ["Map", "Per record: emit key-value pairs."],
    ["Shuffle", "Partition by key, sort, and move pairs to reducers."],
    ["Reduce", "Process all values for one key."],
    ["Why rerun is safe", "Inputs immutable; failed tasks' output discarded."],
    ["Sort-merge join", "Reduce-side: both datasets keyed and shuffled to the same reducer."],
    ["Broadcast hash join", "Small side loaded into every mapper's memory."],
    ["Hot key handling", "Spread the key across reducers; replicate the other side."],
    ["Batch output", "Build indexes/databases as files; bulk-load them."],
    ["Dataflow engine", "Spark/Flink/Tez: whole workflow as one operator graph."],
    ["Pregel / BSP", "Graph processing in rounds of vertex messages."]
  ]);
  SD.quiz("ddia-10", [
    ["Batch jobs are judged mainly by…", ["Latency", "Throughput", "Availability", "Consistency"], 1, "How much data per unit time."],
    ["What does `sort | uniq -c` do in a pipeline?", ["Deletes lines", "Counts identical adjacent lines after sorting", "Encrypts", "Joins files"], 1, "Classic counting idiom."],
    ["Between map and reduce, the framework…", ["Compresses", "Shuffles: partitions and sorts by key", "Joins with a DB", "Replicates"], 1, "The shuffle."],
    ["Why can failed tasks just be rerun?", ["Cheap hardware", "Inputs are immutable and partial output is discarded", "No state", "They use 2PC"], 1, "Deterministic re-execution."],
    ["Best join when one side is tiny?", ["Sort-merge", "Broadcast hash join", "Nested loop over the network", "2PC"], 1, "No shuffle needed."],
    ["A hot key in a reduce-side join causes…", ["Faster jobs", "One overloaded reducer (skew)", "Data loss", "Deadlocks"], 1, "Spread it out."],
    ["Why not write to a production DB row by row from a batch job?", ["It's illegal", "Slow, overloads the DB, and breaks clean reruns", "No reason", "DBs can't accept writes"], 1, "Build files and bulk-load."],
    ["Main inefficiency of MapReduce workflows?", ["No sorting", "Materialising every intermediate result to the DFS", "No fault tolerance", "Single machine"], 1, "Dataflow engines avoid it."],
    ["Which is a dataflow engine?", ["MySQL", "Spark", "Redis", "Nginx"], 1, "Also Flink and Tez."],
    ["Pregel processes graphs by…", ["SQL joins", "Rounds of messages between vertices", "Random walks only", "MapReduce only"], 1, "Bulk synchronous parallel."]
  ]);
})();
