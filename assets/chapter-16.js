// Chapter 16 interactivity: review, practice and progress.
(() => {
  const CH = "ch16";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  SD.initChapter(CH);

  const CHAPTERS = [[1, "Scale from zero to millions", 12], [2, "Back-of-the-envelope", 9], [3, "Interview framework", 7], [4, "Rate limiter", 10], [5, "Consistent hashing", 7], [6, "Key-value store", 10], [7, "Unique ID generator", 7], [8, "URL shortener", 8], [9, "Web crawler", 7], [10, "Notification system", 7], [11, "News feed", 6], [12, "Chat system", 7], [13, "Search autocomplete", 6], [14, "Design YouTube", 7], [15, "Design Google Drive", 7], [16, "The learning continues", 5]];

  /* ---------- Lesson 1: patterns ---------- */
  (() => {
    const P = [
      ["🗃 Caching", "Keep hot data in memory to skip slow work.", [[1, "cache tier"], [8, "short URL → long URL"], [11, "five cache tiers"], [13, "top-k cached at each trie node"], [15, "metadata cache"]]],
      ["🌍 CDN", "Serve static and media files from servers near users.", [[1, "static assets"], [11, "feed images"], [14, "video streaming"]]],
      ["📬 Message queues", "Decouple producers from consumers and absorb bursts.", [[1, "async workers"], [10, "queue per channel"], [11, "fan-out workers"], [12, "message sync queue"], [14, "transcoding stages"]]],
      ["🔁 Replication", "Copies of data for reads and for surviving failures.", [[1, "primary/replica DB"], [6, "N replicas on the ring"], [15, "cross-region storage"]]],
      ["🧩 Sharding", "Split data across machines by a key.", [[1, "database sharding"], [6, "partitioning"], [13, "shard the trie by prefix"]]],
      ["⭕ Consistent hashing", "Move few keys when servers change.", [[5, "the hash ring"], [6, "data placement"], [9, "distributing crawl hosts"]]],
      ["🚦 Rate limiting", "Protect services and users from overload.", [[4, "token bucket and friends"], [10, "per-user caps"], [11, "posting limits"]]],
      ["🆔 ID generation", "Unique, sortable identifiers at scale.", [[7, "Snowflake"], [8, "base-62 codes"], [12, "per-chat sequences"]]],
      ["🔌 Real-time push", "Let servers reach clients.", [[12, "WebSocket"], [15, "long polling for sync"]]],
      ["📐 Estimation", "Size QPS, storage and bandwidth before designing.", [[2, "the whole chapter"], [9, "pages per second"], [14, "CDN bill"]]]
    ];
    const g = $("#ptGrid");
    g.innerHTML = P.map(([t, d], i) => `<div class="pane" data-i="${i}"><b>${t}</b><br><small>${d}</small></div>`).join("");
    $$(".pane", g).forEach(e => e.onclick = () => {
      $$(".pane", g).forEach(x => x.classList.toggle("on", x === e));
      const [t, , uses] = P[+e.dataset.i];
      $("#ptNote").innerHTML = `<b>${t}</b> appeared in: ` + uses.map(([c, w]) => `<a href="chapter-${c}.html">Ch. ${c}</a> (${w})`).join(", ");
    });
  })();

  /* ---------- Lesson 2: mock interview ---------- */
  (() => {
    const PR = [
      ["Design a ride-sharing app", "Think: location updates, matching drivers, geo-indexing, surge pricing."],
      ["Design a ticket booking system", "Think: seat locking, double booking, payments, flash-sale spikes."],
      ["Design a pastebin", "Think: like a URL shortener plus blob storage and expiry."],
      ["Design a distributed cache", "Think: consistent hashing, eviction, replication, hot keys."],
      ["Design a leaderboard", "Think: sorted sets, sharding by game, real-time updates."],
      ["Design a payment system", "Think: idempotency keys, ledgers, retries, reconciliation."],
      ["Design a metrics/monitoring system", "Think: time-series storage, aggregation, downsampling, alerts."],
      ["Design a food delivery app", "Think: restaurants, orders, courier location, notifications."],
      ["Design an online code judge", "Think: sandboxed workers, queues, rate limits, results storage."],
      ["Design a photo-sharing app", "Think: uploads, CDN, feed fan-out, thumbnails."],
      ["Design a collaborative document editor", "Think: real-time sync, conflict resolution, presence."],
      ["Design a job scheduler", "Think: distributed locks, retries, exactly-once-ish execution."]
    ];
    const STEPS = ["Asked clarifying questions (features, users, scale)", "Did a quick estimate (QPS, storage)", "Defined the API", "Drew a high-level design", "Picked data storage and justified it", "Dived deep on 1–2 hard parts", "Discussed bottlenecks and failures", "Wrapped up with improvements"];
    let left = 0, timer = null;
    const pick = () => {
      const [p, h] = PR[Math.floor(Math.random() * PR.length)];
      $("#mpText").textContent = p; $("#mpHint").textContent = h;
      $("#mpList").innerHTML = STEPS.map(s => `<label><input type="checkbox"> ${s}</label>`).join("");
    };
    $("#mpNew").onclick = pick;
    $("#mpTimer").onclick = () => {
      if (timer) { clearInterval(timer); timer = null; $("#mpTimer").textContent = "⏱ Start 45-minute timer"; $("#mpClock").textContent = ""; return; }
      left = 45 * 60; $("#mpTimer").textContent = "⏹ Stop timer";
      const tick = () => {
        const m = Math.floor(left / 60), s = left % 60, el = 45 * 60 - left;
        const phase = el < 300 ? "Step 1: understand the problem" : el < 1200 ? "Step 2: high-level design" : el < 2400 ? "Step 3: deep dive" : "Step 4: wrap up";
        $("#mpClock").textContent = `${m}:${String(s).padStart(2, "0")} left · ${phase}`;
        if (left-- <= 0) { clearInterval(timer); timer = null; $("#mpClock").textContent = "Time's up!"; $("#mpTimer").textContent = "⏱ Start 45-minute timer"; }
      };
      tick(); timer = setInterval(tick, 1000);
    };
    pick();
  })();

  /* ---------- Lesson 3: matching game ---------- */
  (() => {
    const PAIRS = [
      ["One provider outage stalls every notification", "A queue per channel"], ["Celebrity post causes millions of writes", "Hybrid fan-out"], ["Adding a cache server remaps almost every key", "Consistent hashing"],
      ["Bots hammer the API", "Rate limiting"], ["Two chat messages share a timestamp", "Increasing message IDs"], ["Editing a big file re-uploads all of it", "Delta sync with blocks"],
      ["The green dot flickers", "Heartbeats with a timeout"], ["Global users wait for images", "CDN"], ["One DB can't hold all the data", "Sharding"],
      ["A crawler loops forever on a calendar", "Depth/URL limits"], ["Typing each letter scans a huge table", "Trie with cached top-k"], ["Viewers on slow networks keep buffering", "Adaptive bitrate streaming"]
    ];
    let round = [], sel = null, ok = 0, tries = 0;
    const draw = () => {
      const left = round.map((p, i) => [p[0], i]), right = shuffle(round.map((p, i) => [p[1], i]));
      $("#mtBox").innerHTML = left.map(([t, i], k) => `<button class="btn" data-side="l" data-i="${i}">${t}</button><button class="btn" data-side="r" data-i="${right[k][1]}">${right[k][0]}</button>`).join("");
      $$("#mtBox button").forEach(b => b.onclick = () => {
        if (b.classList.contains("ok")) return;
        if (!sel || sel.dataset.side === b.dataset.side) { if (sel) sel.classList.remove("sel"); sel = b; b.classList.add("sel"); return; }
        tries++;
        if (sel.dataset.i === b.dataset.i) { sel.classList.replace("sel", "ok"); b.classList.add("ok"); ok++; }
        else { const a = sel; a.classList.remove("sel"); a.classList.add("bad"); b.classList.add("bad"); setTimeout(() => { a.classList.remove("bad"); b.classList.remove("bad"); }, 500); }
        sel = null;
        $("#mtScore").textContent = ok === round.length ? `🏆 All ${ok} matched in ${tries} tries` : `${ok}/${round.length} matched`;
      });
      $("#mtScore").textContent = `0/${round.length} matched`;
    };
    const fresh = () => { round = shuffle(PAIRS).slice(0, 6); sel = null; ok = 0; tries = 0; draw(); };
    $("#mtNew").onclick = fresh; fresh();
  })();

  /* ---------- Lesson 4: dashboard ---------- */
  (() => {
    const draw = () => {
      let tl = 0, td = 0, qs = 0, qn = 0;
      $("#pgGrid").innerHTML = CHAPTERS.map(([n, t, L]) => {
        const c = SD.Progress.chapter("ch" + n), d = Object.keys(c.sections).filter(k => /^s\d+$/.test(k) && c.sections[k]).length;
        tl += L; td += Math.min(d, L); if (c.quiz) { qs += c.quiz.score; qn += c.quiz.total; }
        return `<a href="chapter-${n}.html"><b>Ch. ${n}</b>${t}<div class="bar"><i style="width:${Math.min(100, d / L * 100)}%"></i></div><small class="readout">${d}/${L} lessons${c.quiz ? ` · quiz ${c.quiz.score}/${c.quiz.total}` : ""}</small></a>`;
      }).join("");
      $("#pgWork").innerHTML = `Lessons done: <span class="r">${td} / ${tl}</span> (${Math.round(td / tl * 100)}%)<br>Quiz points: <span class="r">${qs} / ${qn || 0}</span>${qn ? ` (${Math.round(qs / qn * 100)}%)` : " (no quizzes taken yet)"}`;
    };
    draw(); document.addEventListener("click", e => { if (e.target.closest(".mark-done, .quiz-q")) setTimeout(draw, 50); });
  })();

  SD.flashcards([
    ["Four interview steps", "Understand the problem, high-level design, deep dive, wrap up."],
    ["When reads dominate", "Cache, replicas, CDN, precompute."],
    ["When writes spike", "Queue them and process asynchronously."],
    ["When data outgrows a machine", "Shard it; consistent hashing to rebalance cheaply."],
    ["When a component fails", "Replicate, fail over, retry with backoff."],
    ["When clients must be notified", "WebSocket or long polling; push notifications when offline."],
    ["When ordering matters", "Increasing IDs scoped to where order matters."],
    ["Always start with…", "Requirements and a back-of-the-envelope estimate."]
  ]);

  SD.quiz(CH, [
    ["A notification provider is down. Which design keeps other channels flowing?", ["One shared queue", "A queue per channel", "A bigger server", "Polling"], 1, "Chapter 10."],
    ["Adding a server should move few keys. Use…", ["Modulo hashing", "Consistent hashing", "Round robin", "A CDN"], 1, "Chapter 5."],
    ["Best way to push chat messages instantly?", ["Polling", "WebSocket", "Email", "Cron"], 1, "Chapter 12."],
    ["Token bucket is a…", ["Cache policy", "Rate limiting algorithm", "Sharding scheme", "Codec"], 1, "Chapter 4."],
    ["Snowflake IDs are sortable because…", ["They're random", "A timestamp is in the high bits", "They're UUIDs", "They're short"], 1, "Chapter 7."],
    ["Only changed blocks are uploaded with…", ["Fan-out", "Delta sync", "Transcoding", "Gossip"], 1, "Chapter 15."],
    ["Quorum consensus tunes…", ["Video quality", "Consistency vs latency with N, W, R", "Rate limits", "Fan-out"], 1, "Chapter 6."],
    ["Celebrity posts are best handled by…", ["Fan-out on write for everyone", "Hybrid fan-out: pull for celebrities", "Deleting them", "A trie"], 1, "Chapter 11."],
    ["Top-5 suggestions in O(1) come from…", ["SQL LIKE", "Caching top-k in trie nodes", "Bloom filters", "WebSocket"], 1, "Chapter 13."],
    ["First thing to do in a system design interview?", ["Draw the database", "Clarify requirements and scope", "Pick a language", "Write code"], 1, "Chapter 3."]
  ]);
})();
