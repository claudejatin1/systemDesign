// Chapter 9 interactivity: web crawler labs.
(() => {
  const CH = "ch9";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = (box, html, cls = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; box.prepend(d); while (box.children.length > 60) box.lastChild.remove(); };
  const bytes = b => { const U = ["B", "KB", "MB", "GB", "TB", "PB", "EB"]; let i = 0; while (b >= 1000 && i < U.length - 1) { b /= 1000; i++; } return +b.toPrecision(3) + " " + U[i]; };
  SD.initChapter(CH);

  /* ---------- Lesson 1 ---------- */
  (() => {
    const upd = () => {
      const n = +$("#cN").value * 1e9, s = +$("#cS").value * 1e3, y = +$("#cY").value;
      $("#cNV").textContent = n / 1e9 + " B"; $("#cSV").textContent = s / 1e3 + " KB"; $("#cYV").textContent = y;
      const qps = n / 30 / 86400, month = n * s;
      $("#cWork").innerHTML = `Avg QPS   = ${(n / 1e9)} billion / 30 days / 86,400 s ≈ <span class="r">${Math.round(qps).toLocaleString()} pages/s</span><br>Peak QPS  ≈ 2 × avg ≈ <span class="r">${Math.round(qps * 2).toLocaleString()} pages/s</span><br>Per month = ${(n / 1e9)} B × ${s / 1e3} KB = <span class="r">${bytes(month)}</span><br>${y} years   = ${bytes(month)} × 12 × ${y} = <span class="r">${bytes(month * 12 * y)}</span><br>Bandwidth ≈ ${Math.round(qps * 2).toLocaleString()} × ${s / 1e3} KB ≈ <span class="r">${bytes(qps * 2 * s)}/s</span> at peak`;
    };
    $$("#s1 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Lesson 2: pipeline ---------- */
  (() => {
    const N = {
      seed: [70, 40, "🌱 Seed URLs"], front: [230, 40, "📋 URL frontier"], dl: [400, 40, "⬇️ HTML downloader"], dns: [400, 130, "🌐 DNS resolver"],
      parse: [580, 40, "🧾 Content parser"], seen: [580, 140, "🔁 Content seen?"], store: [700, 230, "💾 Content storage"], ext: [470, 230, "🔗 URL extractor"],
      filt: [300, 290, "🚫 URL filter"], useen: [140, 230, "👀 URL seen?"], ustore: [140, 310, "🗂 URL storage"]
    };
    const STEPS = [
      ["seed", null, "Crawling starts from <b>seed URLs</b>: popular, well-connected pages, perhaps grouped by country or topic so the crawl spreads widely."],
      ["front", "seed", "Seeds go into the <b>URL frontier</b>, the to-do list of URLs waiting to be downloaded (more on its design in lessons 3–4)."],
      ["dl", "front", "The <b>HTML downloader</b> takes the next URL, e.g. <code>https://news.example.com/</code>."],
      ["dns", "dl", "It asks the <b>DNS resolver</b> for the host's IP (cached, because lookups are slow)."],
      ["parse", "dl", "The page arrives. The <b>content parser</b> checks the HTML is well-formed; broken pages are dropped here, not downstream."],
      ["seen", "parse", "<b>Content seen?</b> Compare the page's hash with stored hashes. A duplicate is discarded."],
      ["store", "seen", "New content goes to <b>content storage</b> (mostly disk; very popular pages cached in memory)."],
      ["ext", "seen", "The <b>URL extractor</b> pulls out links and turns relative paths like <code>/world</code> into absolute URLs."],
      ["filt", "ext", "The <b>URL filter</b> drops blocked sites, unwanted file types, error links and robots.txt-disallowed paths."],
      ["useen", "filt", "<b>URL seen?</b> If a URL was already visited or queued, skip it (avoids loops and duplicate work)."],
      ["ustore", "useen", "New URLs are recorded in <b>URL storage</b>…"],
      ["front", "useen", "…and added to the frontier. The loop repeats until the frontier is empty (it rarely is!)."]
    ];
    let k = 0, timer = null;
    function draw() {
      const svg = $("#plSvg"); svg.innerHTML = "";
      const visited = new Set(STEPS.slice(0, k + 1).map(s => s[0]));
      STEPS.slice(1, k + 1).forEach(([to, from], i) => {
        if (!from) return; const A = N[from], B = N[to];
        const d = `M${A[0]} ${A[1]} L${B[0]} ${B[1]}`;
        svgEl("path", { d, class: "edge" }, svg);
        if (i === k - 1) { const c = svgEl("circle", { r: 5, class: "packet" }, svg); svgEl("animateMotion", { dur: "1s", repeatCount: "indefinite", path: d }, c); }
      });
      for (const key in N) {
        const [x, y, label] = N[key];
        const g = svgEl("g", { class: "node" + (STEPS[k][0] === key ? " hot" : visited.has(key) ? " new" : "") + (visited.has(key) ? "" : "") }, svg);
        g.style.opacity = visited.has(key) ? 1 : 0.35;
        svgEl("rect", { x: x - 68, y: y - 18, width: 136, height: 36, rx: 9 }, g);
        svgEl("text", { x, y: y + 5, "text-anchor": "middle", "font-size": 12 }, g).textContent = label;
      }
      $("#plNote").innerHTML = `<b>Step ${k + 1}/${STEPS.length}.</b> ${STEPS[k][2]}`;
    }
    const stop = () => { clearInterval(timer); timer = null; $("#plAuto").textContent = "▶ Auto"; };
    $("#plNext").onclick = () => { stop(); k = Math.min(STEPS.length - 1, k + 1); draw(); };
    $("#plPrev").onclick = () => { stop(); k = Math.max(0, k - 1); draw(); };
    $("#plAuto").onclick = () => { if (timer) return stop(); if (k === STEPS.length - 1) k = 0; $("#plAuto").textContent = "⏸ Pause"; timer = setInterval(() => { if (k >= STEPS.length - 1) return stop(); k++; draw(); }, 2200); };
    draw();
  })();

  /* ---------- Lesson 3: politeness ---------- */
  (() => {
    let mode = "naive", busy = false;
    const HOSTS = ["news.example.com", "shop.example.com", "wiki.example.org", "blog.example.net"];
    const COLORS = ["#6366f1", "#10a36b", "#c98a07", "#d9443b"];
    // BFS order: pages link mostly to their own host, so the FIFO is clustered by host.
    const urls = [];
    HOSTS.forEach((h, i) => { for (let j = 0; j < 25; j++) urls.push({ h: i, u: `${h}/p${j}` }); });
    function render(peak) {
      $("#poBars").innerHTML = HOSTS.map((h, i) => `<div class="hostrow"><span style="color:${COLORS[i]};font-weight:600">${h.split(".")[0]}</span><div class="b"><i style="width:${Math.min(100, (peak[i] || 0) / 25 * 100)}%;background:${(peak[i] || 0) > 3 ? "var(--bad)" : COLORS[i]}"></i></div><span class="mono">${peak[i] || 0}/s</span></div>`).join("");
    }
    $("#poNaive").onclick = () => { mode = "naive"; $("#poNaive").classList.add("on"); $("#poPolite").classList.remove("on"); };
    $("#poPolite").onclick = () => { mode = "polite"; $("#poPolite").classList.add("on"); $("#poNaive").classList.remove("on"); };
    $("#poRun").onclick = async () => {
      if (busy) return; busy = true;
      // 8 workers, each fetch takes 0.25 s => 32 fetches/s total
      const events = []; // {t, host}
      if (mode === "naive") { urls.forEach((x, i) => events.push({ t: Math.floor(i / 8) * 250, h: x.h })); }
      else {
        const qs = HOSTS.map((_, i) => urls.filter(x => x.h === i));
        // one worker per host queue, at most one request every 350 ms per host
        qs.forEach((q, i) => q.forEach((x, j) => events.push({ t: j * 350, h: i })));
      }
      const end = 5000, peak = [0, 0, 0, 0];
      for (let t = 0; t <= end; t += 250) {
        const win = events.filter(e => e.t > t - 1000 && e.t <= t);
        HOSTS.forEach((_, i) => { peak[i] = Math.max(peak[i], win.filter(e => e.h === i).length); });
        render(peak); await sleep(60);
      }
      const done = events.filter(e => e.t <= end).length;
      $("#poNote").innerHTML = mode === "naive"
        ? `Naive BFS fetched ${done} pages, but each host got hit up to <b>${Math.max(...peak)} requests/second</b> in turn. That's way over the 3/s limit; expect throttling or a ban.`
        : `Per-host queues fetched ${done} pages in the same time, spread across all hosts in parallel, and no host ever saw more than <b>${Math.max(...peak)}/s</b>. Polite <i>and</i> still fast.`;
      busy = false;
    };
    render([0, 0, 0, 0]);
  })();

  /* ---------- Lesson 4: priority ---------- */
  (() => {
    const Q = [[], [], []], NAMES = ["🔥 High", "➖ Medium", "🐢 Low"];
    const SAMPLES = [["news.example.com/", 0], ["wiki.example.org/Main_Page", 0], ["shop.example.com/sale", 1], ["blog.example.net/2019/old-post", 2], ["forum.example.com/t/88123", 2], ["docs.example.org/api", 1], ["gov.example.gov/press", 0], ["random.example.biz/tag/misc", 2], ["news.example.com/world", 0], ["video.example.tv/watch?v=7", 1]];
    const lg = $("#prLog");
    const render = () => { $("#prQs").innerHTML = Q.map((q, i) => `<div class="q"><b style="font-family:system-ui">${NAMES[i]} (${q.length})</b>${q.map(u => `<div>${u}</div>`).join("")}</div>`).join(""); $("#prBiasV").textContent = $("#prBias").value + "×"; };
    $("#prAdd").onclick = () => { for (let i = 0; i < 8; i++) { const [u, p] = SAMPLES[Math.floor(Math.random() * SAMPLES.length)]; Q[p].push(u); } render(); log(lg, "Prioritizer scored 8 new URLs (importance, traffic, change rate) and placed them in queues."); };
    $("#prPick").onclick = () => {
      const bias = +$("#prBias").value, w = [bias, Math.sqrt(bias), 1];
      const got = [];
      for (let n = 0; n < 6; n++) {
        const avail = [0, 1, 2].filter(i => Q[i].length); if (!avail.length) break;
        const tot = avail.reduce((a, i) => a + w[i], 0); let r = Math.random() * tot, pick = avail[0];
        for (const i of avail) { if ((r -= w[i]) <= 0) { pick = i; break; } }
        got.push(`${NAMES[pick].split(" ")[0]} ${Q[pick].shift()}`);
      }
      render(); log(lg, got.length ? "Selector chose: " + got.join(" · ") : "Frontier is empty. Discover some URLs.", "hit");
    };
    $("#prBias").oninput = render; render();
  })();

  /* ---------- Lesson 5: robots ---------- */
  (() => {
    function parse(txt) {
      const groups = []; let cur = null;
      txt.split("\n").forEach(line => {
        const l = line.split("#")[0].trim(); if (!l) return;
        const [k, ...rest] = l.split(":"); const v = rest.join(":").trim(); const key = k.trim().toLowerCase();
        if (key === "user-agent") { if (!cur || cur.rules.length) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); }
        else if ((key === "allow" || key === "disallow") && cur) cur.rules.push({ allow: key === "allow", path: v });
      });
      return groups;
    }
    $("#rbTest").onclick = () => {
      const groups = parse($("#rbTxt").value), agent = $("#rbAgent").value.toLowerCase(), path = $("#rbPath").value.trim() || "/";
      const g = groups.find(x => x.agents.includes(agent)) || groups.find(x => x.agents.includes("*"));
      if (!g) return $("#rbOut").innerHTML = "No matching group: everything is allowed ✅";
      const m = g.rules.filter(r => r.path && path.startsWith(r.path)).sort((a, b) => b.path.length - a.path.length || (b.allow - a.allow))[0];
      $("#rbOut").innerHTML = `Using the group for <b>${g.agents.join(", ")}</b>. ${m ? `Longest matching rule: <code>${m.allow ? "Allow" : "Disallow"}: ${m.path}</code> → ` : "No rule matches → "}<b style="color:${!m || m.allow ? "var(--good)" : "var(--bad)"}">${!m || m.allow ? "ALLOWED ✅" : "DISALLOWED 🚫"}</b>${agent === "studybot" && g.agents.includes("studybot") ? "<br><small class='readout'>Note: a crawler follows only its most specific group, so StudyBot ignores the * rules here.</small>" : ""}`;
    };
    $("#rbTest").click();
  })();

  /* ---------- Lesson 6: dedup + traps ---------- */
  (() => {
    const lg = $("#dpLog");
    // demo site: home links to articles (some mirrored), and to a calendar that links forever
    const PAGES = {
      "/": { body: "Welcome home", links: ["/about", "/a/1", "/a/2", "/print/a/1", "/calendar/2027-01"] },
      "/about": { body: "About us", links: ["/"] },
      "/a/1": { body: "Article one text", links: ["/a/2"] },
      "/a/2": { body: "Article two text", links: ["/a/1", "/amp/a/2"] },
      "/print/a/1": { body: "Article one text", links: [] },
      "/amp/a/2": { body: "Article two text", links: [] }
    };
    const page = u => {
      if (PAGES[u]) return PAGES[u];
      const m = u.match(/^\/calendar\/(\d+)-(\d+)$/);
      if (m) { let y = +m[1], mo = +m[2] + 1; if (mo > 12) { mo = 1; y++; } return { body: "Calendar " + u, links: [`/calendar/${y}-${String(mo).padStart(2, "0")}`] }; }
      return { body: "404", links: [] };
    };
    const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(16); };
    let busy = false;
    $("#dpRun").onclick = async () => {
      if (busy) return; busy = true; lg.innerHTML = "";
      const q = [{ u: "/", d: 0 }], seenU = new Set(["/"]), seenC = new Set();
      let fetched = 0, stored = 0, dup = 0, trap = 0;
      const set = () => { $("#dpFetched").textContent = fetched; $("#dpStored").textContent = stored; $("#dpDup").textContent = dup; $("#dpTrap").textContent = trap; };
      while (q.length && fetched < 40) {
        const { u, d } = q.shift(); const p = page(u); fetched++;
        const h = hash(p.body);
        if ($("#dpHash").checked && seenC.has(h)) { dup++; log(lg, `${u} → same content hash ${h} as a stored page → skip`, "miss"); }
        else { seenC.add(h); stored++; log(lg, `${u} → stored (hash ${h})`, "hit"); }
        for (const l of p.links) {
          if (seenU.has(l)) continue;
          if ($("#dpDepth").checked && d + 1 > 4) { trap++; log(lg, `✂️ ${l} is deeper than 4 links → not queued (possible trap)`); continue; }
          seenU.add(l); q.push({ u: l, d: d + 1 });
        }
        set(); await sleep(140);
      }
      if (fetched >= 40) log(lg, "⛔ Stopped after 40 fetches. Without a depth limit, the calendar would generate pages forever.", "miss");
      else log(lg, "✅ Frontier empty: crawl finished.", "hit");
      busy = false;
    };
  })();

  SD.flashcards([
    ["Web crawler uses", "Search indexing, web archiving, web mining, web monitoring."],
    ["Seed URLs", "Starting points chosen to spread the crawl widely (e.g. by country or topic)."],
    ["URL frontier", "Data structure holding URLs to download; handles priority, politeness and persistence."],
    ["Why BFS, not DFS?", "DFS can go extremely deep; BFS with a FIFO queue explores level by level."],
    ["Politeness", "Don't overload one host: per-host queues with a delay between requests."],
    ["Prioritizer", "Scores URLs (importance, traffic, change rate) into priority queues; the selector favours high priority."],
    ["Freshness", "Re-crawl pages, more often for important or frequently changing ones."],
    ["robots.txt", "Site's rules for which paths crawlers may fetch; cache it per host."],
    ["DNS cache", "Avoid slow, often synchronous DNS lookups by caching hostname → IP."],
    ["Content seen?", "Compare page hashes to skip duplicate content."],
    ["URL seen?", "Track visited/queued URLs (hash set or Bloom filter) to avoid loops."],
    ["Spider trap", "Page structure that generates infinite URLs; limit URL length/depth and per-site budgets."],
    ["Extensibility", "Plug-in modules (e.g. PNG downloader, copyright monitor) after the parser."]
  ]);

  SD.quiz(CH, [
    ["Which traversal do crawlers usually use?", ["DFS", "BFS with a FIFO queue", "Random walk", "Binary search"], 1, "DFS can go too deep; BFS spreads level by level."],
    ["Why is naive BFS impolite?", ["It's slow", "Links mostly point to the same host, so one site gets flooded", "It ignores robots.txt by design", "It uses DFS internally"], 1, "Consecutive URLs often share a host."],
    ["How do per-host queues enforce politeness?", ["Encryption", "Each host's URLs go to one queue whose worker waits between requests", "Bigger timeouts", "Fetching only homepages"], 1, "One worker per queue with a delay."],
    ["What does 'content seen?' compare?", ["URLs", "Hashes of page content", "Page titles", "Response codes"], 1, "Hashes are far cheaper than full comparisons."],
    ["Which defends against spider traps?", ["DNS cache", "Maximum URL depth/length and per-site budgets", "Compression", "301 redirects"], 1, "Traps produce endless new URLs."],
    ["Why cache DNS results?", ["Security", "Lookups can be slow and synchronous, blocking crawler threads", "To reduce storage", "To obey robots.txt"], 1, "10–200 ms per lookup adds up."],
    ["Most of the URL frontier lives…", ["Entirely in RAM", "On disk, with in-memory buffers", "In the CDN", "In the browser"], 1, "It can hold hundreds of millions of URLs."],
    ["A slow server never responds. Best approach?", ["Wait forever", "Use a maximum timeout and move on", "Retry immediately in a loop", "Stop the crawler"], 1, "Don't let one host stall a worker."],
    ["1 billion pages/month is roughly how many pages per second?", ["~40", "~400", "~4,000", "~40,000"], 1, "10^9 / (30 × 86,400) ≈ 386."],
    ["How can the crawler support PNG downloading later?", ["Rewrite it", "Add a plug-in module after the parser (extensibility)", "Use DFS", "Disable dedup"], 1, "Modular design makes new content types easy."]
  ]);
})();
