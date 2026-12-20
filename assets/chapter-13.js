// Chapter 13 interactivity: search autocomplete labs.
(() => {
  const CH = "ch13";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const fmt = n => Math.round(n).toLocaleString();
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sugg = (box, list, pre) => { box.innerHTML = list.length ? list.map(([q, f]) => `<div><span style="color:var(--text);font-family:inherit;font-size:14px"><b>${esc(pre)}</b>${esc(q.slice(pre.length))}</span><span>${fmt(f)}</span></div>`).join("") : `<div><span>no suggestions</span></div>`; };
  SD.initChapter(CH);

  const DATA = [["tree", 10], ["try", 29], ["true", 35], ["toy", 14], ["tea", 22], ["ten", 9], ["twitter", 48], ["twitch", 31], ["travel", 40], ["train times", 26], ["translate", 55], ["tram", 6],
    ["best pizza", 61], ["best laptop", 44], ["bitcoin price", 70], ["bus", 12], ["book", 18], ["birthday ideas", 25], ["weather", 90], ["wiki", 30], ["world cup", 66], ["window", 8], ["sun", 11], ["summer", 17], ["soup recipe", 24], ["stocks", 33], ["sleep", 15]];

  /* ---------- Lesson 1 ---------- */
  (() => {
    const upd = () => {
      const U = +$("#esU").value * 1e6, S = +$("#esS").value, C = +$("#esC").value, Nn = +$("#esN").value / 100;
      $("#esUV").textContent = U / 1e6 + " M"; $("#esSV").textContent = S; $("#esCV").textContent = C; $("#esNV").textContent = Math.round(Nn * 100) + "%";
      const qps = U * S * C / 86400, bytes = U * S * C * Nn;
      $("#esWork").innerHTML = `QPS  = ${U / 1e6} M × ${S} searches × ${C} chars ÷ 86,400 ≈ <span class="r">${fmt(qps)}/s</span><br>Peak ≈ 2 × QPS ≈ <span class="r">${fmt(qps * 2)}/s</span><br>New data per day ≈ ${U / 1e6} M × ${S} × ${C} bytes × ${Math.round(Nn * 100)}% ≈ <span class="r">${(bytes / 1e9).toFixed(2)} GB</span>`;
    };
    $$("#s1 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Lesson 2: SQL ---------- */
  (() => {
    const inp = $("#sqIn");
    const upd = () => {
      const p = inp.value.toLowerCase();
      const m = DATA.filter(([q]) => q.startsWith(p)).sort((a, b) => b[1] - a[1]);
      sugg($("#sqOut"), m.slice(0, 5), p);
      $("#sqScan").textContent = DATA.length; $("#sqMatch").textContent = m.length;
      const frac = p.length ? m.length / DATA.length : 1;
      $("#sqMs").textContent = fmt(Math.max(5, frac * 1e9 / 2e6)) + " ms";
    };
    inp.oninput = upd; upd();
  })();

  /* ---------- trie helpers ---------- */
  const build = list => {
    const root = { ch: "", kids: {}, freq: 0 };
    list.forEach(([q, f]) => { let n = root; for (const c of q) { n = n.kids[c] ||= { ch: c, kids: {}, freq: 0, parent: n }; } n.freq = f; n.word = q; });
    return root;
  };
  const collect = (n, out = []) => { if (n.word) out.push([n.word, n.freq]); Object.values(n.kids).forEach(k => collect(k, out)); return out; };
  const count = n => 1 + Object.values(n.kids).reduce((a, k) => a + count(k), 0);
  const find = (root, p) => { let n = root; for (const c of p) { n = n.kids[c]; if (!n) return null; } return n; };

  /* ---------- Lesson 3: trie builder ---------- */
  (() => {
    const words = [["tree", 10], ["try", 29], ["true", 35], ["toy", 14], ["tea", 22], ["ten", 9], ["wish", 25], ["win", 50]];
    const svg = $("#trSvg");
    const draw = () => {
      const root = build(words), pre = $("#trQ").value.toLowerCase();
      svg.innerHTML = "";
      let leaf = 0, maxD = 0; const pos = new Map();
      const lay = (n, d) => { maxD = Math.max(maxD, d); const ks = Object.values(n.kids).sort((a, b) => a.ch.localeCompare(b.ch)); if (!ks.length) { pos.set(n, [leaf++, d]); return; } ks.forEach(k => lay(k, d + 1)); const xs = ks.map(k => pos.get(k)[0]); pos.set(n, [(Math.min(...xs) + Math.max(...xs)) / 2, d]); };
      lay(root, 0);
      const W = Math.max(760, leaf * 56), H = (maxD + 1) * 42 + 20;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.minWidth = Math.min(W, 900) * 0.8 + "px";
      const X = n => 30 + pos.get(n)[0] * ((W - 60) / Math.max(1, leaf - 1)), Y = n => 20 + pos.get(n)[1] * 42;
      const onPath = new Set(); let p = root; onPath.add(root); for (const c of pre) { p = p && p.kids[c]; if (p) onPath.add(p); }
      const target = pre && p ? p : null;
      const under = new Set(); if (target) { const walk = n => { under.add(n); Object.values(n.kids).forEach(walk); }; walk(target); }
      const edges = svgEl("g", {}, svg), nodes = svgEl("g", {}, svg);
      const rec = n => Object.values(n.kids).forEach(k => {
        svgEl("line", { x1: X(n), y1: Y(n), x2: X(k), y2: Y(k), class: "tl" + (onPath.has(k) || under.has(k) ? " path" : "") }, edges);
        rec(k);
      });
      rec(root);
      pos.forEach((_, n) => {
        const g = svgEl("g", { class: "tn" + (onPath.has(n) || under.has(n) ? " path" : "") + (n.word ? " word" : "") }, nodes);
        svgEl("circle", { cx: X(n), cy: Y(n), r: 13 }, g);
        svgEl("text", { x: X(n), y: Y(n) }, g).textContent = n === root ? "∅" : n.ch;
        if (n.word) svgEl("text", { x: X(n), y: Y(n) + 22, style: "font-size:10px;fill:var(--muted)" }, g).textContent = n.freq;
      });
      const res = target ? collect(target).sort((a, b) => b[1] - a[1]) : [];
      sugg($("#trOut"), res.slice(0, 5), pre);
      $("#trInfo").textContent = target ? `walked ${pre.length} nodes, then visited ${count(target)} nodes below` : pre ? "prefix not in trie" : "type a prefix";
    };
    $("#trAddBtn").onclick = () => { const w = $("#trAdd").value.toLowerCase().replace(/[^a-z]/g, "").slice(0, 10); if (!w) return; const e = words.find(x => x[0] === w); e ? e[1] += 10 : words.push([w, 10]); if (words.length > 14) words.shift(); draw(); };
    $("#trQ").oninput = draw; draw();
  })();

  /* ---------- Lesson 4: top-k cache ---------- */
  (() => {
    const root = build(DATA);
    const upd = () => {
      const cache = $("#tkCache").checked, p = $("#tkIn").value.toLowerCase();
      const n = find(root, p);
      if (!n) { $("#tkSteps").textContent = p.length; $("#tkSort").textContent = 0; $("#tkNote").textContent = "That prefix isn't in the trie."; return; }
      const below = count(n), words = collect(n).length;
      if (cache) {
        $("#tkSteps").textContent = p.length + 1; $("#tkSort").textContent = 0; $("#tkMem").textContent = "5 entries";
        $("#tkNote").innerHTML = `Walk ${p.length} node${p.length === 1 ? "" : "s"}, then read the stored list: <b>${collect(n).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]).join(", ")}</b>. No subtree search and no sorting, whatever the prefix.`;
      } else {
        $("#tkSteps").textContent = p.length + below; $("#tkSort").textContent = words; $("#tkMem").textContent = "0";
        $("#tkNote").innerHTML = `Walk ${p.length} nodes, then visit all <b>${below}</b> nodes beneath and sort ${words} completions. With a real trie of billions of queries, a 1-letter prefix touches a huge share of it.`;
      }
    };
    $("#tkCache").onchange = upd; $("#tkIn").oninput = upd; upd();
  })();

  /* ---------- Lesson 5: weekly aggregation ---------- */
  (() => {
    const s = $("#wkS"); const upd = () => $("#wkSV").textContent = s.value; s.oninput = upd; upd();
    $("#wkRun").onclick = () => {
      const k = +s.value, pool = [["weather", 9], ["world cup", 7], ["wiki", 4], ["window", 1], ["winter coat", 3], ["wifi slow", 2]];
      const counts = {}; let logged = 0, kept = 0;
      for (let i = 0; i < 26000; i++) {
        let r = Math.random() * 26, q = pool[0][0];
        for (const [w, f] of pool) { if ((r -= f) < 0) { q = w; break; } }
        logged++;
        if (i % k === 0) { kept++; counts[q] = (counts[q] || 0) + k; }
      }
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      $("#wkWork").innerHTML = `Analytics log rows this week: <span class="r">${fmt(logged)}</span><br>Rows kept after sampling: <span class="r">${fmt(kept)}</span> (counts scaled back up ×${k})<br>Aggregated into ${top.length} weekly counts → workers rebuild the trie → saved to trie DB → loaded into the trie cache`;
      sugg($("#wkOut"), top.slice(0, 5), "w");
    };
  })();

  /* ---------- Lesson 6: sharding ---------- */
  (() => {
    const W = { a: 6, b: 5, c: 7, d: 4, e: 3, f: 3, g: 3, h: 4, i: 3, j: 1, k: 1, l: 3, m: 5, n: 2, o: 2, p: 6, q: .3, r: 4, s: 11, t: 6, u: 1, v: 1, w: 4, x: .1, y: .5, z: .3 };
    const L = Object.keys(W), total = Object.values(W).reduce((a, b) => a + b, 0);
    let smart = false;
    const upd = () => {
      const n = +$("#shN").value; $("#shNV").textContent = n;
      let shards = [];
      if (!smart) { const per = Math.ceil(26 / n); for (let i = 0; i < n; i++) shards.push(L.slice(i * per, (i + 1) * per)); }
      else { const target = total / n; let cur = []; let sum = 0; L.forEach((c, i) => { cur.push(c); sum += W[c]; const left = L.length - i - 1, need = n - shards.length - 1; if ((sum >= target * 0.92 && need > 0 && left >= need) || left === need && need > 0) { shards.push(cur); cur = []; sum = 0; } }); if (cur.length) shards.push(cur); }
      shards = shards.filter(s => s.length);
      const loads = shards.map(s => s.reduce((a, c) => a + W[c], 0) / total * 100);
      const max = Math.max(...loads);
      $("#shBars").innerHTML = shards.map((s, i) => `<div class="hostrow"><span>${s[0]}–${s[s.length - 1]}</span><div class="b"><i style="width:${loads[i] / max * 100}%;${loads[i] > 100 / n * 1.4 ? "background:var(--bad)" : ""}"></i></div><span>${loads[i].toFixed(1)}%</span></div>`).join("");
      const ratio = max / (100 / n);
      $("#shNote").innerHTML = `Busiest shard carries <b>${ratio.toFixed(2)}×</b> its fair share. ${smart ? "The shard map manager split ranges by past traffic, so load is close to even." : "Equal letter ranges ignore how many queries start with each letter."}`;
    };
    $("#shNaive").onclick = () => { smart = false; $("#shNaive").classList.add("on"); $("#shSmart").classList.remove("on"); upd(); };
    $("#shSmart").onclick = () => { smart = true; $("#shSmart").classList.add("on"); $("#shNaive").classList.remove("on"); upd(); };
    $("#shN").oninput = upd; upd();
  })();

  SD.flashcards([
    ["Autocomplete requirements", "Prefix match, top 5 by frequency, ~100 ms, lowercase English."],
    ["Requests per keystroke", "Each character typed sends a request (often debounced)."],
    ["Trie", "Tree where each node is one character; prefix search walks down it."],
    ["Naive top-k cost in a trie", "O(p) + O(c) + O(c log c): reach prefix, visit subtree, sort."],
    ["Limit prefix length", "Cap at ~50 chars so finding the prefix node is O(1)."],
    ["Cache top-k per node", "Store the best 5 completions at each node: O(1) answers for more memory."],
    ["Analytics logs", "Raw append-only record of searches with timestamps."],
    ["Aggregators", "Roll logs into counts per query per time window (e.g. weekly)."],
    ["Trie DB options", "Document store with serialized snapshots, or KV store prefix → node data."],
    ["Browser caching", "Autocomplete results cached client-side (e.g. Cache-Control max-age)."],
    ["Data sampling", "Log only 1 in N requests to save processing."],
    ["Filter layer", "Removes unwanted suggestions instantly, before results are returned."],
    ["Shard map manager", "Maps prefixes to shards using historical traffic for even load."]
  ]);

  SD.quiz(CH, [
    ["What does autocomplete match on here?", ["Anywhere in the query", "The start of the query (prefix)", "Synonyms", "Spelling fixes"], 1, "Prefix matching only."],
    ["Why is a LIKE 'pre%' SQL query a poor fit at scale?", ["SQL can't do it", "It scans and sorts huge ranges on every keystroke", "It needs JSON", "It's too accurate"], 1, "The DB becomes a bottleneck."],
    ["What does each trie node represent?", ["A whole query", "A single character", "A user", "A shard"], 1, "Paths spell queries."],
    ["Biggest speed-up for top-k lookups?", ["Bigger servers", "Caching the top-k at every node", "Sorting at read time", "Deleting old queries"], 1, "Answers become O(1)."],
    ["What's the trade-off of caching top-k at nodes?", ["Slower reads", "More memory", "Less accuracy", "No sharding"], 1, "Space for time."],
    ["How often is the trie typically rebuilt?", ["Every keystroke", "On a schedule, e.g. weekly", "Never", "Every hour on the client"], 1, "Most suggestions change slowly."],
    ["Where are raw searches recorded first?", ["Trie cache", "Analytics logs", "CDN", "Filter layer"], 1, "Aggregators read from logs."],
    ["Why might the service sample logs?", ["Legal reasons", "To save processing and storage", "To improve accuracy", "To shard"], 1, "1 in N is often enough."],
    ["Why is sharding by first letter uneven?", ["Letters are random", "Far more queries start with some letters than others", "Tries can't be split", "Hashing fails"], 1, "Use traffic-based splits."],
    ["How are hateful suggestions removed quickly?", ["Wait for next rebuild only", "A filter layer in front of the trie cache", "Client-side only", "CDN"], 1, "Plus deleting from the trie DB."]
  ]);
})();
