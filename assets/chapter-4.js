// Chapter 4 interactivity: rate limiter algorithms and distributed concerns.
(() => {
  const CH = "ch4";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  SD.initChapter(CH);

  /* ---------- Algorithms (time in ms) ---------- */
  class TokenBucket {
    constructor(cap, rate) { this.cap = cap; this.rate = rate; this.tokens = cap; this.last = 0; }
    refill(t) { this.tokens = Math.min(this.cap, this.tokens + (t - this.last) / 1000 * this.rate); this.last = t; }
    allow(t) { this.refill(t); if (this.tokens >= 1) { this.tokens -= 1; return true; } return false; }
  }
  class LeakyBucket {
    constructor(cap, rate) { this.cap = cap; this.rate = rate; this.q = []; this.next = null; this.out = []; }
    leak(t) {
      const gap = 1000 / this.rate;
      while (this.q.length && this.next !== null && this.next <= t) { this.out.push({ t: this.next, wait: this.next - this.q.shift() }); this.next += gap; }
      if (!this.q.length) this.next = null;
    }
    allow(t) {
      this.leak(t);
      if (this.q.length >= this.cap) return false;
      this.q.push(t);
      if (this.next === null) this.next = t + 1000 / this.rate;
      return true;
    }
  }
  class FixedWindow {
    constructor(limit, win) { this.limit = limit; this.win = win; this.w = -1; this.count = 0; this.hist = {}; }
    allow(t) { const w = Math.floor(t / this.win); if (w !== this.w) { this.w = w; this.count = 0; } this.hist[w] = this.hist[w] || 0; if (this.count < this.limit) { this.count++; this.hist[w]++; return true; } return false; }
  }
  class SlidingLog {
    constructor(limit, win) { this.limit = limit; this.win = win; this.log = []; }
    allow(t) { this.log = this.log.filter(x => x > t - this.win); this.log.push(t); return this.log.length <= this.limit; }
  }
  class SlidingCounter {
    constructor(limit, win) { this.limit = limit; this.win = win; this.c = {}; }
    allow(t) { const w = Math.floor(t / this.win), pos = (t % this.win) / this.win; const est = (this.c[w] || 0) + (this.c[w - 1] || 0) * (1 - pos); if (est + 1 <= this.limit) { this.c[w] = (this.c[w] || 0) + 1; return true; } return false; }
  }

  /* ---------- Lesson 1: with/without ---------- */
  (() => {
    let bot = false, blocked = 0;
    $("#wBot").onclick = () => { bot = !bot; $("#wBot").textContent = bot ? "🛑 Stop bot" : "🤖 Launch abusive bot"; };
    setInterval(() => {
      const lim = $("#wLim").checked;
      let cpu = 20 + (bot ? (lim ? 6 : 95) : 0) + Math.random() * 4;
      cpu = Math.min(100, cpu);
      const served = bot && !lim ? 35 + Math.random() * 10 : 99 + Math.random();
      if (bot && lim) blocked += 40 + Math.floor(Math.random() * 20);
      $("#wCpu").textContent = Math.round(cpu) + "%"; $("#wNorm").textContent = Math.round(Math.min(100, served)) + "%"; $("#wBlock").textContent = blocked.toLocaleString();
      $("#wBar").style.width = cpu + "%"; $("#wBar").style.background = cpu > 85 ? cssVar("--bad") : cssVar("--accent");
    }, 400);
  })();

  /* ---------- Lesson 3: placement ---------- */
  (() => {
    const OPTS = {
      client: ["Client-side", ["📱 Client + limiter", "🖥 API servers"], "Easy to build, but <b>unreliable</b>: anyone can modify or bypass client code, and you often don't control every client. Fine as a courtesy, never as protection."],
      server: ["Inside API servers", ["📱 Client", "🖥 API servers + limiter"], "Full control, but every service re-implements it and the counters must still be shared across servers."],
      middleware: ["Middleware", ["📱 Client", "🚦 Rate limiter", "🖥 API servers"], "A dedicated layer in front of the APIs. Throttled requests get a 429 before they ever reach your servers. This is our design."],
      gateway: ["API gateway", ["📱 Client", "🚪 API gateway (auth, TLS, limits…)", "🖥 Microservices"], "If you already run a managed gateway for auth, IP allow-listing and routing, adding rate limiting there is the least work."]
    };
    Object.entries(OPTS).forEach(([k, o]) => { const b = document.createElement("button"); b.className = "btn"; b.textContent = o[0]; b.dataset.k = k; b.onclick = () => show(k); $("#plBtns").appendChild(b); });
    function show(k) {
      const o = OPTS[k], svg = $("#plSvg"); svg.innerHTML = "";
      const n = o[1].length, gap = 760 / n;
      o[1].forEach((label, i) => {
        const x = gap * i + gap / 2;
        if (i) { const d = `M${x - gap + 95} 85 L${x - 95} 85`; svgEl("path", { d, class: "edge" }, svg); const c = svgEl("circle", { r: 5, class: "packet" }, svg); svgEl("animateMotion", { dur: "1.2s", repeatCount: "indefinite", path: d }, c); }
        const g = svgEl("g", { class: "node fade-in" + (/limiter|limits|Rate/.test(label) ? " hot" : "") }, svg);
        svgEl("rect", { x: x - 95, y: 60, width: 190, height: 50, rx: 10 }, g);
        svgEl("text", { x, y: 90, "text-anchor": "middle", "font-size": 13 }, g).textContent = label;
      });
      $("#plNote").innerHTML = `<b>${o[0]}.</b> ${o[2]}`;
      $$("#plBtns .btn").forEach(b => b.classList.toggle("on", b.dataset.k === k));
    }
    show("middleware");
  })();

  /* ---------- Generic live algorithm lab ---------- */
  function liveLab(root, kind) {
    const P = {
      token: [["Bucket size", "cap", 1, 10, 1, 4], ["Refill (tokens/s)", "rate", 0.5, 5, 0.5, 1]],
      leak: [["Queue size", "cap", 1, 10, 1, 4], ["Outflow (req/s)", "rate", 0.5, 5, 0.5, 1]],
      fixed: [["Limit per window", "limit", 1, 10, 1, 4], ["Window (s)", "win", 2, 10, 1, 4]]
    }[kind];
    root.innerHTML = `
      <div class="row">${P.map(p => `<label class="ctl">${p[0]} <input type="range" data-k="${p[1]}" min="${p[2]}" max="${p[3]}" step="${p[4]}" value="${p[5]}"> <b data-v="${p[1]}"></b></label>`).join("")}</div>
      <div class="row" style="margin-top:8px"><button class="btn primary" data-a="one">Send 1 request</button><button class="btn" data-a="burst">Burst ×8</button>${kind === "fixed" ? '<button class="btn" data-a="edge">⚡ Edge burst</button>' : ""}<label class="ctl">Auto traffic <input type="range" data-a="auto" min="0" max="6" step="0.5" value="0"> <b data-v="auto"></b></label><button class="btn" data-a="reset">Reset</button></div>
      <div class="algo-viz"><div data-viz></div><div><canvas class="timeline" height="110"></canvas><div class="kpis"><div class="kpi"><b data-k="ok">0</b><span>${kind === "leak" ? "queued" : "allowed"}</span></div><div class="kpi"><b data-k="no">0</b><span>rejected (429)</span></div>${kind === "leak" ? '<div class="kpi"><b data-k="out">0</b><span>processed</span></div><div class="kpi"><b data-k="wait">0 s</b><span>last queue wait</span></div>' : ""}</div></div></div>`;
    const val = k => +$(`[data-k="${k}"]`, root).value;
    let algo, events, t0, ok, no, autoAcc;
    const make = () => kind === "token" ? new TokenBucket(val("cap"), val("rate")) : kind === "leak" ? new LeakyBucket(val("cap"), val("rate")) : new FixedWindow(val("limit"), val("win") * 1000);
    function reset() { t0 = performance.now(); algo = make(); events = []; ok = 0; no = 0; autoAcc = 0; }
    const now = () => performance.now() - t0;
    function send() { const t = now(), r = algo.allow(t); events.push({ t, ok: r }); r ? ok++ : no++; }
    $$("input[data-k]", root).forEach(i => i.oninput = () => { reset(); labels(); });
    function labels() { $$("[data-v]", root).forEach(b => { const k = b.dataset.v; b.textContent = k === "auto" ? $('[data-a="auto"]', root).value + "/s" : val(k); }); }
    $('[data-a="one"]', root).onclick = send;
    $('[data-a="burst"]', root).onclick = () => { for (let i = 0; i < 8; i++) setTimeout(send, i * 40); };
    $('[data-a="reset"]', root).onclick = reset;
    const edge = $('[data-a="edge"]', root);
    if (edge) edge.onclick = () => {
      const w = val("win") * 1000, t = now(), toEnd = w - (t % w);
      const wait = toEnd < 900 ? toEnd + w - 600 : toEnd - 600;
      edge.disabled = true; edge.textContent = "⏳ waiting for window edge…";
      setTimeout(() => { for (let i = 0; i < val("limit"); i++) setTimeout(send, i * 60); }, wait);
      setTimeout(() => { for (let i = 0; i < val("limit"); i++) setTimeout(send, i * 60); edge.disabled = false; edge.textContent = "⚡ Edge burst"; }, wait + 700);
    };
    const cv = $("canvas", root), viz = $("[data-viz]", root);
    function draw() {
      const t = now();
      const rateAuto = +$('[data-a="auto"]', root).value;
      autoAcc += rateAuto * 0.05;
      while (autoAcc >= 1) { autoAcc -= 1; send(); }
      if (kind === "token") algo.refill(t);
      if (kind === "leak") algo.leak(t);
      // visual state
      if (kind === "token") {
        const n = Math.floor(algo.tokens + 1e-9);
        viz.innerHTML = `<div class="bucket"><div class="fill" style="height:${algo.tokens / algo.cap * 100}%"></div><div class="toks">${'<span class="tok"></span>'.repeat(n)}</div></div><div class="bucket-label">${algo.tokens.toFixed(1)} / ${algo.cap} tokens · +${algo.rate}/s</div>`;
      } else if (kind === "leak") {
        viz.innerHTML = `<div class="bucket"><div class="fill" style="height:${algo.q.length / algo.cap * 100}%"></div><div class="toks">${'<span class="req"></span>'.repeat(algo.q.length)}</div></div>${algo.q.length ? '<div class="drip"></div>' : '<div style="height:12px"></div>'}<div class="bucket-label">${algo.q.length} / ${algo.cap} queued · −${algo.rate}/s</div>`;
        $('[data-k="out"]', root).textContent = algo.out.length;
        const lw = algo.out[algo.out.length - 1]; $('[data-k="wait"]', root).textContent = lw ? (lw.wait / 1000).toFixed(1) + " s" : "0 s";
      } else {
        const w = algo.win, cur = Math.floor(t / w);
        viz.innerHTML = `<div class="win-row">${[cur - 2, cur - 1, cur].map(i => i < 0 ? "" : `<div class="win${i === cur ? " cur" : ""}">window ${i}<br><b style="font-size:18px">${i === cur ? (algo.w === cur ? algo.count : 0) : (algo.hist[i] || 0)}</b>/${algo.limit}</div>`).join("")}</div><div class="bucket-label">resets in ${((w - t % w) / 1000).toFixed(1)} s</div>`;
      }
      $('[data-k="ok"]', root).textContent = ok; $('[data-k="no"]', root).textContent = no;
      // timeline
      const ctx = cv.getContext("2d"), W = cv.width = cv.clientWidth * devicePixelRatio, H = cv.height = 110 * devicePixelRatio, span = 12000, d = devicePixelRatio;
      ctx.clearRect(0, 0, W, H);
      const x = tt => W - (t - tt) / span * W;
      ctx.font = `${11 * d}px system-ui`; ctx.fillStyle = cssVar("--muted");
      if (kind === "fixed") { const w = algo.win; for (let b = Math.floor((t - span) / w) * w; b <= t; b += w) { if (b < 0) continue; ctx.strokeStyle = cssVar("--border"); ctx.lineWidth = d; ctx.beginPath(); ctx.moveTo(x(b), 0); ctx.lineTo(x(b), H); ctx.stroke(); } }
      ctx.fillText("incoming →", 6 * d, 14 * d);
      if (kind === "leak") ctx.fillText("processed →", 6 * d, H - 8 * d);
      events.forEach(e => { if (t - e.t > span) return; ctx.fillStyle = e.ok ? cssVar("--good") : cssVar("--bad"); ctx.beginPath(); ctx.arc(x(e.t), (e.ok ? 40 : 62) * d, 5 * d, 0, 7); ctx.fill(); });
      if (kind === "leak") algo.out.forEach(o => { if (t - o.t > span) return; ctx.fillStyle = cssVar("--accent"); ctx.fillRect(x(o.t) - 4 * d, H - 30 * d, 8 * d, 12 * d); });
      ctx.fillStyle = cssVar("--muted"); ctx.fillText("● allowed   ● rejected", W - 140 * d, 14 * d);
      events = events.filter(e => t - e.t < span + 500);
    }
    reset(); labels();
    setInterval(draw, 50);
  }
  liveLab($("#labToken"), "token");
  liveLab($("#labLeak"), "leak");
  liveLab($("#labFixed"), "fixed");

  /* ---------- Lesson 7: sliding counter calculator ---------- */
  (() => {
    function upd() {
      const L = +$("#swL").value, P = +$("#swP").value, C = +$("#swC").value, T = +$("#swT").value / 100;
      $("#swLV").textContent = L; $("#swPV").textContent = P; $("#swCV").textContent = C; $("#swTV").textContent = Math.round(T * 100) + "%";
      const overlap = 1 - T, est = C + P * overlap, allow = est + 1 <= L;
      const svg = $("#swSvg"); svg.innerHTML = "";
      const X0 = 40, Wd = 300;
      [[X0, "previous window", P], [X0 + Wd, "current window", C]].forEach(([x, lab, n]) => {
        svgEl("rect", { x, y: 30, width: Wd, height: 40, fill: cssVar("--surface-2"), stroke: cssVar("--border") }, svg);
        svgEl("text", { x: x + Wd / 2, y: 22, "text-anchor": "middle", "font-size": 12, fill: cssVar("--muted") }, svg).textContent = `${lab}: ${n} req`;
        for (let i = 0; i < n; i++) svgEl("circle", { cx: x + 10 + (i + 0.5) * ((lab.startsWith("current") ? Wd * T : Wd) - 20) / Math.max(n, 1), cy: 50, r: 4, fill: cssVar("--accent") }, svg);
      });
      const rs = X0 + Wd * T, re = X0 + Wd + Wd * T;
      svgEl("rect", { x: rs, y: 26, width: re - rs, height: 48, fill: allow ? cssVar("--good") : cssVar("--bad"), opacity: 0.15, stroke: allow ? cssVar("--good") : cssVar("--bad"), "stroke-width": 2, rx: 6 }, svg);
      svgEl("text", { x: (rs + re) / 2, y: 95, "text-anchor": "middle", "font-size": 12, fill: cssVar("--text") }, svg).textContent = "rolling 1-window range";
      svgEl("line", { x1: re, y1: 20, x2: re, y2: 80, stroke: cssVar("--text"), "stroke-width": 2 }, svg);
      svgEl("text", { x: re + 4, y: 18, "font-size": 11, fill: cssVar("--text") }, svg).textContent = "now";
      $("#swRes").innerHTML = `Estimate = ${C} + ${P} × ${overlap.toFixed(2)} = <b>${est.toFixed(2)}</b>. Adding this request makes ${(est + 1).toFixed(2)} ${allow ? "≤" : ">"} ${L}, so the request is <b style="color:${allow ? "var(--good)" : "var(--bad)"}">${allow ? "ALLOWED" : "REJECTED (429)"}</b>.`;
    }
    ["swL", "swP", "swC", "swT"].forEach(id => $("#" + id).oninput = upd); upd();
  })();

  /* ---------- Lesson 8: showdown ---------- */
  (() => {
    const ALGOS = [["Token bucket", () => new TokenBucket(5, 5), "#6366f1"], ["Leaking bucket", () => new LeakyBucket(5, 5), "#0ea5e9"], ["Fixed window", () => new FixedWindow(5, 1000), "#c98a07"], ["Sliding log", () => new SlidingLog(5, 1000), "#10a36b"], ["Sliding counter", () => new SlidingCounter(5, 1000), "#d9443b"]];
    function traffic(p) {
      const ts = [];
      if (p === "steady") for (let t = 125; t < 10000; t += 250) ts.push(t);
      if (p === "burst") [1500, 5500].forEach(b => { for (let i = 0; i < 20; i++) ts.push(b + i * 15); });
      if (p === "edge") [1, 3, 5, 7].forEach(s => { for (let i = 0; i < 5; i++) { ts.push(s * 1000 - 100 + i * 15); ts.push(s * 1000 + 10 + i * 15); } });
      if (p === "flood") for (let t = 40; t < 10000; t += 83) ts.push(t);
      return ts.sort((a, b) => a - b);
    }
    $("#sdRun").onclick = async () => {
      const ts = traffic($("#sdPat").value);
      const res = ALGOS.map(([n, mk, c]) => {
        const a = mk(); let maxWait = 0;
        const r = ts.map(t => { const ok = a.allow(t); return ok; });
        if (a instanceof LeakyBucket) { a.leak(1e9); maxWait = Math.max(0, ...a.out.map(o => o.wait)); }
        // worst 1-second window of allowed requests
        const allowedT = ts.filter((_, i) => r[i]); let worst = 0;
        allowedT.forEach((t, i) => { let j = i; while (j < allowedT.length && allowedT[j] < t + 1000) j++; worst = Math.max(worst, j - i); });
        return { n, c, r, ok: r.filter(Boolean).length, worst, maxWait };
      });
      const cv = $("#sdCanvas"), d = devicePixelRatio, W = cv.width = cv.clientWidth * d, H = cv.height = 220 * d, ctx = cv.getContext("2d");
      $("#sdRun").disabled = true;
      for (let frame = 0; frame <= 40; frame++) {
        const lim = frame / 40 * 10000;
        ctx.clearRect(0, 0, W, H); ctx.font = `${11 * d}px system-ui`;
        const left = 110 * d, rowH = (H - 20 * d) / 5;
        for (let s = 0; s <= 10; s++) { const x = left + s / 10 * (W - left - 10 * d); ctx.strokeStyle = cssVar("--border"); ctx.lineWidth = d; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H - 16 * d); ctx.stroke(); ctx.fillStyle = cssVar("--muted"); ctx.fillText(s + "s", x - 6 * d, H - 3 * d); }
        res.forEach((r, k) => {
          const y = k * rowH + rowH / 2;
          ctx.fillStyle = cssVar("--text"); ctx.fillText(r.n, 6 * d, y + 4 * d);
          ts.forEach((t, i) => { if (t > lim) return; const x = left + t / 10000 * (W - left - 10 * d); ctx.fillStyle = r.r[i] ? cssVar("--good") : cssVar("--bad"); ctx.globalAlpha = r.r[i] ? 1 : .55; ctx.fillRect(x - 1.5 * d, y - (r.r[i] ? 9 : 4) * d, 3 * d, (r.r[i] ? 18 : 8) * d); });
          ctx.globalAlpha = 1;
        });
        await sleep(30);
      }
      $("#sdRun").disabled = false;
      $("#sdBars").innerHTML = res.map(r => `<div class="r"><span>${r.n}</span><div class="b"><i style="width:${r.ok / ts.length * 100}%;background:${cssVar("--good")}"></i><i style="width:${(1 - r.ok / ts.length) * 100}%;background:${cssVar("--bad")};opacity:.5"></i></div><span class="mono">${r.ok}/${ts.length}</span></div>`).join("");
      const p = $("#sdPat").value;
      const fw = res[2], sl = res[3];
      $("#sdNote").innerHTML = {
        steady: "Steady traffic under the limit: every algorithm lets everything through. Algorithms only differ when traffic gets uneven.",
        burst: `Bursts: token bucket lets the first 5 through instantly (its bucket size) and then only what refills. Leaking bucket accepts only what fits in its queue and makes them wait (up to ${(res[1].maxWait / 1000).toFixed(1)} s).`,
        edge: `Window edges: fixed window let up to <b>${fw.worst}</b> requests through in a single second (limit 5!). Sliding log never exceeded <b>${sl.worst}</b> in any rolling second.`,
        flood: "Sustained flood: all algorithms converge on ≈5/s allowed. They differ in which requests get dropped and how bursty the allowed ones are."
      }[p] + ` <span class="readout">Worst rolling 1-second count allowed: ${res.map(r => `${r.n.split(" ")[0]} ${r.worst}`).join(" · ")}</span>`;
    };
  })();

  /* ---------- Lesson 9: headers ---------- */
  (() => {
    const tb = new TokenBucket(5, 0.5), t0 = performance.now();
    function call() {
      const t = performance.now() - t0, ok = tb.allow(t);
      const rem = Math.floor(tb.tokens), retry = ok ? null : Math.ceil((1 - tb.tokens) / tb.rate);
      return ok
        ? `<span class="s200">HTTP/1.1 200 OK</span>\nX-Ratelimit-Limit: 5\nX-Ratelimit-Remaining: ${rem}\nContent-Type: application/json\n\n{ "orders": [ … ] }`
        : `<span class="s429">HTTP/1.1 429 Too Many Requests</span>\nX-Ratelimit-Limit: 5\nX-Ratelimit-Remaining: 0\nRetry-After: ${retry}\nContent-Type: application/json\n\n{ "error": "rate_limited", "message": "Slow down! Try again in ${retry}s." }`;
    }
    $("#hdSend").onclick = () => { $("#hdResp").innerHTML = call(); };
    $("#hdSpam").onclick = async () => { for (let i = 0; i < 8; i++) { $("#hdResp").innerHTML = `<span class="readout">request ${i + 1}/8</span>\n` + call(); await sleep(250); } };
  })();

  /* ---------- Lesson 10: race ---------- */
  (() => {
    const add = (id, html, bg) => { const d = document.createElement("div"); d.innerHTML = html; if (bg) d.style.background = bg; $(id).appendChild(d); };
    const clear = () => { $("#rcA").innerHTML = "<b>Server A</b>"; $("#rcR").innerHTML = "<b>Redis counter</b>"; $("#rcB").innerHTML = "<b>Server B</b>"; };
    let busy = false;
    async function run(steps, result) {
      if (busy) return; busy = true; clear(); $("#rcRes").textContent = "Running…";
      for (const [col, html, bg] of steps) { add(col, html, bg); await sleep(650); }
      $("#rcRes").innerHTML = result; busy = false;
    }
    const G = "var(--good-soft)", R = "var(--bad-soft)";
    $("#rcNaive").onclick = () => run([
      ["#rcR", "counter = 2 (limit 3)"], ["#rcA", "GET counter → 2"], ["#rcB", "GET counter → 2"],
      ["#rcA", "2 < 3 ✓ allow", G], ["#rcB", "2 < 3 ✓ allow", G],
      ["#rcA", "SET counter 3"], ["#rcR", "counter = 3"], ["#rcB", "SET counter 3"], ["#rcR", "counter = 3 ❗ (should be 4)", R]
    ], "❌ Both requests were allowed, so 4 requests got through with a limit of 3, and the counter is wrong. Under heavy concurrency this leaks much more.");
    $("#rcAtomic").onclick = () => run([
      ["#rcR", "counter = 2 (limit 3)"], ["#rcA", "EVAL check_and_incr.lua"], ["#rcR", "🔒 script A: 2+1=3 ≤ 3"], ["#rcA", "✓ allowed", G],
      ["#rcB", "EVAL check_and_incr.lua"], ["#rcR", "🔒 script B: 3+1=4 > 3"], ["#rcB", "✗ 429 rejected", R], ["#rcR", "counter = 3 ✓"]
    ], "✅ Redis runs each script atomically, one after another, so the check and increment can't interleave. Exactly 3 allowed.");
  })();

  SD.flashcards([
    ["Rate limiter", "Controls how many requests a client may send in a time period; excess requests are rejected."],
    ["Why rate limit?", "Prevent abuse/DoS, cut costs (servers and paid APIs), avoid overload, keep things fair."],
    ["Client-side limiting", "Unreliable: clients can be modified or bypassed. Enforce on the server side."],
    ["API gateway", "Managed service in front of APIs handling auth, IP allow-lists, routing, and often rate limiting."],
    ["Token bucket", "Tokens refill at a fixed rate up to a capacity; each request spends one. Allows bursts."],
    ["Leaking bucket", "FIFO queue drained at a fixed rate; full queue drops requests. Smooth output."],
    ["Fixed window counter", "Counter per fixed time window. Weakness: up to 2× bursts at window edges."],
    ["Sliding window log", "Keeps request timestamps; exact but memory-heavy."],
    ["Sliding window counter", "current + previous × overlap%: a cheap, close approximation of a rolling window."],
    ["Redis INCR / EXPIRE", "Atomic increment of a counter / automatic deletion of the key after a timeout."],
    ["HTTP 429", "Too Many Requests: the status code for a throttled request."],
    ["Rate limit headers", "X-Ratelimit-Limit, X-Ratelimit-Remaining, Retry-After."],
    ["Race condition in limiting", "Read-then-write from multiple servers can over-allow. Fix with atomic Lua scripts / sorted sets."],
    ["Synchronization", "Share counters in a central store (e.g. Redis) instead of sticky sessions."],
    ["Hard vs soft limit", "Hard: never exceed. Soft: brief overshoot allowed."],
    ["Fail open", "If the limiter is down, let traffic through to keep the API available."],
    ["Client best practice", "Cache, respect limits, handle 429s, retry with exponential backoff."]
  ]);

  SD.quiz(CH, [
    ["Why is client-side rate limiting not enough?", ["It's too slow", "Clients can be modified or bypassed by malicious users", "Browsers don't support it", "It uses too much memory"], 1, "You can't trust code you don't control; enforce limits server-side."],
    ["Which algorithm naturally allows short bursts up to a set size?", ["Leaking bucket", "Token bucket", "Fixed window", "None"], 1, "Saved-up tokens can be spent all at once, up to the bucket capacity."],
    ["Which algorithm produces a perfectly steady output rate?", ["Token bucket", "Fixed window", "Leaking bucket", "Sliding log"], 2, "Requests are dequeued at a constant rate."],
    ["Limit 5/min with a fixed window. What's the worst case in any 60-second span?", ["5", "6", "10", "Unlimited"], 2, "5 at the end of one window + 5 at the start of the next."],
    ["The main downside of the sliding window log is…", ["Inaccuracy", "High memory use", "No burst support", "Needs a queue"], 1, "It stores a timestamp per request, even rejected ones."],
    ["Sliding counter: limit 10, previous window 8, current 4, 50% into the current window. Estimate?", ["4", "8", "12", "6"], 1, "4 + 8 × 0.5 = 8, so the request is allowed."],
    ["Which HTTP status means 'rate limited'?", ["403", "404", "429", "503"], 2, "429 Too Many Requests."],
    ["Why store counters in Redis rather than a relational DB?", ["Redis is free", "It's in-memory, fast, and supports atomic INCR/EXPIRE", "SQL can't count", "Redis is more durable"], 1, "Rate checks happen on every request and must be very fast."],
    ["Two servers read a counter, both see room, both increment. The fix?", ["Sticky sessions", "Atomic check-and-increment (e.g. Lua script)", "Bigger limits", "Client-side limits"], 1, "Atomic operations prevent interleaving without heavyweight locks."],
    ["A client keeps receiving 429s. Best client behaviour?", ["Retry immediately in a loop", "Honor Retry-After and back off exponentially", "Open more connections", "Switch IP address"], 1, "Backoff with jitter respects the limit and recovers gracefully."]
  ]);
})();
