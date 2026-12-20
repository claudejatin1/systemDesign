// Chapter 1 interactivity. Each lab is self-contained in its own block.
(() => {
  const CH = "ch1";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = (box, html, cls = "") => {
    const d = document.createElement("div");
    d.className = cls; d.innerHTML = html;
    box.prepend(d);
    while (box.children.length > 60) box.lastChild.remove();
  };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  /* ---------------- Progress, TOC, reading bar ---------------- */
  const lessons = $$("section.lesson[data-title]");
  const tocList = $("#tocList");
  lessons.forEach((s, i) => {
    const li = document.createElement("li");
    li.innerHTML = `<a href="#${s.id}" data-id="${s.id}"><span class="chk">${i + 1}</span>${s.dataset.title}</a>`;
    tocList.appendChild(li);
  });
  function refreshProgress() {
    const done = SD.Progress.chapter(CH).sections;
    $$(".toc a[data-id]").forEach(a => {
      const ok = !!done[a.dataset.id];
      a.classList.toggle("complete", ok);
      a.querySelector(".chk").textContent = ok ? "✓" : (lessons.findIndex(s => s.id === a.dataset.id) + 1);
    });
    $$(".mark-done").forEach(b => {
      const ok = !!done[b.dataset.sec];
      b.classList.toggle("done", ok);
      b.textContent = ok ? "✓ Done" : "Mark as done";
    });
    const pct = SD.Progress.percent(CH, lessons.length);
    $("#chapterPill").textContent = `${pct}% complete`;
  }
  $$(".mark-done").forEach(b => b.addEventListener("click", () => {
    const done = !!SD.Progress.chapter(CH).sections[b.dataset.sec];
    SD.Progress.setSection(CH, b.dataset.sec, !done);
    refreshProgress();
  }));
  refreshProgress();

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        $$(".toc a").forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
      }
    });
  }, { rootMargin: "-40% 0px -55% 0px" });
  $$("section.lesson").forEach(s => io.observe(s));
  addEventListener("scroll", () => {
    const h = document.documentElement;
    $("#readBar").style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100 + "%";
  }, { passive: true });
  $("#tocToggle").addEventListener("click", () => $("#toc").classList.toggle("open"));
  $$(".toc a").forEach(a => a.addEventListener("click", () => $("#toc").classList.remove("open")));

  /* ---------------- Architecture evolution ---------------- */
  (() => {
    const svg = $("#evoSvg");
    const STAGES = [
      ["Single server", "Everything (web app, database, files) runs on <b>one machine</b>. DNS turns your domain into that machine's IP."],
      ["Split the DB", "The <b>database moves to its own server</b>, so web and data tiers can be sized and scaled separately."],
      ["Load balancer", "A <b>load balancer</b> spreads traffic over two web servers. One can die and the site stays up."],
      ["Replication", "A <b>primary</b> takes writes and <b>replicas</b> serve reads. The data tier now survives a machine failure."],
      ["Cache", "A <b>cache</b> in front of the database answers hot reads from memory in about a millisecond."],
      ["CDN", "Static files (images, JS, CSS) come from a <b>CDN edge</b> near the user instead of your servers."],
      ["Stateless", "Sessions move to a <b>shared store</b>. Web servers become interchangeable and can autoscale."],
      ["Data centers", "A <b>second data center</b>; GeoDNS sends users to the closest healthy one."],
      ["Queue + tools", "A <b>message queue</b> hands slow jobs to workers, and <b>logging/metrics/CI</b> keep the fleet observable."],
      ["Sharding", "The database is <b>sharded</b>: each shard (with its own replicas) holds a slice of the data."]
    ];
    const W = 116, H = 46;
    const N = {
      dns: { x: 85, y: 60, s: 0, l: ["🌐 DNS"] },
      users: { x: 85, y: 200, s: 0, l: ["👩‍💻 Users", "web + mobile"] },
      cdn: { x: 85, y: 345, s: 5, l: ["🛰 CDN", "static assets"] },
      server: { x: 420, y: 200, s: 0, u: 1, l: ["🖥 Server", "web + DB"] },
      lb: { x: 250, y: 200, s: 2, l: ["⚖️ Load", "balancer"] },
      web1: { x: 420, y: 140, s: 1, l: ["🖥 Web 1"] },
      web2: { x: 420, y: 260, s: 2, l: ["🖥 Web 2"] },
      cache: { x: 600, y: 60, s: 4, l: ["⚡ Cache", "Redis / Memcached"] },
      queue: { x: 600, y: 170, s: 8, l: ["📨 Queue"] },
      workers: { x: 600, y: 245, s: 8, l: ["⚙️ Workers"] },
      sess: { x: 600, y: 345, s: 6, l: ["🗂 Session store", "NoSQL"] },
      primary: { x: 775, y: 110, s: 1, l: st => st >= 9 ? ["🗄 Shard A", "primary + replicas"] : st >= 3 ? ["🗄 Primary DB", "writes"] : ["🗄 Database"] },
      replica: { x: 775, y: 220, s: 3, l: st => st >= 9 ? ["🗄 Shard B", "primary + replicas"] : ["🗄 Replica DB", "reads"] },
      shardc: { x: 775, y: 330, s: 9, l: ["🗄 Shard C", "primary + replicas"] },
      mon: { x: 420, y: 360, s: 8, l: ["📈 Logs · Metrics", "CI/CD"] }
    };
    const E = [
      ["dns", "users", 0, 99, true], ["users", "server", 0, 1], ["users", "web1", 1, 2], ["users", "lb", 2],
      ["lb", "web1", 2], ["lb", "web2", 2], ["web1", "primary", 1], ["web2", "primary", 2],
      ["web1", "replica", 3], ["web2", "replica", 3], ["primary", "replica", 3, 99, true],
      ["web1", "cache", 4], ["web2", "cache", 4], ["users", "cdn", 5], ["web1", "sess", 6], ["web2", "sess", 6],
      ["web1", "queue", 8], ["web2", "queue", 8], ["queue", "workers", 8], ["web2", "shardc", 9], ["mon", "web2", 8, 99, true]
    ];
    let stage = 0, timer = null;
    const steps = $("#evoSteps");
    STAGES.forEach((s, i) => {
      const b = document.createElement("button");
      b.className = "btn"; b.textContent = `${i + 1}. ${s[0]}`;
      b.onclick = () => { stop(); go(i); };
      steps.appendChild(b);
    });
    function visible(n, st) { return st >= n.s && (n.u === undefined || st < n.u); }
    function draw(prev) {
      svg.innerHTML = "";
      if (stage >= 7) {
        const g = svgEl("g", { class: prev < 7 ? "fade-in" : "" }, svg);
        svgEl("rect", { x: 180, y: 18, width: 665, height: 388, rx: 16, fill: "none", stroke: cssVar("--accent"), "stroke-dasharray": "6 5", opacity: .6 }, g);
        svgEl("text", { x: 192, y: 38, fill: cssVar("--accent"), "font-size": 12 }, g).textContent = "Data center 1 · US-East";
        const d2 = svgEl("g", { class: "node new" }, g);
        svgEl("rect", { x: 862, y: 120, width: 90, height: 170, rx: 12 }, d2);
        ["Data", "center 2", "US-West", "(full copy)"].forEach((t, i) => svgEl("text", { x: 907, y: 175 + i * 18, "text-anchor": "middle", class: i > 1 ? "sub" : "" }, d2).textContent = t);
        N.dc2 = { x: 907, y: 205, s: 7 };
      }
      const pos = k => N[k];
      E.forEach(([a, b, s, u = 99, dash]) => {
        if (stage < s || stage >= u) return;
        if (!(b === "dc2" || visible(N[a], stage)) || !visible(N[b], stage)) return;
        const A = pos(a), B = pos(b);
        const d = `M${A.x} ${A.y} L${B.x} ${B.y}`;
        svgEl("path", { d, class: "edge" + (dash ? " dash" : "") + (s === stage && prev < stage ? " fade-in" : "") }, svg);
        if (!dash) {
          const c = svgEl("circle", { r: 4, class: "packet" }, svg);
          const am = svgEl("animateMotion", { dur: (1.4 + Math.random()).toFixed(2) + "s", repeatCount: "indefinite", path: d }, c);
          am.setAttribute("begin", (Math.random() * 1.5).toFixed(2) + "s");
        }
      });
      if (stage >= 7) {
        const p = svgEl("path", { d: `M${N.users.x} ${N.users.y} C 300 440, 760 440, 907 290`, class: "edge dash" }, svg);
        svgEl("text", { x: 520, y: 414, "text-anchor": "middle", fill: cssVar("--muted"), "font-size": 11 }, svg).textContent = "GeoDNS routes far-away users here";
        void p;
      }
      for (const k in N) {
        const n = N[k];
        if (k === "dc2" || !visible(n, stage)) continue;
        const lab = typeof n.l === "function" ? n.l(stage) : n.l;
        const isNew = n.s === stage && stage > 0;
        const g = svgEl("g", { class: "node" + (isNew ? " new" : "") + (isNew && prev < stage ? " fade-in" : "") }, svg);
        svgEl("rect", { x: n.x - W / 2, y: n.y - H / 2, width: W, height: H, rx: 10 }, g);
        svgEl("text", { x: n.x, y: n.y + (lab[1] ? -3 : 5), "text-anchor": "middle" }, g).textContent = lab[0];
        if (lab[1]) svgEl("text", { x: n.x, y: n.y + 13, "text-anchor": "middle", class: "sub" }, g).textContent = lab[1];
      }
      $$("#evoSteps button").forEach((b, i) => b.classList.toggle("on", i === stage));
      $("#evoNote").innerHTML = `<b>Stage ${stage + 1}/${STAGES.length} · ${STAGES[stage][0]}.</b> ${STAGES[stage][1]}`;
      $("#evoPrev").disabled = stage === 0;
      $("#evoNext").disabled = stage === STAGES.length - 1;
    }
    function go(i) { const p = stage; stage = Math.max(0, Math.min(STAGES.length - 1, i)); draw(p); }
    function stop() { clearInterval(timer); timer = null; $("#evoPlay").textContent = "▶ Auto-play"; }
    $("#evoPrev").onclick = () => { stop(); go(stage - 1); };
    $("#evoNext").onclick = () => { stop(); go(stage + 1); };
    $("#evoPlay").onclick = () => {
      if (timer) return stop();
      if (stage === STAGES.length - 1) go(0);
      $("#evoPlay").textContent = "⏸ Pause";
      timer = setInterval(() => { if (stage >= STAGES.length - 1) stop(); else go(stage + 1); }, 2600);
    };
    draw(-1);
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => draw(stage));
    $("#themeBtn").addEventListener("click", () => setTimeout(() => draw(stage), 30));
  })();

  /* ---------------- Lesson 1: request flow ---------------- */
  (() => {
    const svg = $("#reqSvg");
    const P = { user: [90, 120], dns: [360, 40], srv: [630, 120] };
    const box = (x, y, t, s) => {
      const g = svgEl("g", { class: "node" }, svg);
      svgEl("rect", { x: x - 70, y: y - 26, width: 140, height: 52, rx: 10 }, g);
      svgEl("text", { x, y: y - 2, "text-anchor": "middle" }, g).textContent = t;
      svgEl("text", { x, y: y + 15, "text-anchor": "middle", class: "sub" }, g).textContent = s;
      return g;
    };
    svgEl("path", { d: "M90 120 L360 40", class: "edge dash" }, svg);
    svgEl("path", { d: "M90 120 L630 120", class: "edge" }, svg);
    const nodes = { user: box(...P.user, "💻 Browser / app", "you"), dns: box(...P.dns, "🌐 DNS", "name → IP"), srv: box(...P.srv, "🖥 Web server", "203.0.113.42") };
    const label = svgEl("text", { x: 360, y: 190, "text-anchor": "middle", fill: cssVar("--muted"), "font-size": 13 }, svg);
    const dot = svgEl("circle", { r: 7, class: "packet", cx: P.user[0], cy: P.user[1], opacity: 0 }, svg);
    const STEPS = [
      ["user", "dns", "1. The browser asks DNS: what's the IP of api.myapp.com?", "DNS query"],
      ["dns", "user", "2. DNS replies with the IP address, e.g. 203.0.113.42 (and the device caches it).", "IP address"],
      ["user", "srv", "3. The browser sends an HTTP request straight to that IP.", "GET /products/481"],
      ["srv", "user", "4. The server responds: HTML for a browser, JSON for a mobile app.", "200 OK + JSON"]
    ];
    let running = false;
    async function move(a, b, ms = 900) {
      const [x1, y1] = P[a], [x2, y2] = P[b];
      const t0 = performance.now();
      return new Promise(res => {
        const f = t => {
          const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          dot.setAttribute("cx", x1 + (x2 - x1) * e); dot.setAttribute("cy", y1 + (y2 - y1) * e);
          k < 1 ? requestAnimationFrame(f) : res();
        };
        requestAnimationFrame(f);
      });
    }
    $("#reqPlay").onclick = async () => {
      if (running) return; running = true; $("#reqPlay").disabled = true;
      dot.setAttribute("opacity", 1);
      for (let i = 0; i < STEPS.length; i++) {
        const [a, b, note, lbl] = STEPS[i];
        Object.values(nodes).forEach(n => n.classList.remove("hot"));
        nodes[b].classList.add("hot");
        $("#reqNote").textContent = note; label.textContent = lbl; $("#reqStep").textContent = `step ${i + 1}/4`;
        await move(a, b); await sleep(700);
      }
      dot.setAttribute("opacity", 0); label.textContent = "";
      $("#reqNote").textContent = "Done! On the next visit the IP is usually cached, so step 1 and 2 are skipped.";
      Object.values(nodes).forEach(n => n.classList.remove("hot"));
      running = false; $("#reqPlay").disabled = false; $("#reqPlay").textContent = "↻ Replay";
    };
  })();

  /* ---------------- Lesson 2: DB chooser ---------------- */
  (() => {
    const upd = () => {
      let sql = 0, nosql = 0;
      $$("#dbQs input:checked").forEach(c => c.dataset.w === "sql" ? sql++ : nosql++);
      const v = $("#dbVerdict");
      if (!sql && !nosql) v.textContent = "Pick a few statements to get a suggestion.";
      else if (sql >= nosql && nosql === 0) v.innerHTML = "✅ <b>Relational database.</b> Your needs are classic SQL territory: relations, transactions, flexible queries.";
      else if (nosql > 0 && sql === 0) v.innerHTML = "🚀 <b>A NoSQL store is worth evaluating.</b> Pick the type by access pattern: key-value (Redis, DynamoDB), document (MongoDB), wide-column (Cassandra).";
      else v.innerHTML = `⚖️ <b>Mixed needs (${sql} SQL / ${nosql} NoSQL).</b> Many real systems use both: a relational DB as the source of truth, plus NoSQL for the high-volume or low-latency parts.`;
    };
    $$("#dbQs input").forEach(c => c.addEventListener("change", upd));
  })();

  /* ---------------- Lesson 3: scale up vs out ---------------- */
  (() => {
    const SIZES = [["Small", 10, 50], ["Medium", 25, 140], ["Large", 45, 400], ["X-Large", 70, 1100], ["Max", 85, 3200]];
    let crashed = false;
    function render() {
      const t = +$("#scTraffic").value;
      $("#scTrafficV").textContent = t * 1000 + " req/s";
      const size = SIZES.find(s => s[1] >= t);
      const up = $("#scUp");
      if (crashed) up.innerHTML = `<p style="color:var(--bad)"><b>💥 Down.</b> The only machine crashed. 100% of users affected.</p>`;
      else if (!size) up.innerHTML = `<p style="color:var(--bad)"><b>🚫 Ceiling reached.</b> No bigger machine exists. Users see errors.</p><p class="readout">Best available: 85k req/s · ~$3,200/mo</p>`;
      else up.innerHTML = `<p>1 × <b>${size[0]}</b> server</p><p class="readout">Capacity ${size[1]}k req/s · ~$${size[2].toLocaleString()}/mo</p>`;
      const n = Math.ceil(t / 10), alive = crashed ? n - 1 : n;
      const ok = alive * 10 >= t;
      $("#scOut").innerHTML = `<p>${"🖥".repeat(Math.min(n, 12))}${n > 12 ? " …" : ""}</p><p>${n} × Small server${n > 1 ? "s" : ""}${crashed ? ` (1 crashed, ${alive} left)` : ""}</p>
        <p class="readout">Capacity ${alive * 10}k req/s · ~$${(n * 50).toLocaleString()}/mo</p>
        ${crashed ? (ok ? '<p style="color:var(--good)">Still serving: the others absorb the load.</p>' : `<p style="color:var(--warn)">Degraded: ${Math.round(alive / n * 100)}% capacity, but still up. Add one server to recover.</p>`) : ""}`;
    }
    $("#scTraffic").oninput = () => { crashed = false; $("#scMsg").textContent = ""; render(); };
    $("#scFail").onclick = () => { crashed = !crashed; $("#scFail").textContent = crashed ? "🔧 Repair" : "💥 Crash a machine"; $("#scMsg").textContent = crashed ? "One machine on each side has failed." : ""; render(); };
    render();
  })();

  /* ---------------- Lesson 4: load balancer ---------------- */
  (() => {
    let servers = [], rr = 0, ok = 0, drop = 0, auto = null;
    const box = $("#lbServers"), lg = $("#lbLog");
    const add = () => { servers.push({ id: servers.length + 1, up: true, conns: 0, total: 0 }); render(); };
    function render() {
      box.innerHTML = "";
      servers.forEach(s => {
        const d = document.createElement("div");
        d.className = "srv" + (s.up ? "" : " down"); d.id = "lbs" + s.id;
        d.innerHTML = `<b>${s.up ? "🖥" : "💀"} Web ${s.id}</b><div class="bar"><i style="width:${Math.min(100, s.conns * 10)}%"></i></div><small>${s.up ? `${s.conns} active · ${s.total} total` : "health check failing"}</small><br><small class="mono">10.0.0.${10 + s.id}</small>`;
        d.onclick = () => { s.up = !s.up; if (!s.up) s.conns = 0; log(lg, `${s.up ? "✅" : "💥"} Web ${s.id} ${s.up ? "back online, rejoining pool" : "crashed, removed from pool"}`, s.up ? "hit" : "miss"); render(); };
        box.appendChild(d);
      });
      $("#lbOk").textContent = ok; $("#lbDrop").textContent = drop;
      $("#lbUp").textContent = `${servers.filter(s => s.up).length}/${servers.length}`;
    }
    function pick() {
      const up = servers.filter(s => s.up);
      if (!up.length) return null;
      const a = $("#lbAlgo").value;
      if (a === "lc") return up.reduce((m, s) => s.conns < m.conns ? s : m);
      if (a === "rand") return up[Math.floor(Math.random() * up.length)];
      for (let i = 0; i < servers.length; i++) { const s = servers[(rr++) % servers.length]; if (s.up) return s; }
    }
    function send(quiet) {
      const s = pick();
      if (!s) { drop++; if (!quiet) log(lg, "❌ No healthy servers: request failed", "miss"); render(); return; }
      s.conns++; s.total++; ok++;
      if (!quiet) log(lg, `→ request routed to Web ${s.id} (${$("#lbAlgo").selectedOptions[0].text.toLowerCase()})`);
      // requests take 0.6–3s to finish, so least-connections matters
      const dur = 600 + Math.random() * 2400 * (s.id === 1 ? 1.6 : 1);
      setTimeout(() => { s.conns = Math.max(0, s.conns - 1); render(); }, dur);
      render();
      const el = $("#lbs" + s.id); if (el) { el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 200); }
    }
    $("#lbOne").onclick = () => send();
    $("#lbBurst").onclick = () => { for (let i = 0; i < 25; i++) setTimeout(() => send(true), i * 40); log(lg, "⚡ burst of 25 requests"); };
    $("#lbAuto").onclick = () => {
      if (auto) { clearInterval(auto); auto = null; $("#lbAuto").textContent = "▶ Steady traffic"; return; }
      auto = setInterval(() => send(true), 220); $("#lbAuto").textContent = "⏸ Stop traffic";
    };
    $("#lbAdd").onclick = () => { if (servers.length < 6) { add(); log(lg, `＋ Web ${servers.length} added; the balancer starts using it immediately`, "hit"); } };
    add(); add(); add();
  })();

  /* ---------------- Lesson 5: replication ---------------- */
  (() => {
    let nodes, version, stale, lost, rr, primaryUp;
    const lg = $("#rpLog");
    function reset() {
      nodes = [{ name: "DB-A", role: "primary", v: 0, up: true }, { name: "DB-B", role: "replica", v: 0, up: true }, { name: "DB-C", role: "replica", v: 0, up: true }, { name: "DB-D", role: "replica", v: 0, up: true }];
      version = 0; stale = 0; lost = 0; rr = 0; primaryUp = true; lg.innerHTML = ""; render();
    }
    const primary = () => nodes.find(n => n.role === "primary" && n.up);
    function render() {
      $("#rpLagV").textContent = (+$("#rpLag").value / 1000).toFixed(2) + " s";
      $("#rpNodes").innerHTML = nodes.map(n => `<div class="srv${n.up ? "" : " down"}" style="cursor:default"><b>${n.up ? "🗄" : "💀"} ${n.name}</b><br><small>${n.up ? (n.role === "primary" ? "PRIMARY · writes" : "replica · reads") : "offline"}</small><div class="bar"><i style="width:${version ? (n.v / version) * 100 : 100}%;background:${n.v === version ? "var(--good)" : "var(--warn)"}"></i></div><small class="mono">data v${n.v}${n.v < version && n.up ? " (behind)" : ""}</small></div>`).join("");
      $("#rpStale").textContent = stale; $("#rpLost").textContent = lost;
      $("#rpKill").disabled = !primary();
    }
    $("#rpWrite").onclick = () => {
      const p = primary();
      if (!p) { log(lg, "❌ No primary to accept writes!", "miss"); return; }
      const v = ++version; p.v = v;
      log(lg, `✏️ write v${v} committed on ${p.name} (primary)`);
      const lag = +$("#rpLag").value;
      nodes.filter(n => n !== p).forEach(n => setTimeout(() => {
        const cur = primary();
        if (n.up && cur && cur.v >= v && n.v < v && n.role === "replica") { n.v = v; render(); }
      }, lag * (0.6 + Math.random() * 0.8)));
      render();
    };
    $("#rpRead").onclick = () => {
      const reps = nodes.filter(n => n.up && n.role === "replica");
      const t = reps.length ? reps[(rr++) % reps.length] : primary();
      if (!t) return log(lg, "❌ nothing to read from", "miss");
      const latest = primary() ? primary().v : t.v;
      if (t.v < latest) { stale++; log(lg, `👁 read from ${t.name}: got v${t.v} but latest is v${latest}: stale read`, "miss"); }
      else log(lg, `👁 read from ${t.name}: v${t.v} ✓ up to date`, "hit");
      render();
    };
    $("#rpKill").onclick = () => {
      const p = primary(); if (!p) return;
      p.up = false;
      log(lg, `💥 ${p.name} (primary) crashed!`, "miss");
      const cand = nodes.filter(n => n.up && n.role === "replica").sort((a, b) => b.v - a.v)[0];
      setTimeout(() => {
        if (!cand) return;
        cand.role = "primary";
        const missing = p.v - cand.v;
        if (missing > 0) { lost += missing; log(lg, `⬆️ ${cand.name} promoted, but it only had v${cand.v}. ${missing} recent write(s) are missing and need recovery`, "miss"); version = cand.v; }
        else log(lg, `⬆️ ${cand.name} promoted to primary with all data (v${cand.v}). No data lost`, "hit");
        render();
      }, 700);
      render();
    };
    $("#rpLag").oninput = render; $("#rpReset").onclick = reset;
    reset();
  })();

  /* ---------------- Lesson 6: cache ---------------- */
  (() => {
    const KEYS = "ABCDEFGH".split("");
    let slots, hits, misses, totalLat, clock;
    const lg = $("#cLog");
    function reset() { slots = []; hits = 0; misses = 0; totalLat = 0; clock = 0; lg.innerHTML = ""; render(); }
    const ttl = () => +$("#cTtl").value;
    function render(just) {
      const cap = +$("#cCap").value;
      $("#cCapV").textContent = cap; $("#cTtlV").textContent = ttl() ? ttl() + " ticks" : "none";
      const now = clock;
      $("#cSlots").innerHTML = Array.from({ length: cap }, (_, i) => {
        const s = slots[i];
        if (!s) return `<div class="slot">empty</div>`;
        const left = ttl() ? Math.max(0, s.exp - now) : null;
        return `<div class="slot full${s.key === just ? " just" : ""}">${s.key}<small>${$("#cPolicy").value === "lfu" ? "×" + s.freq : left !== null ? "ttl " + left : "used t" + s.last}</small></div>`;
      }).join("");
      const n = hits + misses;
      $("#cHit").textContent = n ? Math.round(hits / n * 100) + "%" : "0%";
      $("#cLat").textContent = n ? (totalLat / n).toFixed(1) + " ms" : "0 ms";
      $("#cDb").textContent = misses;
    }
    function get(key, quiet) {
      clock++;
      const cap = +$("#cCap").value;
      slots = slots.filter(s => {
        if (ttl() && s.exp <= clock) { if (!quiet) log(lg, `⌛ ${s.key} expired (TTL)`); return false; }
        return true;
      });
      while (slots.length > cap) slots.shift();
      const s = slots.find(x => x.key === key);
      if (s) {
        hits++; totalLat += 1; s.last = clock; s.freq++;
        if (!quiet) log(lg, `✓ HIT ${key}: served from memory (~1 ms)`, "hit");
      } else {
        misses++; totalLat += 50;
        let ev = "";
        if (slots.length >= cap) {
          const p = $("#cPolicy").value;
          let victim;
          if (p === "lru") victim = slots.reduce((m, x) => x.last < m.last ? x : m);
          else if (p === "lfu") victim = slots.reduce((m, x) => x.freq < m.freq ? x : m);
          else victim = slots.reduce((m, x) => x.added < m.added ? x : m);
          slots = slots.filter(x => x !== victim); ev = `, evicted ${victim.key} (${p.toUpperCase()})`;
        }
        slots.push({ key, last: clock, freq: 1, added: clock, exp: clock + ttl() });
        if (!quiet) log(lg, `✗ MISS ${key}: queried DB (~50 ms), stored in cache${ev}`, "miss");
      }
      render(key);
    }
    KEYS.forEach(k => { const b = document.createElement("button"); b.className = "btn"; b.textContent = k; b.onclick = () => get(k); $("#cKeys").appendChild(b); });
    $("#cZipf").onclick = () => {
      // Zipf-like: A is most popular, H least
      const w = KEYS.map((_, i) => 1 / (i + 1)), sum = w.reduce((a, b) => a + b);
      for (let i = 0; i < 30; i++) {
        let r = Math.random() * sum, k = 0;
        while ((r -= w[k]) > 0) k++;
        get(KEYS[k], true);
      }
      log(lg, `🎲 ran 30 requests where A is most popular. Hit ratio now ${$("#cHit").textContent}`);
    };
    $("#cReset").onclick = reset;
    ["cCap", "cTtl", "cPolicy"].forEach(id => $("#" + id).addEventListener("input", () => render()));
    reset();
  })();

  /* ---------------- Lesson 7: CDN ---------------- */
  (() => {
    // Rough illustrative round-trip times (ms) to the origin in Virginia, and to a local edge.
    const CITIES = [
      { n: "New York", x: 205, y: 105, o: 15, e: 8 },
      { n: "São Paulo", x: 260, y: 225, o: 120, e: 12 },
      { n: "London", x: 350, y: 85, o: 80, e: 9 },
      { n: "Mumbai", x: 500, y: 150, o: 210, e: 14 },
      { n: "Singapore", x: 560, y: 185, o: 230, e: 10 },
      { n: "Sydney", x: 640, y: 245, o: 200, e: 12 }
    ];
    const ORIGIN = { x: 190, y: 120 };
    const edgeCache = {}; let version = 1;
    const sel = $("#cdnCity");
    CITIES.forEach((c, i) => sel.add(new Option(c.n, i)));
    sel.value = 3;
    const svg = $("#cdnSvg");
    function base() {
      svg.innerHTML = "";
      svgEl("rect", { x: 0, y: 0, width: 720, height: 300, rx: 12, fill: cssVar("--surface-2") }, svg);
      // stylised continents
      [["M120 60 Q200 30 260 70 Q250 130 210 150 Q160 140 130 110 Z"], ["M230 170 Q280 170 290 210 Q270 270 245 270 Q225 230 230 170 Z"], ["M330 60 Q390 40 420 70 Q400 100 350 100 Z"], ["M350 120 Q420 110 430 160 Q400 230 370 220 Q340 170 350 120 Z"], ["M430 60 Q560 40 650 80 Q620 150 540 160 Q470 150 430 110 Z"], ["M600 220 Q660 210 680 240 Q660 270 610 262 Z"]]
        .forEach(([d]) => svgEl("path", { d, fill: cssVar("--border"), opacity: .8 }, svg));
      const og = svgEl("g", { class: "node hot" }, svg);
      svgEl("rect", { x: ORIGIN.x - 44, y: ORIGIN.y + 10, width: 88, height: 34, rx: 8 }, og);
      svgEl("text", { x: ORIGIN.x, y: ORIGIN.y + 32, "text-anchor": "middle", "font-size": 11 }, og).textContent = "🏠 Origin (VA)";
      CITIES.forEach((c, i) => {
        const on = $("#cdnOn").checked;
        if (on) svgEl("circle", { cx: c.x + 14, cy: c.y - 10, r: 6, fill: edgeCache[i] === version ? cssVar("--good") : cssVar("--muted"), opacity: .9 }, svg);
        svgEl("circle", { cx: c.x, cy: c.y, r: +sel.value === i ? 7 : 4, fill: cssVar("--accent") }, svg);
        svgEl("text", { x: c.x, y: c.y + 20, "text-anchor": "middle", "font-size": 11, fill: cssVar("--text") }, svg).textContent = c.n;
      });
      svgEl("text", { x: 14, y: 290, "font-size": 11, fill: cssVar("--muted") }, svg).textContent = "● blue = users   ● green = CDN edge has hero.jpg cached   ● grey = edge empty";
    }
    async function animate(from, to, ms) {
      const d = `M${from.x} ${from.y} L${to.x} ${to.y}`;
      svgEl("path", { d, class: "edge" }, svg);
      const c = svgEl("circle", { r: 5, class: "packet" }, svg);
      const t0 = performance.now();
      await new Promise(res => {
        const f = t => { const k = Math.min(1, (t - t0) / ms); c.setAttribute("cx", from.x + (to.x - from.x) * k); c.setAttribute("cy", from.y + (to.y - from.y) * k); k < 1 ? requestAnimationFrame(f) : res(); };
        requestAnimationFrame(f);
      });
    }
    $("#cdnGo").onclick = async () => {
      $("#cdnGo").disabled = true;
      const i = +sel.value, c = CITIES[i], on = $("#cdnOn").checked;
      base();
      const scale = 4; // slow down animation so it's visible
      let ms, where;
      const edge = { x: c.x + 14, y: c.y - 10 };
      if (!on) { ms = c.o + 40; where = "Origin (no CDN)"; await animate(c, ORIGIN, c.o * scale / 2); await animate(ORIGIN, c, c.o * scale / 2); }
      else if (edgeCache[i] === version) { ms = c.e + 5; where = "CDN edge (HIT)"; await animate(c, edge, 150); await animate(edge, c, 150); }
      else {
        ms = c.e + c.o + 45; where = "Origin via edge (MISS)";
        await animate(c, edge, 150); await animate(edge, ORIGIN, c.o * scale / 2); await animate(ORIGIN, edge, c.o * scale / 2); await animate(edge, c, 150);
        edgeCache[i] = version;
      }
      $("#cdnLat").textContent = ms + " ms"; $("#cdnRes").textContent = where;
      setTimeout(() => { base(); $("#cdnGo").disabled = false; }, 400);
    };
    $("#cdnPurge").onclick = () => { version++; base(); $("#cdnRes").textContent = `URL now hero.jpg?v=${version}: all edges miss once`; $("#cdnLat").textContent = "–"; };
    sel.onchange = base; $("#cdnOn").onchange = base;
    base();
  })();

  /* ---------------- Lesson 8: stateless ---------------- */
  (() => {
    let mode = "stateful", servers, store, rr = 0;
    const users = ["Asha", "Ben", "Chen"], lg = $("#stLog");
    function reset() { servers = [1, 2, 3].map(id => ({ id, up: true, sessions: new Set() })); store = new Set(); render(); }
    function render() {
      $("#stServers").innerHTML = servers.map(s => `<div class="srv${s.up ? "" : " down"}" data-id="${s.id}"><b>${s.up ? "🖥" : "💀"} Web ${s.id}</b><br><small>${mode === "stateful" ? (s.up ? "sessions: " + ([...s.sessions].join(", ") || "none") : "sessions lost") : "keeps no state"}</small><br><small>click to ${s.up ? "crash" : "revive"}</small></div>`).join("");
      $$("#stServers .srv").forEach(el => el.onclick = () => {
        const s = servers.find(x => x.id === +el.dataset.id); s.up = !s.up;
        if (!s.up) { const lostS = [...s.sessions]; s.sessions.clear(); log(lg, `💥 Web ${s.id} crashed${mode === "stateful" && lostS.length ? `: sessions of ${lostS.join(", ")} are gone` : ""}`, "miss"); }
        render();
      });
      $("#stStore").style.display = mode === "stateless" ? "block" : "none";
      $("#stStoreList").textContent = [...store].join(", ") || "empty";
      $("#stStateful").classList.toggle("on", mode === "stateful");
      $("#stStateless").classList.toggle("on", mode === "stateless");
    }
    function route(u) {
      const up = servers.filter(s => s.up);
      if (!up.length) return null;
      if ($("#stSticky").checked) { const h = users.indexOf(u) % servers.length; const s = servers[h]; return s.up ? s : up[0]; }
      return up[(rr++) % up.length];
    }
    users.forEach(u => {
      const login = document.createElement("button"); login.className = "btn"; login.textContent = `🔑 ${u} logs in`;
      login.onclick = () => {
        const s = route(u); if (!s) return log(lg, "❌ all servers down", "miss");
        if (mode === "stateful") s.sessions.add(u); else store.add(u);
        log(lg, `🔑 ${u} logged in via Web ${s.id}${mode === "stateful" ? `; session kept in Web ${s.id}'s memory` : "; session saved to shared store"}`);
        render();
      };
      const req = document.createElement("button"); req.className = "btn"; req.textContent = `📄 ${u} opens a page`;
      req.onclick = () => {
        const s = route(u); if (!s) return log(lg, "❌ all servers down", "miss");
        const known = mode === "stateful" ? s.sessions.has(u) : store.has(u);
        log(lg, known ? `✓ Web ${s.id} recognises ${u}` : `✗ Web ${s.id} has no session for ${u}: "please log in again"`, known ? "hit" : "miss");
      };
      $("#stUsers").append(login, req);
    });
    $("#stStateful").onclick = () => { mode = "stateful"; reset(); log(lg, "Mode: stateful. Each server keeps its own sessions."); };
    $("#stStateless").onclick = () => { mode = "stateless"; reset(); log(lg, "Mode: stateless. Sessions live in a shared store."); };
    reset();
  })();

  /* ---------------- Lesson 9: data centers ---------------- */
  (() => {
    const DCS = [{ n: "US-East", x: 250, y: 120, up: true }, { n: "US-West", x: 110, y: 130, up: true }, { n: "EU-Central", x: 420, y: 100, up: true }];
    const USERS = [
      { x: 280, y: 90, d: [10, 70, 90] }, { x: 230, y: 160, d: [20, 60, 110] }, { x: 90, y: 100, d: [70, 10, 150] }, { x: 140, y: 170, d: [60, 15, 160] },
      { x: 400, y: 80, d: [90, 150, 10] }, { x: 450, y: 130, d: [100, 160, 12] }, { x: 520, y: 170, d: [180, 210, 90] }, { x: 620, y: 200, d: [210, 160, 200] }
    ];
    const svg = $("#dcSvg");
    DCS.forEach((d, i) => {
      const b = document.createElement("button"); b.className = "btn";
      b.onclick = () => { d.up = !d.up; if (!DCS.some(x => x.up)) d.up = true; draw(); };
      b.id = "dcb" + i; $("#dcBtns").appendChild(b);
    });
    function draw() {
      svg.innerHTML = "";
      svgEl("rect", { x: 0, y: 0, width: 720, height: 280, rx: 12, fill: cssVar("--surface-2") }, svg);
      let tot = 0; const count = DCS.map(() => 0);
      USERS.forEach(u => {
        let best = -1;
        DCS.forEach((d, i) => { if (d.up && (best < 0 || u.d[i] < u.d[best])) best = i; });
        tot += u.d[best]; count[best]++;
        const D = DCS[best];
        const p = svgEl("path", { d: `M${u.x} ${u.y} L${D.x} ${D.y}`, class: "edge" }, svg);
        const c = svgEl("circle", { r: 3.5, class: "packet" }, svg);
        svgEl("animateMotion", { dur: "1.6s", repeatCount: "indefinite", path: `M${u.x} ${u.y} L${D.x} ${D.y}` }, c);
        void p;
        svgEl("circle", { cx: u.x, cy: u.y, r: 6, fill: cssVar("--accent") }, svg);
        svgEl("text", { x: u.x, y: u.y - 10, "text-anchor": "middle", "font-size": 10, fill: cssVar("--muted") }, svg).textContent = u.d[best] + "ms";
      });
      DCS.forEach((d, i) => {
        const g = svgEl("g", { class: "node" + (d.up ? " hot" : " down") }, svg);
        svgEl("rect", { x: d.x - 46, y: d.y - 18, width: 92, height: 36, rx: 8 }, g);
        svgEl("text", { x: d.x, y: d.y + 4, "text-anchor": "middle", "font-size": 12 }, g).textContent = (d.up ? "🏢 " : "🔥 ") + d.n;
        $("#dcb" + i).textContent = d.up ? `💥 Take ${d.n} offline` : `🔧 Restore ${d.n}`;
        $("#dcb" + i).classList.toggle("on", !d.up);
      });
      $("#dcAvg").textContent = Math.round(tot / USERS.length) + " ms";
      $("#dcSplit").textContent = DCS.map((d, i) => `${d.n} ${Math.round(count[i] / USERS.length * 100)}%`).join(" · ");
    }
    draw();
  })();

  /* ---------------- Lesson 10: message queue ---------------- */
  (() => {
    let q = 0, done = 0, acc = 0, spike = 0;
    const upd = () => { $("#mqRateV").textContent = $("#mqRate").value; $("#mqWorkersV").textContent = $("#mqWorkers").value; };
    ["mqRate", "mqWorkers"].forEach(id => $("#" + id).oninput = upd); upd();
    $("#mqSpike").onclick = () => { spike = 30; };
    setInterval(() => {
      const dt = 0.25;
      let rate = +$("#mqRate").value + (spike > 0 ? 25 : 0);
      if (spike > 0) spike--;
      acc += rate * dt;
      const inc = Math.floor(acc); acc -= inc; q += inc;
      let w = +$("#mqWorkers").value;
      if ($("#mqAuto").checked) {
        const target = Math.min(12, Math.max(1, Math.ceil(q / 8) + Math.ceil(+$("#mqRate").value)));
        if (target !== w) { w += Math.sign(target - w); $("#mqWorkers").value = w; upd(); }
      }
      const proc = Math.min(q, w * dt + (Math.random() < (w * dt) % 1 ? 1 : 0));
      const p = Math.floor(proc); q -= p; done += p;
      $("#mqLen").textContent = q; $("#mqDone").textContent = done;
      $("#mqWait").textContent = w ? (q / w).toFixed(1) + " s" : "∞";
      const show = Math.min(q, 40);
      $("#mqQueue").innerHTML = Array.from({ length: show }, (_, i) => `<span class="msg${q > 40 && i > 34 ? " over" : ""}"></span>`).join("") + (q > 40 ? `<span class="readout">+${q - 40}</span>` : q === 0 ? '<span class="readout">empty: workers are idle</span>' : "");
    }, 250);
  })();

  /* ---------------- Lesson 11: metrics + pipeline ---------------- */
  (() => {
    const rps = [], lat = []; let incident = 0;
    function spark(cv, data, color, max) {
      const ctx = cv.getContext("2d"), w = cv.width = cv.clientWidth * devicePixelRatio, h = cv.height = 70 * devicePixelRatio;
      ctx.clearRect(0, 0, w, h); ctx.lineWidth = 2 * devicePixelRatio; ctx.strokeStyle = color; ctx.beginPath();
      data.forEach((v, i) => { const x = i / 59 * w, y = h - (v / max) * (h - 6) - 3; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke();
    }
    setInterval(() => {
      const t = Date.now() / 1000;
      rps.push(600 + 200 * Math.sin(t / 3) + Math.random() * 80 - (incident ? 300 : 0));
      lat.push(80 + Math.random() * 25 + (incident ? 380 + Math.random() * 120 : 0));
      if (rps.length > 60) { rps.shift(); lat.shift(); }
      if (incident) incident--;
      spark($("#mRps"), rps, cssVar("--accent"), 1000);
      spark($("#mLat"), lat, incident ? cssVar("--bad") : cssVar("--good"), 600);
      $("#mAlert").innerHTML = incident ? `<span style="color:var(--bad)">🚨 ALERT: p95 latency > 300 ms. On-call engineer paged.</span>` : "All systems normal.";
    }, 300);
    $("#mIncident").onclick = () => { incident = 25; };
    const STEPS = ["💾 Commit", "🔨 Build", "🧪 Test", "📦 Package", "🚀 Deploy US-East", "🚀 Deploy US-West"];
    const pipe = $("#pipe");
    STEPS.forEach(s => { const e = document.createElement("span"); e.className = "tag"; e.style.padding = "6px 12px"; e.textContent = s; pipe.appendChild(e); });
    let k = 0;
    setInterval(() => {
      [...pipe.children].forEach((e, i) => { e.className = "tag" + (i < k ? " live" : i === k ? " done" : ""); });
      k = (k + 1) % (STEPS.length + 2);
    }, 800);
  })();

  /* ---------------- Lesson 12: sharding ---------------- */
  (() => {
    const COUNTRIES = ["US", "US", "US", "US", "US", "IN", "IN", "IN", "BR", "DE", "JP", "US", "IN", "US", "GB"];
    let users, prevMap = null, moved = 0;
    function reset() {
      users = Array.from({ length: 40 }, (_, i) => ({ id: 1000 + i * 7 + (i % 3), c: COUNTRIES[i % COUNTRIES.length], celeb: false }));
      prevMap = null; moved = 0; render();
    }
    const shardOf = (u, n) => {
      if ($("#shKey").value === "id") return u.id % n;
      const order = ["US", "IN", "BR", "DE", "JP", "GB", "FR", "CA"];
      return order.indexOf(u.c) % n;
    };
    function render(trackMove) {
      const n = +$("#shN").value; $("#shNV").textContent = n;
      const map = new Map(users.map(u => [u.id, shardOf(u, n)]));
      if (trackMove && prevMap) moved = users.filter(u => prevMap.get(u.id) !== map.get(u.id)).length;
      const buckets = Array.from({ length: n }, () => []);
      users.forEach(u => buckets[map.get(u.id)].push(u));
      const load = buckets.map(b => b.reduce((s, u) => s + (u.celeb ? 20 : 1), 0));
      const maxLoad = Math.max(...load);
      $("#shGrid").innerHTML = buckets.map((b, i) => `<div class="shard${load[i] === maxLoad && users.some(u => u.celeb) && b.some(u => u.celeb) ? " hot" : ""}"><h5><span>Shard ${i}</span><span class="readout">${b.length} rows</span></h5><div class="bar" style="height:6px;background:var(--surface-2);border-radius:9px;overflow:hidden;margin-bottom:6px"><i style="display:block;height:100%;width:${maxLoad ? load[i] / maxLoad * 100 : 0}%;background:${load[i] === maxLoad ? "var(--bad)" : "var(--accent)"}"></i></div><div class="chips">${b.map(u => `<span class="chip${u.celeb ? " celeb" : ""}${trackMove && prevMap && prevMap.get(u.id) !== map.get(u.id) ? " moved" : ""}" title="${u.c}">${u.celeb ? "⭐" : ""}${$("#shKey").value === "id" ? u.id : u.c}</span>`).join("")}</div><small class="readout">load ${load[i]}</small></div>`).join("");
      $("#shMoved").textContent = `${moved}/${users.length}`;
      const sizes = buckets.map(b => b.length);
      $("#shSkew").textContent = `${Math.max(...sizes)} / ${Math.min(...sizes)}`;
      prevMap = map;
    }
    $("#shN").oninput = () => render(true);
    $("#shKey").onchange = () => { prevMap = null; moved = 0; render(); };
    $("#shCeleb").onclick = () => {
      const u = users.find(x => !x.celeb && Math.random() < 0.15) || users.find(x => !x.celeb);
      if (u) u.celeb = true;
      render();
    };
    $("#shReset").onclick = reset;
    reset();
  })();

  /* ---------------- Flashcards ---------------- */
  (() => {
    let cards = [
      ["DNS", "The internet's phone book: translates a domain name into the IP address of a server."],
      ["Vertical scaling", "Making one machine bigger (more CPU/RAM). Simple, but has a ceiling and no failover."],
      ["Horizontal scaling", "Adding more machines to a pool. Needs a load balancer and stateless servers."],
      ["Load balancer", "Distributes requests across healthy servers; clients see only its public IP."],
      ["Health check", "A periodic probe the load balancer uses to detect and skip failed servers."],
      ["Primary / replica", "Replication where one node takes writes and copies changes to read-only replicas."],
      ["Replication lag", "The delay before a write on the primary shows up on replicas, which causes stale reads."],
      ["Failover", "Automatically switching to a standby (e.g. promoting a replica) when a component fails."],
      ["Read-through cache", "Check the cache; on a miss, read the DB, store the result in cache, return it."],
      ["TTL", "Time-to-live: how long a cached item stays valid before it expires."],
      ["LRU eviction", "When the cache is full, remove the item that was used least recently."],
      ["SPOF", "Single point of failure: a component whose failure takes down the whole system."],
      ["CDN", "Geographically distributed edge servers that cache static content close to users."],
      ["Stateless web tier", "Web servers keep no per-user data; state lives in a shared store so any server can serve anyone."],
      ["Sticky sessions", "Load balancer pins a user to one server. A workaround for stateful servers, at a cost."],
      ["GeoDNS", "DNS that returns different IPs depending on the user's location, routing them to the nearest data center."],
      ["Message queue", "A durable buffer that decouples producers from consumers so they scale and fail independently."],
      ["Sharding", "Splitting a database into smaller ones with the same schema, each holding a subset of rows."],
      ["Sharding key", "The column (e.g. user_id) used to decide which shard a row goes to."],
      ["Celebrity problem", "One very hot key overloads its shard; also called a hotspot key."],
      ["Denormalization", "Duplicating data so a query can be answered from one table/shard without joins."]
    ];
    let i = 0;
    const fc = $("#fc");
    const show = () => { fc.classList.remove("flipped"); setTimeout(() => { $("#fcFront").textContent = cards[i][0]; $("#fcBack").textContent = cards[i][1]; }, 150); $("#fcPos").textContent = `${i + 1} / ${cards.length}`; };
    fc.onclick = () => fc.classList.toggle("flipped");
    $("#fcPrev").onclick = () => { i = (i - 1 + cards.length) % cards.length; show(); };
    $("#fcNext").onclick = () => { i = (i + 1) % cards.length; show(); };
    $("#fcShuffle").onclick = () => { cards = cards.sort(() => Math.random() - .5); i = 0; show(); };
    document.addEventListener("keydown", e => {
      const r = $("#flashcards").getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0 || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.key === " ") { e.preventDefault(); fc.classList.toggle("flipped"); }
      if (e.key === "ArrowRight") $("#fcNext").click();
      if (e.key === "ArrowLeft") $("#fcPrev").click();
    });
    $("#fcFront").textContent = cards[0][0]; $("#fcBack").textContent = cards[0][1]; $("#fcPos").textContent = `1 / ${cards.length}`;
  })();

  /* ---------------- Quiz ---------------- */
  (() => {
    const Q = [
      ["Your single server is at 95% CPU and you need a fix by tonight with no code changes. What's the quickest move?", ["Shard the database", "Scale vertically to a larger machine", "Add a message queue", "Move to multiple data centers"], 1, "Scaling up needs no architectural change, which makes it the fastest short-term fix while traffic is still modest."],
      ["Why do web servers behind a load balancer typically use private IPs?", ["Private IPs are faster", "So they can't be reached directly from the internet", "DNS can't resolve public IPs", "It's required for HTTPS"], 1, "Only the load balancer is public; hiding servers reduces the attack surface."],
      ["In a primary-replica setup, where do INSERT/UPDATE/DELETE statements go?", ["Any replica", "The replica with least load", "The primary", "All nodes in parallel"], 2, "All writes go to the primary, which then propagates changes to replicas."],
      ["A user updates their profile and immediately sees the old version. Most likely cause?", ["Cache eviction", "Replication lag on the replica serving the read", "DNS caching", "Sticky sessions"], 1, "The read hit a replica that hadn't received the write yet."],
      ["Which data is the best candidate for caching?", ["A bank account balance that changes every second", "A product catalog read millions of times and updated daily", "One-time password codes", "Audit logs"], 1, "Read-heavy, rarely changing data gives high hit rates with little staleness risk."],
      ["You deployed a new logo but users still see the old one from the CDN. The cleanest fix?", ["Restart the web servers", "Lower the DB TTL", "Version the URL, e.g. logo.png?v=2", "Disable the CDN"], 2, "A new URL is a new cache key, so every edge fetches the new file."],
      ["What problem does moving sessions to a shared store solve?", ["Slow database queries", "Requests can go to any server, enabling easy autoscaling", "High CDN costs", "Hot shards"], 1, "Stateless servers are interchangeable, so you can add or remove them freely."],
      ["A burst of photo uploads arrives. With a message queue in place, what happens?", ["Uploads are rejected", "Jobs wait in the queue and workers drain them; you can add workers", "The database crashes", "The CDN processes them"], 1, "The queue buffers spikes and lets producers and consumers scale independently."],
      ["You shard users with user_id % 4 and later change to % 5. What's the main issue?", ["Joins become easier", "Most rows have to move to a different shard", "Nothing changes", "Replication stops"], 1, "Modulo-based mapping remaps most keys when N changes. Consistent hashing reduces this."],
      ["A celebrity account overloads one shard. A reasonable mitigation is:", ["Delete the account", "Give hot keys their own dedicated shard (or split them further)", "Remove all replicas", "Turn off the cache"], 1, "Isolating hotspot keys spreads the load so other users on that shard aren't affected."]
    ];
    let answered = 0, score = 0;
    function build() {
      answered = 0; score = 0; $("#quizScore").textContent = "";
      $("#quizBox").innerHTML = Q.map((q, i) => `<div class="quiz-q" data-i="${i}"><p class="q">${i + 1}. ${q[0]}</p>${q[1].map((o, j) => `<button class="btn opt" data-j="${j}">${o}</button>`).join("")}<p class="explain">💡 ${q[3]}</p></div>`).join("");
      $$(".quiz-q").forEach(box => {
        const q = Q[+box.dataset.i];
        $$(".opt", box).forEach(b => b.onclick = () => {
          if (box.classList.contains("answered")) return;
          box.classList.add("answered");
          const j = +b.dataset.j;
          $$(".opt", box)[q[2]].classList.add("right");
          if (j !== q[2]) b.classList.add("wrong"); else score++;
          answered++;
          if (answered === Q.length) {
            const prev = SD.Progress.chapter(CH).quiz;
            if (!prev || score >= prev.score) SD.Progress.setQuiz(CH, score, Q.length);
            $("#quizScore").textContent = `Score: ${score}/${Q.length} ${score === Q.length ? "🏆 Perfect!" : score >= 7 ? "🎉 Nice work!" : "📖 Review the labs and try again."}`;
          } else $("#quizScore").textContent = `${answered}/${Q.length} answered`;
        });
      });
    }
    $("#quizRetry").onclick = build;
    build();
  })();
})();
