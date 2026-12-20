// Chapter 8 interactivity: URL shortener labs.
(() => {
  const CH = "ch8";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const log = (box, html, cls = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; box.prepend(d); while (box.children.length > 60) box.lastChild.remove(); };
  SD.initChapter(CH);

  const ALPHA = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const toB62 = n => { n = BigInt(n); if (n === 0n) return "0"; let s = ""; while (n > 0n) { s = ALPHA[Number(n % 62n)] + s; n /= 62n; } return s; };
  const fromB62 = s => [...s].reduce((a, c) => { const i = ALPHA.indexOf(c); if (i < 0) throw new Error("bad char"); return a * 62n + BigInt(i); }, 0n);
  // Demo hash: FNV-1a 64-ish via two 32-bit passes, shown in base 62.
  const h32 = (str, seed = 0x811c9dc5) => { let h = seed; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return h >>> 0; };
  const hashB62 = str => toB62((BigInt(h32(str)) << 32n) | BigInt(h32(str, 0x1234567)));
  const fmt = n => n >= 1e12 ? +(n / 1e12).toPrecision(3) + " trillion" : n >= 1e9 ? +(n / 1e9).toPrecision(3) + " billion" : n >= 1e6 ? +(n / 1e6).toPrecision(3) + " million" : Math.round(n).toLocaleString();
  const bytes = b => { const U = ["B", "KB", "MB", "GB", "TB", "PB"]; let i = 0; while (b >= 1000 && i < U.length - 1) { b /= 1000; i++; } return +b.toPrecision(3) + " " + U[i]; };
  const RAND_PATHS = ["blog/how-we-scaled", "products/tents/4p", "docs/api/v2/auth", "events/2026/winter", "recipes/lentil-soup", "careers/backend-engineer", "help/reset-password", "news/local/weather", "shop/sale?item=", "maps/route?from=a&to="];
  const randUrl = () => `https://${["shop", "news", "docs", "blog", "media"][Math.floor(Math.random() * 5)]}.example.com/${RAND_PATHS[Math.floor(Math.random() * RAND_PATHS.length)]}${Math.floor(Math.random() * 1e6)}`;

  /* ---------- Lesson 1: estimates ---------- */
  (() => {
    function upd() {
      const n = +$("#eN").value * 1e6, r = +$("#eR").value, y = +$("#eY").value, b = +$("#eB").value;
      $("#eNV").textContent = fmt(n); $("#eRV").textContent = r + " : 1"; $("#eYV").textContent = y; $("#eBV").textContent = b + " B";
      const wq = n / 86400, rq = wq * r, total = n * 365 * y, rowB = b + 7 + 8 + 40;
      let len = 1; while (Math.pow(62, len) < total) len++;
      $("#eWork").innerHTML =
        `Write QPS   = ${fmt(n)} / 86,400 ≈ <span class="r">${fmt(wq)}/s</span><br>` +
        `Read QPS    = ${fmt(wq)} × ${r} ≈ <span class="r">${fmt(rq)}/s</span> (peak ×2 ≈ ${fmt(rq * 2)}/s)<br>` +
        `Total links = ${fmt(n)} × 365 × ${y} ≈ <span class="r">${fmt(total)}</span><br>` +
        `Storage     ≈ ${fmt(total)} × ~${rowB} B per row ≈ <span class="r">${bytes(total * rowB)}</span> (before replication)<br>` +
        `Code length → 62^${len} = ${fmt(Math.pow(62, len))} ≥ ${fmt(total)}, so <span class="r">${len} characters</span>`;
    }
    $$("#s1 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Lesson 2: API mock ---------- */
  (() => {
    const db = new Map(), rev = new Map(); let next = 48271934n;
    $("#apiShort").onclick = () => {
      const url = $("#apiLong").value.trim();
      if (!/^https?:\/\/.+\..+/.test(url)) { $("#apiResp").innerHTML = `<span class="s4">HTTP/1.1 400 Bad Request</span>\n{ "error": "longUrl must be a valid http(s) URL" }`; return; }
      let code = rev.get(url), existed = !!code;
      if (!code) { code = toB62(next++); db.set(code, url); rev.set(url, code); }
      $("#apiCode").value = code;
      $("#apiResp").innerHTML = `<span class="s2">HTTP/1.1 ${existed ? "200 OK" : "201 Created"}</span>\nContent-Type: application/json\n\n{ "shortUrl": "https://sho.rt/${code}" }${existed ? "\n\n(Already shortened, so the existing code is returned.)" : ""}`;
    };
    $("#apiGet").onclick = () => {
      const code = $("#apiCode").value.trim();
      $("#apiResp").innerHTML = db.has(code) ? `<span class="s3">HTTP/1.1 302 Found</span>\nLocation: ${db.get(code)}\nCache-Control: private, max-age=90` : `<span class="s4">HTTP/1.1 404 Not Found</span>\n{ "error": "unknown short code" }`;
    };
  })();

  /* ---------- Lesson 3: 301 vs 302 ---------- */
  (() => {
    let mode = 301, cached = false, srv = 0, clicks = 0;
    const lg = $("#rdLog");
    const render = () => { $("#rd301").classList.toggle("on", mode === 301); $("#rd302").classList.toggle("on", mode === 302); $("#rdSrv").textContent = srv; $("#rdClicks").textContent = clicks; };
    const reset = () => { cached = false; srv = 0; clicks = 0; lg.innerHTML = ""; render(); };
    $("#rd301").onclick = () => { mode = 301; reset(); }; $("#rd302").onclick = () => { mode = 302; reset(); };
    $("#rdReset").onclick = () => { cached = false; log(lg, "🧹 Browser cache cleared."); };
    $("#rdClick").onclick = () => {
      clicks++;
      if (cached) log(lg, `🖱 click ${clicks}: browser remembers the 301 → goes straight to the long URL. <b>Our server never sees it</b> (no analytics).`);
      else { srv++; if (mode === 301) cached = true; log(lg, `🖱 click ${clicks}: request hits sho.rt → <b>${mode}</b> → long URL. ${mode === 301 ? "Browser caches this permanently." : "Logged for analytics ✓"}`, "hit"); }
      render();
    };
    render();
  })();

  /* ---------- Lesson 4: code length ---------- */
  (() => {
    function upd() {
      const need = +$("#lnN").value * 1e9; $("#lnNV").textContent = fmt(need);
      $("#lnTable").innerHTML = `<tr><th>n</th><th>62ⁿ codes</th><th>Enough?</th></tr>` + [4, 5, 6, 7, 8].map(n => { const c = Math.pow(62, n); return `<tr${c >= need && Math.pow(62, n - 1) < need ? ' style="background:var(--good-soft)"' : ""}><td>${n}</td><td>${fmt(c)}</td><td>${c >= need ? "✅" : "❌"}</td></tr>`; }).join("");
    }
    $("#lnN").oninput = upd; upd();
  })();

  /* ---------- Lesson 5: hash + collision ---------- */
  (() => {
    let store, bloom, col, avoided;
    const lg = $("#hcLog"), BITS = 512;
    const bpos = code => [h32(code) % BITS, h32(code, 99) % BITS, h32(code, 7777) % BITS];
    const reset = () => { store = new Map(); bloom = new Uint8Array(BITS); col = 0; avoided = 0; lg.innerHTML = ""; render(); };
    const render = () => { $("#hcLV").textContent = $("#hcL").value; $("#hcN").textContent = store.size; $("#hcCol").textContent = col; $("#hcDb").textContent = avoided; };
    function shorten(url, quiet) {
      const L = +$("#hcL").value; let attempt = url, tries = 0, code;
      if (store.size >= Math.pow(62, L) * 0.9) { if (!quiet) log(lg, "Code space nearly full! Increase code length.", "miss"); return; }
      for (;;) {
        code = hashB62(attempt).slice(0, L).padStart(L, "0");
        const maybe = bpos(code).every(p => bloom[p]);
        if (!maybe) { avoided++; break; }
        if (!store.has(code)) break; // bloom false positive
        if (store.get(code) === url) { if (!quiet) log(lg, `${url.slice(8, 40)}… already stored as <b>${code}</b>`); return render(); }
        tries++; col++; attempt = url + "#retry" + tries;
        if (!quiet) log(lg, `⚠️ collision: <b>${code}</b> already belongs to another URL → append a suffix and hash again`, "miss");
      }
      store.set(code, url); bpos(code).forEach(p => bloom[p] = 1);
      if (!quiet) log(lg, `✓ ${url.slice(8, 44)}… → <b>${code}</b>${tries ? ` after ${tries} retr${tries > 1 ? "ies" : "y"}` : ""}`, "hit");
      render();
    }
    $("#hcOne").onclick = () => shorten(randUrl());
    $("#hcMany").onclick = () => { const c0 = col; for (let i = 0; i < 50; i++) shorten(randUrl(), true); log(lg, `Shortened 50 URLs: ${col - c0} collision(s) resolved with ${$("#hcL").value}-char codes.`); };
    $("#hcL").oninput = reset; $("#hcReset").onclick = reset;
    reset();
  })();

  /* ---------- Lesson 6: base 62 ---------- */
  (() => {
    function convert() {
      let n; try { n = BigInt($("#b62In").value.trim()); } catch { $("#b62Steps").textContent = "Enter a whole number."; return; }
      if (n < 0n) return;
      const steps = []; let x = n; const digits = [];
      if (x === 0n) digits.push(0);
      while (x > 0n) { const r = Number(x % 62n); steps.push(`${x} ÷ 62 = ${x / 62n} remainder <span class="r">${r}</span> → '${ALPHA[r]}'`); digits.unshift(r); x /= 62n; }
      $("#b62Steps").innerHTML = steps.join("<br>") + `<br>Read the remainders bottom-up → <span class="r">${toB62(n)}</span>`;
      $("#b62Out").innerHTML = digits.map((d, i) => `<div class="digit" style="animation-delay:${i * 60}ms"><b>${ALPHA[d]}</b><small>${d} × 62^${digits.length - 1 - i}</small></div>`).join("");
    }
    $("#b62Go").onclick = convert;
    $("#b62Big").onclick = () => { $("#b62In").value = ((BigInt(Date.now() - 1704067200000) << 22n) | (3n << 17n) | (17n << 12n) | 5n).toString(); convert(); };
    $("#b62Dec").onclick = () => { try { $("#b62DecOut").textContent = "= " + fromB62($("#b62Back").value.trim()).toString(); } catch { $("#b62DecOut").textContent = "Only 0-9, a-z, A-Z allowed."; } };
    convert();
  })();

  /* ---------- Lesson 7: end to end ---------- */
  (() => {
    const rows = [], cache = new Map(), CAP = 4; let next = 9000000000n, hits = 0, total = 0, lat = 0;
    const lg = $("#ffLog");
    ["https://shop.example.com/sale/winter", "https://docs.example.org/start", "https://news.example.net/today", "https://media.example.com/video/42", "https://blog.example.com/scaling", "https://help.example.com/faq"].forEach(u => rows.push({ id: next, code: toB62(next++), url: u }));
    function render(hl, cls) {
      $("#ffDb").innerHTML = `<tr><th>id</th><th>shortCode</th><th>longUrl</th></tr>` + rows.slice(-8).map(r => `<tr class="${r.code === hl ? cls : ""}"><td>${r.id}</td><td>${r.code}</td><td>${r.url}</td></tr>`).join("");
      $("#ffHit").textContent = total ? Math.round(hits / total * 100) + "%" : "0%";
      $("#ffLat").textContent = total ? (lat / total).toFixed(1) + " ms" : "–";
    }
    $("#ffShort").onclick = () => {
      const url = $("#ffUrl").value.trim(); if (!url) return;
      const ex = rows.find(r => r.url === url);
      if (ex) { log(lg, `① URL already in DB → return existing code <b>${ex.code}</b>`); return render(ex.code, "hit"); }
      const id = next++, code = toB62(id); rows.push({ id, code, url });
      log(lg, `① not in DB ② ID generator → ${id} ③ base 62 → <b>${code}</b> ④ saved row`, "hit"); render(code, "new");
    };
    function visit(code, quiet) {
      total++;
      if (cache.has(code)) { hits++; lat += 2; const v = cache.get(code); cache.delete(code); cache.set(code, v); if (!quiet) log(lg, `GET /${code} → cache HIT (~2 ms) → 302 ${v}`, "hit"); }
      else { lat += 15; const r = rows.find(x => x.code === code); cache.set(code, r.url); if (cache.size > CAP) cache.delete(cache.keys().next().value); if (!quiet) log(lg, `GET /${code} → cache miss → DB (~15 ms) → cached → 302 ${r.url}`, "miss"); }
    }
    $("#ffClick").onclick = () => { const r = rows[Math.floor(Math.random() * rows.length)]; visit(r.code); render(r.code, "hit"); };
    $("#ffSpike").onclick = () => {
      for (let i = 0; i < 50; i++) { const k = Math.min(rows.length - 1, Math.floor(Math.pow(Math.random(), 2.2) * rows.length)); visit(rows[k].code, true); }
      log(lg, `📈 50 visits where a few links are much more popular: hit ratio now ${Math.round(hits / total * 100)}% with a cache of only ${CAP} entries.`);
      render();
    };
    render();
  })();

  SD.flashcards([
    ["URL shortener APIs", "POST /api/v1/shorten {longUrl} → shortUrl · GET /{code} → redirect."],
    ["301 redirect", "Permanent: browsers cache it, which lowers server load but loses click analytics."],
    ["302 redirect", "Temporary: every click reaches the service, so it's good for analytics."],
    ["Code alphabet", "62 characters: 0-9, a-z, A-Z."],
    ["Code length for ~hundreds of billions of links", "7 characters: 62^7 ≈ 3.5 trillion."],
    ["Hash + collision resolution", "Hash the URL, keep the first n chars; on collision append a suffix and rehash."],
    ["Bloom filter here", "Quickly says a code is definitely unused, avoiding most DB lookups."],
    ["Base 62 conversion", "Repeatedly divide by 62; remainders (read bottom-up) map to characters."],
    ["Base 62 vs hash", "Base 62 never collides but needs an ID generator and codes can be guessable."],
    ["Redirect path", "Cache lookup first (read-heavy), fall back to DB, then respond with 301/302."],
    ["Wrap-up extras", "Rate limiting, stateless web tier, DB replication/sharding, analytics, abuse checks."]
  ]);

  SD.quiz(CH, [
    ["You need click analytics. Which redirect?", ["301", "302", "404", "500"], 1, "302 makes every click come back to your service."],
    ["How many unique codes do 7 base-62 characters give?", ["~62 million", "~3.5 billion", "~3.5 trillion", "~62 trillion"], 2, "62^7 ≈ 3.52 × 10^12."],
    ["50 million new links/day. Average write QPS?", ["~60", "~580", "~5,800", "~58,000"], 1, "5 × 10^7 / 86,400 ≈ 580."],
    ["Truncating a hash to 7 chars can cause…", ["Longer URLs", "Collisions between different URLs", "Slower redirects", "Data loss"], 1, "Different inputs can share a prefix."],
    ["What makes collision checks cheap?", ["A message queue", "A Bloom filter in front of the DB", "301 redirects", "Sharding"], 1, "It answers 'definitely not present' without a DB read."],
    ["Base 62 of 62 is…", ["'10'", "'Z'", "'a'", "'00'"], 0, "62 = 1 × 62 + 0, so digits [1, 0]."],
    ["Main downside of base 62 on sequential IDs?", ["Collisions", "Codes can be guessed/enumerated", "Fixed length", "Needs Bloom filter"], 1, "Next code = current ID + 1, encoded."],
    ["Why cache code → URL mappings?", ["Writes dominate", "Reads vastly outnumber writes", "To save disk", "Browsers require it"], 1, "Redirects are the hot path."],
    ["A URL that's already been shortened is submitted again. Best behaviour?", ["Create a new code", "Return the existing code", "Reject it", "Delete the old one"], 1, "Avoids duplicate rows and wasted codes."],
    ["Which protects the shorten endpoint from abuse?", ["CDN", "Rate limiter", "301 redirect", "Base 62"], 1, "Throttle per IP/API key (Chapter 4)."]
  ]);
})();
