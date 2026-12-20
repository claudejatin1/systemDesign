// Chapter 2 interactivity: estimation labs.
(() => {
  const CH = "ch2";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  SD.initChapter(CH);

  // ---------- formatting helpers ----------
  const num = n => {
    const a = Math.abs(n);
    if (a >= 1e12) return +(n / 1e12).toPrecision(3) + " trillion";
    if (a >= 1e9) return +(n / 1e9).toPrecision(3) + " billion";
    if (a >= 1e6) return +(n / 1e6).toPrecision(3) + " million";
    if (a >= 1e4) return Math.round(n).toLocaleString();
    return +n.toPrecision(3) + "";
  };
  const bytes = b => {
    const U = ["bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB"];
    let i = 0;
    while (Math.abs(b) >= 1000 && i < U.length - 1) { b /= 1000; i++; }
    return +b.toPrecision(3) + " " + U[i];
  };
  const dur = ns => {
    if (ns < 1e3) return +ns.toPrecision(3) + " ns";
    if (ns < 1e6) return +(ns / 1e3).toPrecision(3) + " µs";
    if (ns < 1e9) return +(ns / 1e6).toPrecision(3) + " ms";
    return +(ns / 1e9).toPrecision(3) + " s";
  };
  const humanSec = s => {
    if (s < 60) return Math.round(s) + " seconds";
    if (s < 3600) return +(s / 60).toPrecision(2) + " minutes";
    if (s < 86400) return +(s / 3600).toPrecision(2) + " hours";
    if (s < 86400 * 365) return +(s / 86400).toPrecision(2) + " days";
    return +(s / 86400 / 365).toPrecision(2) + " years";
  };
  const downtime = a => {
    const s = (1 - a) * 365 * 86400;
    return s < 60 ? s.toFixed(1) + " s" : s < 3600 ? (s / 60).toFixed(1) + " min" : s < 86400 ? (s / 3600).toFixed(1) + " h" : (s / 86400).toFixed(1) + " days";
  };

  /* ---------- Lesson 1: gut check ---------- */
  (() => {
    const Q = [
      ["Storing a 200-byte message for every person on Earth (~8 billion)", "≈ 1.6 TB. 8 × 10⁹ × 200 B = 1.6 × 10¹² B. It fits on one laptop drive!"],
      ["Requests per second if 10 million users each make 10 requests a day", "≈ 1,000 QPS. 10⁸ requests / 10⁵ seconds ≈ 1,000 (exactly ~1,160)."],
      ["Seconds in a year", "≈ 3 × 10⁷ (about 31.5 million). Handy for converting per-year to per-second."],
      ["Time to read 1 GB sequentially from RAM", "≈ a quarter of a second (~250 µs per MB × 1,000 MB)."]
    ];
    $("#gut").innerHTML = Q.map((q, i) => `<div class="pane" style="margin:8px 0"><div class="row" style="justify-content:space-between"><span>${i + 1}. ${q[0]}</span><button class="btn" data-i="${i}">Reveal</button></div><div class="reveal-step" id="gut${i}" style="margin-top:6px;color:var(--accent)">${q[1]}</div></div>`).join("");
    $$("#gut button").forEach(b => b.onclick = () => { $("#gut" + b.dataset.i).classList.toggle("show"); });
  })();

  /* ---------- Lesson 2: size calculator ---------- */
  (() => {
    const LAD = [["KB", 1e3], ["MB", 1e6], ["GB", 1e9], ["TB", 1e12], ["PB", 1e15], ["EB", 1e18]];
    const FEEL = [[1e6, "Fits in a single email attachment."], [1e9, "Fits in a phone's RAM."], [1e12, "Fits on a laptop SSD."], [1e14, "A single beefy database server with big disks."], [1e15, "A rack of storage servers. You'll want sharding."], [1e17, "Hundreds of PB: distributed object storage territory."], [Infinity, "Exabyte scale: only the largest companies on Earth."]];
    function upd() {
      const c = +$("#pCount").value || 0, s = +$("#pSize").value || 0, u = +$("#pUnit").value;
      const total = c * s * u;
      const ul = $("#pUnit").selectedOptions[0].text;
      $("#pWork").innerHTML = `${num(c)} items × ${s} ${ul}<br>= ${(c * s).toExponential(2).replace("e+", " × 10^")} ${ul}<br>= <span class="r">${bytes(total)}</span>`;
      $("#pLadder").innerHTML = LAD.map(([n, v], i) => `<div style="height:${20 + i * 28}px" class="${total >= v && total < v * 1000 ? "on" : ""}"><b>${n}</b><small>10^${3 * (i + 1)}</small></div>`).join("");
      $("#pFeel").textContent = "🧠 " + FEEL.find(f => total < f[0])[1];
    }
    ["pCount", "pSize", "pUnit"].forEach(id => $("#" + id).addEventListener("input", upd));
    upd();
  })();

  /* ---------- Lesson 3: latency explorer ---------- */
  const LAT = [
    ["L1 cache reference", 0.5, "mem"],
    ["Branch mispredict", 5, "mem"],
    ["L2 cache reference", 7, "mem"],
    ["Mutex lock/unlock", 25, "mem"],
    ["Main memory reference", 100, "mem"],
    ["Compress 1 KB (fast codec)", 10000, ""],
    ["Send 1 KB over 1 Gbps network", 10000, "net"],
    ["Read 4 KB randomly from SSD", 150000, "disk"],
    ["Read 1 MB sequentially from memory", 250000, "mem"],
    ["Round trip within same data center", 500000, "net"],
    ["Read 1 MB sequentially from SSD", 1000000, "disk"],
    ["Disk seek", 10000000, "disk"],
    ["Read 1 MB sequentially from disk", 20000000, "disk"],
    ["Packet US → Europe → US", 150000000, "net"]
  ];
  (() => {
    let sel = [];
    function draw() {
      const log = $("#lScale").value === "log", human = $("#lHuman").checked;
      const max = LAT[LAT.length - 1][1];
      $("#lRows").innerHTML = LAT.map((l, i) => {
        const w = log ? (Math.log10(l[1] / 0.25) / Math.log10(max / 0.25)) * 100 : Math.max(0.3, l[1] / max * 100);
        return `<div class="lat-row${sel.includes(i) ? " sel" : ""}" data-i="${i}"><span>${l[0]}</span><div><div class="lat-bar ${l[2]}" data-w="${w}"></div></div><span class="v">${human ? `<span class="human">${humanSec(l[1])}</span>` : dur(l[1])}</span></div>`;
      }).join("");
      requestAnimationFrame(() => $$("#lRows .lat-bar").forEach(b => b.style.width = b.dataset.w + "%"));
      $$("#lRows .lat-row").forEach(r => r.onclick = () => {
        const i = +r.dataset.i;
        sel = sel.includes(i) ? sel.filter(x => x !== i) : [...sel, i].slice(-2);
        draw(); compare();
      });
    }
    function compare() {
      if (sel.length < 2) { $("#lCmp").textContent = sel.length ? `Selected "${LAT[sel[0]][0]}". Pick one more.` : "Pick two operations to see how many times slower one is than the other."; return; }
      const [a, b] = sel.map(i => LAT[i]).sort((x, y) => x[1] - y[1]);
      const r = b[1] / a[1];
      $("#lCmp").innerHTML = `<b>${b[0]}</b> is about <b>${r >= 10 ? Math.round(r).toLocaleString() : r.toFixed(1)}×</b> slower than <b>${a[0]}</b>. If "${a[0].toLowerCase()}" took 1 second, "${b[0].toLowerCase()}" would take <b>${humanSec(r)}</b>.`;
    }
    $("#lScale").onchange = draw; $("#lHuman").onchange = draw;
    draw();
  })();

  /* ---------- Lesson 4: request budget ---------- */
  (() => {
    const STEPS = [
      ["Cache lookup (same DC)", 0.5, "var(--good)"],
      ["DB query, index in memory", 2, "var(--accent)"],
      ["DB query with 3 disk seeks", 30, "var(--warn)"],
      ["Read 1 MB file from SSD", 1, "var(--warn)"],
      ["Compress 100 KB response", 1, "var(--muted)"],
      ["Call service in another region", 150, "var(--bad)"],
      ["Send 100 KB to user (same continent)", 40, "#e0679a"]
    ];
    let parts = [];
    STEPS.forEach((s, i) => { const b = document.createElement("button"); b.className = "btn"; b.textContent = `＋ ${s[0]}`; b.onclick = () => { parts.push(i); draw(); }; $("#bBtns").appendChild(b); });
    function draw() {
      const tot = parts.reduce((a, i) => a + STEPS[i][1], 0);
      $("#bStack").innerHTML = parts.map(i => `<span style="width:${STEPS[i][1] / tot * 100}%;background:${STEPS[i][2]}" title="${STEPS[i][0]}: ${STEPS[i][1]} ms">${STEPS[i][1] / tot > .12 ? STEPS[i][0] : ""}</span>`).join("");
      $("#bTotal").textContent = +tot.toFixed(1) + " ms";
      const by = {}; parts.forEach(i => by[i] = (by[i] || 0) + STEPS[i][1]);
      const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
      $("#bTop").textContent = top ? STEPS[top[0]][0] : "–";
      let hint = "";
      if (parts.includes(5)) hint = "💡 The cross-region call dwarfs everything. Can you serve it from the local region or cache it?";
      else if (parts.includes(2)) hint = "💡 Disk seeks dominate. An index or a cache in front would cut this a lot.";
      else if (tot > 0) hint = "💡 Pretty lean. Most of the time is network to the user, which a CDN or edge can shorten.";
      $("#bHint").textContent = hint;
    }
    $("#bClear").onclick = () => { parts = []; draw(); };
    parts = [0, 1, 4, 6]; draw();
  })();

  /* ---------- Lesson 5: availability ---------- */
  (() => {
    const rows = [99, 99.9, 99.99, 99.999, 99.9999];
    $("#ninesTable").innerHTML = `<tr><th>Availability</th><th>Per day</th><th>Per week</th><th>Per month</th><th>Per year</th></tr>` +
      rows.map(r => {
        const f = 1 - r / 100;
        const fmt = s => s < 1 ? (s * 1000).toFixed(0) + " ms" : s < 60 ? s.toFixed(1) + " s" : s < 3600 ? (s / 60).toFixed(1) + " min" : (s / 3600).toFixed(1) + " h";
        return `<tr><td class="big">${r}%</td><td>${fmt(f * 86400)}</td><td>${fmt(f * 604800)}</td><td>${fmt(f * 2592000)}</td><td>${fmt(f * 31536000)}</td></tr>`;
      }).join("");

    let comps = [{ n: "Load balancer", a: 99.99, c: 1 }, { n: "Web server", a: 99.9, c: 1 }, { n: "Database", a: 99.9, c: 1 }];
    const extra = ["Cache", "Queue", "Auth service", "Payment API", "Search"];
    function draw() {
      $("#avChain").innerHTML = comps.map((c, i) => `${i ? "<span>→</span>" : "<span>👩‍💻 →</span>"}<div class="comp"><b>${c.n}</b><br><input type="number" step="0.01" min="90" max="99.9999" value="${c.a}" data-i="${i}" data-k="a">%<br><small>copies</small> <input type="number" min="1" max="5" value="${c.c}" data-i="${i}" data-k="c"><br><small class="readout">${(100 * (1 - Math.pow(1 - c.a / 100, c.c))).toFixed(5).replace(/0+$/, "")}%</small></div>`).join("");
      $$("#avChain input").forEach(inp => inp.onchange = () => { comps[+inp.dataset.i][inp.dataset.k] = Math.max(+inp.min, Math.min(+inp.max, +inp.value)); draw(); });
      const tot = comps.reduce((p, c) => p * (1 - Math.pow(1 - c.a / 100, c.c)), 1);
      $("#avTot").textContent = (tot * 100).toFixed(4) + "%";
      $("#avDown").textContent = downtime(tot);
      $("#avNines").textContent = (-Math.log10(1 - tot)).toFixed(1);
    }
    $("#avAdd").onclick = () => { if (comps.length < 7) { comps.push({ n: extra[(comps.length - 3) % extra.length], a: 99.95, c: 1 }); draw(); } };
    $("#avRem").onclick = () => { if (comps.length > 1) { comps.pop(); draw(); } };
    draw();
  })();

  /* ---------- Lesson 6: QPS ---------- */
  (() => {
    function upd() {
      const mau = Math.pow(10, +$("#qMau").value), p = +$("#qDau").value / 100, w = +$("#qW").value, r = +$("#qR").value, pk = +$("#qP").value, per = +$("#qS").value;
      $("#qMauV").textContent = num(mau); $("#qDauV").textContent = Math.round(p * 100) + "%"; $("#qWV").textContent = w;
      $("#qRV").textContent = r + " : 1"; $("#qPV").textContent = pk + "×"; $("#qSV").textContent = per.toLocaleString();
      const dau = mau * p, wq = dau * w / 1e5, rq = wq * r, peak = (wq + rq) * pk, servers = Math.ceil(peak / per);
      $("#qWork").innerHTML =
        `DAU         = ${num(mau)} × ${Math.round(p * 100)}% = <span class="r">${num(dau)}</span><br>` +
        `Write QPS   = ${num(dau)} × ${w} / 10⁵ s ≈ <span class="r">${num(wq)}</span><br>` +
        `Read QPS    = ${num(wq)} × ${r} ≈ <span class="r">${num(rq)}</span><br>` +
        `Peak QPS    = (${num(wq)} + ${num(rq)}) × ${pk} ≈ <span class="r">${num(peak)}</span><br>` +
        `Web servers ≈ ${num(peak)} / ${per.toLocaleString()} → <span class="r">${servers.toLocaleString()}</span> (+ spares for failover)<br>` +
        `<span class="readout">${wq > 5000 ? "⚠️ Write QPS this high usually means one primary DB won't cope. Think sharding or a write queue." : wq > 1000 ? "Writes are getting busy: consider a queue or plan for sharding." : "Writes fit comfortably on a single primary database."}</span>`;
    }
    $$("#s6 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Lesson 7: storage ---------- */
  (() => {
    function upd() {
      const n = +$("#sN").value * 1e6, t = +$("#sT").value * 1e3, m = +$("#sM").value / 100, ms = +$("#sMS").value * 1e6, y = +$("#sY").value, r = +$("#sR").value;
      $("#sNV").textContent = num(n); $("#sTV").textContent = t / 1e3 + " KB"; $("#sMV").textContent = Math.round(m * 100) + "%"; $("#sMSV").textContent = ms / 1e6 + " MB"; $("#sYV").textContent = y; $("#sRV").textContent = r + "×";
      const text = n * t, media = n * m * ms, day = text + media, total = day * 365 * y * r;
      const tp = text / day * 100;
      $("#sStack").innerHTML = `<span style="width:${Math.max(tp, 0)}%;background:var(--accent)">${tp > 12 ? "text " + tp.toFixed(1) + "%" : ""}</span><span style="width:${100 - tp}%;background:var(--warn)">media ${(100 - tp).toFixed(1)}%</span>`;
      $("#sWork").innerHTML =
        `Text/day    = ${num(n)} × ${bytes(t)} = <span class="r">${bytes(text)}</span><br>` +
        `Media/day   = ${num(n)} × ${Math.round(m * 100)}% × ${bytes(ms)} = <span class="r">${bytes(media)}</span><br>` +
        `Per year    = ${bytes(day)} × 365 ≈ <span class="r">${bytes(day * 365)}</span><br>` +
        `${y} years × ${r} replicas = <span class="r">${bytes(total)}</span><br>` +
        `Ingest bandwidth ≈ ${bytes(day)} / 10⁵ s ≈ <span class="r">${bytes(day / 1e5)}/s</span><br>` +
        `<span class="readout">That's roughly ${Math.ceil(total / 20e12).toLocaleString()} × 20 TB drives.</span>`;
    }
    $$("#s7 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Lesson 8: worked example ---------- */
  (() => {
    const STEPS = [
      ["Daily active users", 1e8, "users", "200 million × 50% = <b>100 million DAU</b>"],
      ["Upload QPS (average)", 500, "per second", "100 M × 0.5 uploads = 50 M uploads/day. 50 M / 10⁵ s ≈ <b>500 uploads/s</b>; peak (×2) ≈ 1,000/s."],
      ["View QPS (average)", 40000, "per second", "100 M × 40 views = 4 billion views/day. 4 × 10⁹ / 10⁵ ≈ <b>40,000 views/s</b>; peak ≈ 80,000/s. Reads outnumber writes 80:1, so caching and a CDN are essential."],
      ["New photo storage per day", 25e12, "bytes", "50 M × 500 KB = 25 × 10¹² bytes = <b>25 TB/day</b>. Metadata is only 50 M × 1 KB = 50 GB/day, a rounding error."],
      ["Total storage for 10 years with 3 replicas", 25e12 * 365 * 10 * 3, "bytes", "25 TB × 365 ≈ 9 PB/year. × 10 years ≈ 90 PB. × 3 replicas ≈ <b>~270 PB</b>. Clearly object storage plus a CDN, not a database."],
      ["Outbound bandwidth for views", 2e10, "bytes/s", "4 × 10⁹ views × 500 KB = 2 PB/day. 2 × 10¹⁵ / 10⁵ s = <b>~20 GB/s</b> on average. This is the CDN's job."]
    ];
    const box = $("#wex");
    box.innerHTML = STEPS.map((s, i) => `<div class="pane" style="margin:10px 0"><b>Step ${i + 1}: ${s[0]}</b>
      <div class="row" style="margin-top:6px"><input type="number" placeholder="your answer" data-i="${i}" style="font:inherit;padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--text);width:180px"><span class="readout">${s[2]}${s[2] === "bytes" || s[2] === "bytes/s" ? " (e.g. 25e12)" : ""}</span>
      <button class="btn" data-c="${i}">Check</button><button class="btn" data-r="${i}">Reveal</button><span data-f="${i}"></span></div>
      <div class="reveal-step work" id="wx${i}">${s[3]}</div></div>`).join("");
    $$("[data-c]", box).forEach(b => b.onclick = () => {
      const i = +b.dataset.c, v = +$(`input[data-i="${i}"]`, box).value, t = STEPS[i][1];
      const ratio = v / t;
      $(`[data-f="${i}"]`, box).innerHTML = !v ? "" : ratio > 0.5 && ratio < 2 ? '<span style="color:var(--good)">✓ Within 2×. Great!</span>' : ratio > 0.1 && ratio < 10 ? '<span style="color:var(--warn)">≈ Right order of magnitude</span>' : '<span style="color:var(--bad)">✗ Off by 10× or more. Check units.</span>';
      $("#wx" + i).classList.add("show");
    });
    $$("[data-r]", box).forEach(b => b.onclick = () => $("#wx" + b.dataset.r).classList.toggle("show"));
  })();

  /* ---------- Lesson 9: drill ---------- */
  (() => {
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const GEN = [
      () => { const u = pick([5, 20, 50, 100, 300]), a = pick([2, 5, 10, 20]); return [`${u} million daily users each make ${a} requests/day. Average QPS?`, u * 1e6 * a / 86400, "QPS"]; },
      () => { const u = pick([10, 100, 500]), s = pick([1, 5, 10]); return [`${u} million users each store ${s} KB of profile data. Total in GB?`, u * 1e6 * s * 1e3 / 1e9, "GB"]; },
      () => { const p = pick([1, 10, 50]), m = pick([200, 500, 2000]); return [`${p} million photos/day at ${m} KB each. TB per year?`, p * 1e6 * m * 1e3 * 365 / 1e12, "TB/year"]; },
      () => { const q = pick([2000, 10000, 50000]), s = pick([500, 1000, 5000]); return [`Peak load is ${q.toLocaleString()} QPS and one server handles ${s.toLocaleString()} QPS. Servers needed?`, q / s, "servers"]; },
      () => { const a = pick([99, 99.9, 99.99]); return [`How many minutes of downtime per year does ${a}% availability allow?`, (1 - a / 100) * 525600, "minutes"]; },
      () => { const v = pick([1, 5, 10]), s = pick([2, 5]); return [`${v} million video views/hour, each ${s} MB. Average egress in GB/s?`, v * 1e6 * s * 1e6 / 3600 / 1e9, "GB/s"]; }
    ];
    let cur, tries = 0, good = 0, streak = 0;
    function next() { cur = pick(GEN)(); $("#dQ").textContent = cur[0]; $("#dUnit").textContent = cur[2]; $("#dA").value = ""; $("#dFb").textContent = "Type a number and press Check."; }
    function check() {
      const v = +$("#dA").value; if (!v) return;
      tries++;
      const r = v / cur[1], ok = r >= 0.5 && r <= 2;
      if (ok) { good++; streak++; } else streak = 0;
      $("#dFb").innerHTML = `${ok ? "✅ Nice estimate!" : "❌ Not quite."} The answer is about <b>${num(cur[1])} ${cur[2]}</b>. You were ${r >= 1 ? r.toFixed(1) + "× high" : (1 / r).toFixed(1) + "× low"}.`;
      $("#dScore").textContent = `${good} / ${tries}`; $("#dStreak").textContent = streak + (streak >= 3 ? " 🔥" : "");
      setTimeout(next, 2600);
    }
    $("#dGo").onclick = check; $("#dSkip").onclick = next;
    $("#dA").addEventListener("keydown", e => { if (e.key === "Enter") check(); });
    next();
  })();

  /* ---------- Flashcards ---------- */
  (() => {
    let cards = [
      ["Back-of-the-envelope estimate", "A quick, rounded calculation using assumptions and known performance numbers to judge whether a design can work."],
      ["2¹⁰ / 2²⁰ / 2³⁰ / 2⁴⁰", "≈ thousand (KB) / million (MB) / billion (GB) / trillion (TB)."],
      ["Seconds in a day", "86,400. Round to 10⁵ for estimates."],
      ["Main memory reference", "~100 ns."],
      ["Disk seek", "~10 ms, about 100,000× slower than a memory read."],
      ["Round trip within a data center", "~0.5 ms."],
      ["Packet across the Atlantic and back", "~150 ms."],
      ["Memory vs disk lesson", "Memory is fast and disks are slow, so cache hot data and avoid random seeks."],
      ["Why compress before sending?", "Compression costs microseconds; network transfer costs milliseconds."],
      ["Availability", "The percentage of time a system is operational, often expressed in nines."],
      ["SLA", "Service level agreement: a provider's formal uptime promise to customers."],
      ["99.9% per year", "≈ 8.8 hours of downtime."],
      ["99.99% per year", "≈ 53 minutes of downtime."],
      ["Components in series", "Availabilities multiply, so the whole is less available than any part."],
      ["Redundant components", "Availability = 1 − (1 − a)ⁿ; redundancy adds nines."],
      ["QPS", "Queries per second = daily requests / ~10⁵."],
      ["Peak QPS", "Average QPS × a peak factor (typically 2–3)."],
      ["Storage formula", "items/day × size × days retained × replication factor."]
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

  /* ---------- Quiz ---------- */
  (() => {
    const Q = [
      ["Roughly how many bytes is 1 TB?", ["10⁶", "10⁹", "10¹²", "10¹⁵"], 2, "KB=10³, MB=10⁶, GB=10⁹, TB=10¹², PB=10¹⁵."],
      ["1 billion users × 1 KB each is about…", ["1 GB", "1 TB", "1 PB", "1 MB"], 1, "Billion × KB = TB."],
      ["Which is slowest?", ["Main memory reference", "Read 1 MB sequentially from memory", "Disk seek", "Round trip within the same data center"], 2, "A disk seek (~10 ms) is ~20× slower than a data-center round trip (~0.5 ms)."],
      ["Why compress data before sending it over the internet?", ["Compression is free", "Simple compression takes microseconds while network transfer takes milliseconds", "Networks can't send uncompressed data", "It reduces CPU usage"], 1, "The CPU cost is tiny compared to the time saved on the wire."],
      ["What does 99.99% availability allow per year?", ["~8.8 hours", "~53 minutes", "~5 minutes", "~3.6 days"], 1, "0.01% of 525,600 minutes ≈ 53 minutes."],
      ["A request passes through 3 components, each 99.9% available. The system is roughly…", ["99.9%", "99.97%", "99.7%", "97%"], 2, "Series: 0.999³ ≈ 0.997, i.e. 99.7%."],
      ["50 million DAU each post twice a day. Average write QPS is about…", ["100", "1,000", "10,000", "100,000"], 1, "10⁸ posts / 10⁵ s ≈ 1,000 QPS."],
      ["Why use 10⁵ instead of 86,400 seconds in a day?", ["It's more accurate", "It makes mental maths easy, and estimates don't need precision", "Interviewers require it", "Days have 100,000 seconds"], 1, "Rounding keeps you fast; the ~15% error doesn't change the design."],
      ["When estimating storage for a social app with photos, focus first on…", ["Usernames", "Media files", "Timestamps", "Indexes"], 1, "Media typically outweighs text by orders of magnitude."],
      ["Which habit matters MOST during estimation interviews?", ["Getting the exact number", "Writing down assumptions and labelling units", "Using a calculator", "Memorising the company's real traffic"], 1, "Interviewers evaluate the process: clear assumptions, units and sanity checks."]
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
