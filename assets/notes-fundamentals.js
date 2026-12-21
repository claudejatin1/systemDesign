// Notes: system design fundamentals labs.
(() => {
  const CH = "notes-fundamentals";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = (box, html, cls = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; box.prepend(d); while (box.children.length > 60) box.lastChild.remove(); };
  SD.initChapter(CH);

  /* ---------- Availability ---------- */
  (() => {
    const down = a => { const m = (1 - a) * 365.25 * 24 * 60; return m >= 1440 ? (m / 1440).toFixed(1) + " days" : m >= 60 ? (m / 60).toFixed(1) + " h" : m.toFixed(1) + " min"; };
    const pct = a => (a * 100).toFixed(4).replace(/0+$/, "").replace(/\.$/, "") + "%";
    const upd = () => {
      const a = +$("#avA").value / 100, b = +$("#avB").value / 100;
      $("#avAV").textContent = pct(a); $("#avBV").textContent = pct(b);
      const seq = a * b, par = 1 - (1 - a) * (1 - b);
      $("#avWork").innerHTML = `A alone: ${pct(a)} → down ${down(a)} per year<br>In sequence (both must work): ${pct(a)} × ${pct(b)} = <span class="r">${pct(seq)}</span> → down <span class="r">${down(seq)}</span>/year<br>In parallel (either is enough): 1 − (1−A)(1−B) = <span class="r">${pct(par)}</span> → down <span class="r">${down(par)}</span>/year`;
    };
    $$("#s3 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- SQL or NoSQL ---------- */
  (() => {
    const O = [
      ["rel", "Data is highly relational (joins)", "sql", 2], ["tx", "Need multi-row transactions", "sql", 3], ["schema", "Schema is stable and well known", "sql", 1], ["query", "Ad-hoc, complex queries", "sql", 1],
      ["semi", "Semi-structured or changing schema", "nosql", 2], ["scale", "Massive write volume / terabytes per day", "nosql", 2], ["lat", "Very high throughput, simple key lookups", "nosql", 2], ["noj", "No need for joins", "nosql", 1]
    ];
    const on = new Set(["rel", "tx"]);
    const box = $("#dbOpts");
    const draw = () => {
      box.innerHTML = O.map(([k, l]) => `<button class="btn ${on.has(k) ? "on" : ""}" data-k="${k}">${on.has(k) ? "☑" : "☐"} ${l}</button>`).join("");
      $$("button", box).forEach(b => b.onclick = () => { on.has(b.dataset.k) ? on.delete(b.dataset.k) : on.add(b.dataset.k); draw(); });
      let s = 0, n = 0; O.forEach(([k, , t, w]) => { if (on.has(k)) t === "sql" ? s += w : n += w; });
      $("#dbVerdict").textContent = !s && !n ? "Pick some traits" : s > n ? "👉 Lean relational (SQL)" : n > s ? "👉 Lean NoSQL" : "🤝 Either works: mix them (polyglot persistence)";
      $("#dbWhy").innerHTML = s > n ? "Relational databases give joins, ACID transactions and mature tooling. Scale reads with replicas and writes with sharding when needed." : n > s ? "NoSQL stores trade joins and strict transactions for flexible schemas and easy horizontal scale. Pick the type (key-value, document, wide-column, graph) by access pattern." : "Many real systems use both: SQL for core records, NoSQL for logs, sessions, feeds or analytics.";
    };
    draw();
  })();

  /* ---------- Cache strategies ---------- */
  (() => {
    const S = {
      aside: ["Cache-aside", "The app checks the cache; on a miss it reads the DB and fills the cache. Writes go to the DB and invalidate the cache. Only requested data is cached, but each miss costs three trips, and data can go stale until it expires."],
      through: ["Write-through", "The app writes to the cache, and the cache synchronously writes to the DB. Reads are always fresh, but every write is slower, and much written data is never read."],
      behind: ["Write-behind", "The app writes to the cache, which acknowledges at once and flushes to the DB later. Writes are fast, but if the cache dies before flushing, those writes are lost."],
      ahead: ["Refresh-ahead", "The cache refreshes hot entries shortly before they expire. Reads stay fast if it predicts well; wrong guesses waste work."]
    };
    let mode = "aside", cache = null, db = 1, pending = null;
    const pick = $("#csPick"), lg = $("#csLog");
    pick.innerHTML = Object.entries(S).map(([k, [l]]) => `<button class="btn ${k === mode ? "on" : ""}" data-k="${k}">${l}</button>`).join("");
    $$("button", pick).forEach(b => b.onclick = () => { mode = b.dataset.k; $$("button", pick).forEach(x => x.classList.toggle("on", x === b)); reset(); });
    const draw = ms => { $("#csCache").textContent = cache ? "v" + cache : "–"; $("#csDb").textContent = "v" + db; if (ms !== undefined) $("#csLat").textContent = ms + " ms"; $("#csNote").innerHTML = `<b>${S[mode][0]}.</b> ${S[mode][1]}`; };
    const reset = () => { cache = null; db = 1; pending = null; lg.innerHTML = ""; if (mode === "ahead") cache = 1; draw(0); };
    $("#csRead").onclick = () => {
      if (cache) { log(lg, `Read → cache hit v${cache}${cache !== db ? " (stale! DB has v" + db + ")" : ""}`, cache === db ? "hit" : "miss"); draw(1); if (mode === "ahead" && cache !== db) { cache = db; log(lg, "Refresh-ahead: cache quietly reloaded the hot key from the DB", "hit"); draw(); } }
      else { cache = db; log(lg, `Read → miss, read DB v${db}, store in cache`, "miss"); draw(12); }
    };
    $("#csWrite").onclick = () => {
      if (mode === "aside") { db++; cache = null; log(lg, `Write → DB v${db}, cache entry invalidated`); draw(10); }
      else if (mode === "through") { db++; cache = db; log(lg, `Write → cache v${db} and DB v${db} together (slower write)`); draw(14); }
      else if (mode === "behind") { cache = (cache || db) + 1; pending = cache; log(lg, `Write → cache v${cache} acknowledged at once; DB update queued`); draw(1); setTimeout(() => { if (pending) { db = pending; pending = null; log(lg, `Background flush → DB v${db}`, "hit"); draw(); } }, 2500); }
      else { db++; log(lg, `Write → DB v${db}; cache refresh scheduled before expiry`); draw(10); }
    };
    $("#csCrash").onclick = () => {
      if (pending) { log(lg, `💥 Cache crashed before flushing v${pending}: that write is LOST (DB still v${db})`, "miss"); pending = null; }
      else log(lg, "💥 Cache crashed: next reads go to the DB until it warms up", "miss");
      cache = null; draw();
    };
    $("#csReset").onclick = reset;
    reset();
  })();

  /* ---------- Back pressure ---------- */
  (() => {
    const w = $("#bpW"); const upd = () => $("#bpWV").textContent = w.value; w.oninput = upd; upd();
    let busy = false;
    $("#bpRun").onclick = async () => {
      if (busy) return; busy = true;
      let q = 0, done = 0, rej = 0, max = 0; const cap = $("#bpOn").checked ? 20 : Infinity;
      const draw = () => { $("#bpQ").innerHTML = "<span class='readout'>" + "▮".repeat(Math.min(q, 80)) + (q > 80 ? ` +${q - 80}` : "") + "</span>"; $("#bpDone").textContent = done; $("#bpRej").textContent = rej; $("#bpMax").textContent = max; };
      for (let t = 0; t < 40; t++) {
        const arrive = t < 15 ? 8 : 1;
        for (let i = 0; i < arrive; i++) q < cap ? q++ : rej++;
        const take = Math.min(q, +w.value); q -= take; done += take; max = Math.max(max, q);
        draw(); await sleep(110);
      }
      busy = false;
    };
  })();

  SD.flashcards([
    ["Performance vs scalability", "Slow for one user = performance; slow under load = scalability."],
    ["Latency vs throughput", "Time per action vs actions per time."],
    ["CAP during a partition", "Choose consistency (CP) or availability (AP)."],
    ["Eventual consistency", "Reads catch up shortly after a write; async replication."],
    ["Active-passive failover", "Standby takes over when heartbeats stop."],
    ["Availability in sequence", "Multiply: A × B (worse than either)."],
    ["Availability in parallel", "1 − (1−A)(1−B) (better than either)."],
    ["Push vs pull CDN", "Push: you upload on change. Pull: edge fetches on first request."],
    ["Layer 4 vs Layer 7 LB", "L4 uses IP/port; L7 reads request content."],
    ["Federation", "Split databases by function."],
    ["Denormalization", "Store redundant data to avoid joins."],
    ["Cache-aside", "App loads into cache on miss; invalidates on write."],
    ["Write-behind risk", "Writes lost if cache fails before flushing."],
    ["Back pressure", "Cap the queue; reject with 503 and let clients back off."],
    ["TCP vs UDP", "Reliable and ordered vs fast and fire-and-forget."],
    ["RPC vs REST", "Call actions (internal) vs manipulate resources (public)."]
  ]);

  SD.quiz(CH, [
    ["A system is fast for one user but slow at peak. That's a…", ["Performance problem", "Scalability problem", "Security problem", "DNS problem"], 1, "It degrades with load."],
    ["During a network partition, a CP system will…", ["Return stale data", "Refuse or time out rather than return possibly stale data", "Ignore the partition", "Drop all writes silently"], 1, "Consistency over availability."],
    ["Two 99.9% components in sequence give about…", ["99.99%", "99.8%", "99.9%", "100%"], 1, "0.999 × 0.999 ≈ 0.998."],
    ["Which LB can route /api and /images differently?", ["Layer 4", "Layer 7", "DNS only", "UDP"], 1, "It reads the request."],
    ["A pull CDN gets content…", ["When you upload it", "On the first request, then caches for a TTL", "Never", "From the user"], 1, "Origin fetched lazily."],
    ["Splitting into users DB and products DB is…", ["Sharding", "Federation", "Replication", "Denormalization"], 1, "Split by function."],
    ["Which cache strategy risks losing writes?", ["Cache-aside", "Write-behind", "Write-through", "Refresh-ahead"], 1, "Flush happens later."],
    ["What does back pressure do when a queue is full?", ["Grows memory", "Rejects new work so clients retry later", "Deletes old jobs", "Speeds up workers"], 1, "Protects the system."],
    ["Best protocol for a live voice call?", ["TCP", "UDP", "FTP", "SMTP"], 1, "Late packets are useless anyway."],
    ["Which HTTP verb is idempotent?", ["POST", "PUT", "PATCH", "None"], 1, "Repeating PUT gives the same result."]
  ]);
})();
