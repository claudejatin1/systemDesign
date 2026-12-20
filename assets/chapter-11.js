// Chapter 11 interactivity: news feed labs.
(() => {
  const CH = "ch11";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = n => Math.round(n).toLocaleString();
  const big = n => n >= 1e9 ? +(n / 1e9).toPrecision(3) + " B" : n >= 1e6 ? +(n / 1e6).toPrecision(3) + " M" : n >= 1e3 ? +(n / 1e3).toPrecision(3) + " K" : String(Math.round(n));
  const bytes = b => { const U = ["B", "KB", "MB", "GB", "TB", "PB"]; let i = 0; while (b >= 1000 && i < U.length - 1) { b /= 1000; i++; } return +b.toPrecision(3) + " " + U[i]; };
  SD.initChapter(CH);

  /* ---------- Lesson 1: API playground ---------- */
  (() => {
    const posts = [{ id: 1, user: "leo", text: "Coffee then code ☕", t: Date.now() - 3600e3 }, { id: 2, user: "ivy", text: "Sunset from the office roof 🌇", t: Date.now() - 1800e3 }];
    const follows = { sam: ["maya", "leo", "ivy"], maya: ["leo"], leo: ["maya", "ivy"], ivy: ["maya"] };
    let next = 3; const out = $("#apOut");
    $("#apPost").onclick = () => {
      const text = $("#apText").value.trim(); if (!text) return;
      const p = { id: next++, user: $("#apUser").value, text, t: Date.now() };
      posts.push(p);
      out.textContent = `POST /v1/me/feed\nAuthorization: Bearer <${p.user}'s token>\n{ "content": ${JSON.stringify(text)} }\n\n← 201 Created  { "post_id": ${p.id} }`;
    };
    $("#apGet").onclick = () => {
      const v = $("#apViewer").value, f = follows[v];
      const feed = posts.filter(p => f.includes(p.user)).sort((a, b) => b.t - a.t).map(p => ({ post_id: p.id, author: p.user, content: p.text, minutes_ago: Math.round((Date.now() - p.t) / 60000) }));
      out.textContent = `GET /v1/me/feed\nAuthorization: Bearer <${v}'s token>\n\n← 200 OK\n` + JSON.stringify({ feed }, null, 2);
    };
  })();

  /* ---------- Lesson 2: publish stepper ---------- */
  (() => {
    const S = [
      ["📱 Client", "Maya taps <b>Post</b>. The app sends <code>POST /v1/me/feed</code> with her auth token."],
      ["⚖️ Load balancer", "The <b>load balancer</b> picks one of many stateless web servers."],
      ["🖥 Web server", "The web server <b>authenticates</b> Maya and applies a <b>rate limit</b>, which stops spam bots from posting thousands of times a minute."],
      ["📝 Post service", "The <b>post service</b> saves the post in the post database and post cache."],
      ["📣 Fan-out service", "The <b>fan-out service</b> finds Maya's followers and adds the post ID to their feeds in the news feed cache."],
      ["🔔 Notification service", "The <b>notification service</b> tells interested followers that there's something new (a push or a badge)."],
      ["✅ Done", "Maya gets a success response as soon as the post is saved. Fan-out and notifications continue <b>asynchronously</b>, so she doesn't wait for millions of writes."]
    ];
    let i = 0; const pipe = $("#pbPipe");
    pipe.innerHTML = S.map((s, k) => `<span data-k="${k}">${s[0]}</span>${k < S.length - 1 ? "<i>→</i>" : ""}`).join("");
    const draw = () => {
      $$("span", pipe).forEach((e, k) => { e.classList.toggle("on", k === i); e.classList.toggle("done", k < i); });
      $("#pbNote").innerHTML = `<b>Step ${i + 1}/${S.length}.</b> ${S[i][1]}`;
    };
    $("#pbNext").onclick = () => { i = (i + 1) % S.length; draw(); };
    $("#pbPrev").onclick = () => { i = (i - 1 + S.length) % S.length; draw(); };
    draw();
  })();

  /* ---------- Lesson 3: push vs pull vs hybrid ---------- */
  (() => {
    let mode = "push";
    const btn = { push: $("#foPush"), pull: $("#foPull"), hyb: $("#foHyb") };
    Object.entries(btn).forEach(([k, b]) => b.onclick = () => { mode = k; Object.values(btn).forEach(x => x.classList.toggle("on", x === b)); upd(); });
    const upd = () => {
      const C = 10 ** +$("#foC").value, T = 10 ** +$("#foT").value, A = +$("#foA").value / 100;
      $("#foCV").textContent = big(C); $("#foTV").textContent = big(T); $("#foAV").textContent = Math.round(A * 100) + "%";
      const following = 300, celebsFollowed = 5;
      let W, waste, R, ms, note;
      if (mode === "push") { W = C; waste = C * (1 - A); R = 1; ms = 15; note = `Instant feeds, but one celebrity post means <b>${big(C)} cache writes</b>, and ${Math.round((1 - A) * 100)}% of them go to people who won't open the app today.`; }
      else if (mode === "pull") { W = 0; waste = 0; R = following; ms = 15 + following * 0.8; note = `Posting is free, but every feed open does <b>${following} lookups</b> (one per account followed) and then merges and sorts them.`; }
      else {
        const isCeleb = C >= T;
        W = isCeleb ? 0 : C; waste = W * (1 - A); R = 1 + celebsFollowed; ms = 15 + celebsFollowed * 0.8;
        note = isCeleb ? `This account has more than ${big(T)} followers, so it's treated as a <b>celebrity</b>: no fan-out. Followers pull its posts at read time, which only adds ~${celebsFollowed} lookups per feed.` : `This account is below the ${big(T)} threshold, so its posts are pushed normally. Raise the follower count past the threshold to see the switch.`;
      }
      $("#foW").textContent = big(W); $("#foWaste").textContent = big(waste); $("#foR").textContent = fmt(R); $("#foL").textContent = Math.round(ms) + " ms";
      $("#foNote").innerHTML = note;
    };
    $$("#s3 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Lesson 4: fan-out with filters ---------- */
  (() => {
    const U = ["sam", "leo", "ivy", "noor", "raj", "kai"];
    const muted = new Set(["raj"]); const feeds = {}; U.forEach(u => feeds[u] = []);
    let pid = 100; const box = $("#fsFeeds"), n = $("#fsN");
    const draw = () => {
      $("#fsNV").textContent = n.value;
      box.innerHTML = U.map(u => `<div class="u ${muted.has(u) ? "muted" : ""}" data-u="${u}"><h5>${u}${muted.has(u) ? " · 🔇 muted maya" : ""}</h5>${feeds[u].map(id => `<div>&lt;${id}, ${u}&gt;</div>`).join("")}</div>`).join("");
      $$(".u", box).forEach(e => e.onclick = () => { const u = e.dataset.u; muted.has(u) ? muted.delete(u) : muted.add(u); draw(); });
    };
    n.oninput = () => { U.forEach(u => feeds[u] = feeds[u].slice(0, +n.value)); draw(); };
    $("#fsPost").onclick = () => {
      pid++;
      U.forEach(u => { if (!muted.has(u)) { feeds[u].unshift(pid); feeds[u] = feeds[u].slice(0, +n.value); } });
      draw();
    };
    draw();
  })();

  /* ---------- Lesson 5: hydration ---------- */
  (() => {
    const upd = () => {
      const p = +$("#hyP").value / 100, u = +$("#hyU").value / 100, batch = $("#hyBatch").checked;
      $("#hyPV").textContent = Math.round(p * 100) + "%"; $("#hyUV").textContent = Math.round(u * 100) + "%";
      const n = 20, authors = 12, cacheMs = 1, dbMs = 10;
      const pm = n * (1 - p), um = authors * (1 - u);
      const t = batch ? cacheMs * 3 + (pm > 0 ? dbMs : 0) + (um > 0 ? dbMs : 0) : cacheMs * (1 + n + authors) + (pm + um) * dbMs;
      $("#hyWork").innerHTML = `1. Feed cache → 20 post IDs<br>2. Post cache → ${fmt(n * p)} hits, <span class="r">${pm.toFixed(1)} misses</span> go to the post DB<br>3. User cache (12 distinct authors) → <span class="r">${um.toFixed(1)} misses</span> go to the user DB<br>${batch ? "Lookups are batched: one multi-get per store, run in parallel" : "Lookups are one at a time: 33 round trips"}<br>Estimated server time ≈ <span class="r">${Math.round(t)} ms</span>`;
    };
    $$("#s5 input").forEach(i => i.oninput = i.onchange = upd); upd();
  })();

  /* ---------- Lesson 6: memory ---------- */
  (() => {
    const upd = () => {
      const U = +$("#memU").value * 1e6, n = +$("#memN").value, s = +$("#memS").value * 1e3;
      $("#memUV").textContent = U / 1e6 + " M"; $("#memNV").textContent = n; $("#memSV").textContent = s / 1e3 + " KB";
      const ids = U * n * 16, full = U * n * s;
      $("#memWork").innerHTML = `IDs only:     ${U / 1e6} M users × ${n} × 16 bytes = <span class="r">${bytes(ids)}</span><br>Full posts:   ${U / 1e6} M users × ${n} × ${s / 1e3} KB = <span class="r">${bytes(full)}</span><br>Storing IDs is <span class="r">${fmt(full / ids)}× smaller</span>, and the same popular post isn't copied into millions of feeds.`;
    };
    $$("#s6 input").forEach(i => i.oninput = upd); upd();
  })();

  SD.flashcards([
    ["Feed endpoints", "POST /v1/me/feed (publish), GET /v1/me/feed (retrieve), both with an auth token."],
    ["Fan-out", "Delivering a new post to all of the author's followers' feeds."],
    ["Fan-out on write", "Push at publish time: fast reads, but hotkey problem and wasted work on inactive users."],
    ["Fan-out on read", "Pull at read time: no waste, but slow feed loads."],
    ["Hybrid fan-out", "Push for most users; followers pull celebrity posts at read time."],
    ["Graph database", "Stores friend/follower relationships; good for relationship queries."],
    ["What's in the feed cache?", "Only <post_id, user_id> pairs, trimmed to recent entries."],
    ["Hydration", "Turning post IDs into full posts with author info from post and user caches."],
    ["Media in the feed", "Served from a CDN, not the feed servers."],
    ["Rate limiting posts", "Web servers cap how often a user can post, stopping spam."],
    ["Cache tiers", "News feed, content (incl. hot), social graph, action, counters."],
    ["Why async fan-out?", "The author gets a fast response; workers spread the post in the background via a queue."]
  ]);

  SD.quiz(CH, [
    ["Fan-out on write's main weakness?", ["Slow reads", "Celebrity posts cause huge write bursts", "Needs a CDN", "Can't sort by time"], 1, "Millions of followers means millions of writes."],
    ["Fan-out on read's main weakness?", ["Write bursts", "Slow feed generation at read time", "Wasted writes", "Needs a graph DB"], 1, "Feeds are built on demand."],
    ["What does the hybrid approach do for celebrities?", ["Pushes harder", "Lets followers pull their posts at read time", "Blocks them", "Caches nothing"], 1, "Avoids the hotkey problem."],
    ["What does the news feed cache store?", ["Full posts with images", "Post IDs and user IDs", "HTML pages", "Video files"], 1, "IDs keep memory small."],
    ["Where are friend relationships best stored?", ["Blob storage", "A graph database", "The CDN", "The feed cache only"], 1, "Graph DBs suit relationship queries."],
    ["Why trim the feed cache to recent entries?", ["Legal reasons", "Few users scroll far back, so memory is saved", "To speed up writes only", "Feeds can't be longer"], 1, "Older items are rebuilt on demand."],
    ["Hydration fetches data from…", ["Only the database", "The post cache and user cache", "The client", "The load balancer"], 1, "IDs become full objects."],
    ["Images in the feed are served by…", ["Web servers", "A CDN", "The graph DB", "The fan-out service"], 1, "Static media belongs on a CDN."],
    ["Why is fan-out done asynchronously?", ["It's cheaper on disk", "So the author doesn't wait for every follower write", "To randomise order", "To skip authentication"], 1, "The queue absorbs the work."],
    ["What prevents one user flooding the system with posts?", ["Hydration", "Rate limiting at the web servers", "The CDN", "Graph DB"], 1, "Limit posts per time window."]
  ]);
})();
