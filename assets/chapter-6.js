// Chapter 6 interactivity: distributed key-value store labs.
(() => {
  const CH = "ch6";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const log = (box, html, cls = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; box.prepend(d); while (box.children.length > 50) box.lastChild.remove(); };
  const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  SD.initChapter(CH);

  /* ---------- Lesson 1: API ---------- */
  (() => {
    const store = new Map(), lg = $("#kvLog");
    $("#kvPut").onclick = () => { const k = $("#kvK").value.trim(); if (!k) return; store.set(k, $("#kvV").value); log(lg, `put("${k}", "${$("#kvV").value}") → OK · ${store.size} key(s) stored`, "hit"); };
    $("#kvGet").onclick = () => { const k = $("#kvK").value.trim(); log(lg, store.has(k) ? `get("${k}") → "${store.get(k)}"` : `get("${k}") → null (not found)`, store.has(k) ? "hit" : "miss"); };
    $("#kvDel").onclick = () => { const k = $("#kvK").value.trim(); log(lg, `delete("${k}") → ${store.delete(k) ? "OK" : "not found"}`); };
  })();

  /* ---------- Lesson 2: CAP ---------- */
  (() => {
    let mode = "CP", part = false, nodes, ver = 0;
    const lg = $("#capLog");
    function reset() { nodes = { n1: { v: 0, val: "A" }, n2: { v: 0, val: "A" }, n3: { v: 0, val: "A" } }; ver = 0; }
    function render() {
      $("#capNodes").innerHTML = Object.entries(nodes).map(([k, n]) => `<div class="nd${part && k === "n3" ? " part down" : ""}"><b>🗄 ${k}</b><br><span class="mono">value=${n.val} (v${n.v})</span><br><small class="readout">${part && k === "n3" ? "✂️ cut off from n1/n2" : "connected"}</small></div>`).join("");
      $("#capCP").classList.toggle("on", mode === "CP"); $("#capAP").classList.toggle("on", mode === "AP");
    }
    const letter = () => String.fromCharCode(65 + (++ver % 26));
    $("#capCP").onclick = () => { mode = "CP"; reset(); render(); log(lg, "Mode: CP. Majority (2 of 3) must agree; minority side refuses."); };
    $("#capAP").onclick = () => { mode = "AP"; reset(); render(); log(lg, "Mode: AP. Every node answers; we reconcile after the partition heals."); };
    $("#capCut").onclick = () => { part = true; render(); log(lg, "✂️ Network partition: n3 can't reach n1 or n2.", "miss"); };
    $("#capW1").onclick = () => {
      const L = letter();
      ["n1", "n2"].forEach(k => nodes[k] = { v: ver, val: L });
      if (!part) nodes.n3 = { v: ver, val: L };
      log(lg, `✏️ write "${L}" via n1 → ${part ? "n1, n2 updated (majority) ✓; n3 unreachable" : "all replicas updated ✓"}`, "hit"); render();
    };
    $("#capW3").onclick = () => {
      if (!part) { const L = letter(); Object.keys(nodes).forEach(k => nodes[k] = { v: ver, val: L }); log(lg, `✏️ write "${L}" via n3 → all replicas updated ✓`, "hit"); return render(); }
      if (mode === "CP") return log(lg, "❌ CP: n3 is in the minority, so it rejects the write to avoid inconsistency (unavailable).", "miss");
      const L = letter(); nodes.n3 = { v: ver, val: L, solo: true };
      log(lg, `⚠️ AP: n3 accepts "${L}" locally. It now disagrees with n1/n2 (available but inconsistent).`); render();
    };
    $("#capR3").onclick = () => {
      if (part && mode === "CP") return log(lg, "❌ CP: n3 can't confirm it has the latest data, so it returns an error.", "miss");
      const latest = Math.max(...Object.values(nodes).map(n => n.v));
      const stale = nodes.n3.v < latest || (part && nodes.n1.val !== nodes.n3.val);
      log(lg, `👁 read from n3 → "${nodes.n3.val}"${stale ? " ⚠️ may be stale/conflicting" : " ✓"}`, stale ? "miss" : "hit");
    };
    $("#capHeal").onclick = () => {
      if (!part) return; part = false;
      if (mode === "AP" && nodes.n3.solo) { log(lg, `🔧 Healed. n3 has "${nodes.n3.val}" while n1/n2 have "${nodes.n1.val}": conflict! Resolve with versioning (lesson 6).`, "miss"); }
      else { nodes.n3 = { ...nodes.n1 }; log(lg, "🔧 Healed. n3 copies the missing writes from n1 and catches up.", "hit"); }
      render();
    };
    reset(); render();
  })();

  /* ---------- Lesson 3: replication ring ---------- */
  (() => {
    const keys = ["cart:7", "user:42", "photo:9", "session:x1", "order:55"];
    keys.forEach(k => $("#repKey").add(new Option(k, k)));
    function upd() {
      const N = +$("#repN").value, v = $("#repV").checked ? 2 : 1; $("#repNV").textContent = N;
      const servers = ["s0", "s1", "s2", "s3", "s4", "s5"].map(name => ({ name, vnodes: v }));
      const key = $("#repKey").value;
      draw();
      function draw() { Ring.draw($("#repSvg"), { servers, keys: keys.map(name => ({ name })), preference: N, highlightKey: key, labels: true }); }
      const pts = Ring.points(servers), pref = Ring.preferenceList(pts, Ring.hash(key), N);
      let i = pts.findIndex(p => p.pos >= Ring.hash(key)); if (i < 0) i = 0;
      const walked = []; for (let k = 0; k < pts.length && walked.length < pts.length; k++) { const p = pts[(i + k) % pts.length]; walked.push(p.label); if (pref[pref.length - 1] === p) break; }
      $("#repNote").innerHTML = `Walking clockwise from <b>${key}</b>: ${walked.join(" → ")}.<br>Replicas: <b>${pref.map(p => p.server).join(", ")}</b>${v > 1 ? ". Virtual nodes of a server already chosen are skipped, so the N copies always land on distinct machines." : "."}`;
    }
    ["repKey", "repN", "repV"].forEach(id => $("#" + id).addEventListener("input", upd)); $("#repV").onchange = upd;
    upd();
  })();

  /* ---------- Lesson 4: quorum ---------- */
  (() => {
    let reps = [], latest = 0, stale = 0;
    const lg = $("#qLog");
    const P = () => ({ N: +$("#qN").value, W: Math.min(+$("#qW").value, +$("#qN").value), R: Math.min(+$("#qR").value, +$("#qN").value) });
    const LAT = [12, 25, 40, 70, 120];
    function init() { const { N } = P(); reps = Array.from({ length: N }, (_, i) => ({ id: i, v: latest, lat: LAT[i] })); render(); }
    function render(hl = []) {
      const { N, W, R } = P();
      $("#qNV").textContent = N; $("#qWV").textContent = W; $("#qRV").textContent = R;
      $("#qNodes").innerHTML = reps.map(r => `<div class="nd${hl.includes(r.id) ? " hit" : ""}"><b>🗄 replica ${r.id}</b><br><span class="mono">v${r.v}${r.v < latest ? " (behind)" : ""}</span><br><small class="readout">~${r.lat} ms away</small></div>`).join("");
      const strong = W + R > N;
      $("#qCons").innerHTML = strong ? `<span style="color:var(--good)">Strong</span>` : `<span style="color:var(--warn)">Eventual</span>`;
      const sorted = [...LAT.slice(0, N)].sort((a, b) => a - b);
      $("#qLat").textContent = `W ${sorted[W - 1]} ms · R ${sorted[R - 1]} ms`;
      $("#qStale").textContent = stale;
    }
    function write(quiet) {
      const { W } = P(); latest++;
      const acks = shuffle(reps).slice(0, W).map(r => r.id);
      reps.forEach(r => { if (acks.includes(r.id)) r.v = latest; });
      if (!quiet) { log(lg, `✏️ write v${latest}: acknowledged by replicas ${acks.join(", ")} (W=${W}). Others catch up in the background.`); render(acks); setTimeout(() => { reps.forEach(r => r.v = Math.max(r.v, latest)); render(); }, 2500); }
    }
    function read(quiet) {
      const { R } = P();
      const asked = shuffle(reps).slice(0, R), best = Math.max(...asked.map(r => r.v));
      const isStale = best < latest; if (isStale) stale++;
      if (!quiet) { log(lg, `👁 read asked replicas ${asked.map(r => r.id).join(", ")} (R=${R}) → newest v${best} ${isStale ? "⚠️ STALE" : "✓"}`, isStale ? "miss" : "hit"); render(asked.map(r => r.id)); }
      return isStale;
    }
    $("#qWrite").onclick = () => write(); $("#qRead").onclick = () => read();
    $("#qMany").onclick = () => {
      let s = 0; for (let i = 0; i < 50; i++) { reps.forEach(r => r.v = latest); write(true); if (read(true)) s++; }
      reps.forEach(r => r.v = latest);
      log(lg, `🔁 50 write→read pairs (replicas not yet caught up): ${s} stale read(s). ${P().W + P().R > P().N ? "W + R > N guarantees overlap, so it's always 0." : "W + R ≤ N, so read and write sets can miss each other."}`, s ? "miss" : "hit");
      render();
    };
    $$("[data-q]").forEach(b => b.onclick = () => {
      const N = +$("#qN").value, q = b.dataset.q;
      const [w, r] = q === "maj" ? [Math.floor(N / 2) + 1, Math.floor(N / 2) + 1] : q.split(",").map(x => x === "N" ? N : +x);
      $("#qW").value = w; $("#qR").value = r; stale = 0; render();
    });
    ["qN", "qW", "qR"].forEach(id => $("#" + id).oninput = () => { stale = 0; if (id === "qN") init(); else render(); });
    init();
  })();

  /* ---------- Lesson 5: eventual ---------- */
  (() => {
    let state = { A: "🍎", B: "🍎", C: "🍎" }, n = 0;
    const FR = ["🍌", "🍇", "🍒", "🥝", "🍑", "🍍"];
    const render = (pending = []) => {
      $("#evNodes").innerHTML = Object.entries(state).map(([k, v]) => `<div class="nd${pending.includes(k) ? " part" : ""}"><b>Replica ${k}</b><br><span style="font-size:28px">${v}</span><br><small class="readout">${pending.includes(k) ? "⏳ update in flight" : "up to date"}</small></div>`).join("");
      $("#evDV").textContent = (+$("#evD").value / 1000).toFixed(1) + " s";
    };
    $("#evD").oninput = () => render();
    $("#evW").onclick = () => {
      const v = FR[n++ % FR.length], d = +$("#evD").value; state.A = v; const pend = ["B", "C"]; render(pend);
      $("#evNote").innerHTML = `Wrote ${v} to A. A read from B or C right now would still return the old value. That's the "weak" part.`;
      const tB = d * (0.5 + Math.random() * 0.5), tC = d * (0.8 + Math.random() * 0.7);
      setTimeout(() => { state.B = v; pend.splice(pend.indexOf("B"), 1); render(pend); }, tB);
      setTimeout(() => { state.C = v; pend.splice(pend.indexOf("C"), 1); render(pend); $("#evNote").innerHTML = `All replicas converged on ${v} after ~${(Math.max(tB, tC) / 1000).toFixed(1)} s. That's eventual consistency. ✅`; }, tC);
    };
    render();
  })();

  /* ---------- Lesson 6: vector clocks ---------- */
  (() => {
    let versions, sel;
    const fmt = c => "[" + Object.entries(c).sort().map(([s, n]) => `${s}:${n}`).join(", ") + "]";
    const leq = (a, b) => Object.keys(a).every(k => (a[k] || 0) <= (b[k] || 0));
    const leaves = () => versions.filter(v => !versions.some(w => w !== v && leq(v.clock, w.clock)));
    function reset() { versions = []; sel = null; render(); $("#vcNote").textContent = "Start by writing via Sx."; }
    function render() {
      const L = leaves(), conflict = L.length > 1;
      const byDepth = {};
      versions.forEach(v => { (byDepth[v.depth] = byDepth[v.depth] || []).push(v); });
      $("#vcTree").innerHTML = versions.length ? Object.keys(byDepth).sort((a, b) => a - b).map(d => `<div class="lvl">${byDepth[d].map(v => `<span class="vc${conflict && L.includes(v) ? " conf" : ""}" data-id="${v.id}" style="cursor:pointer;${sel === v ? "outline:2px solid var(--accent)" : ""}">D${v.id} ${fmt(v.clock)}</span>`).join("")}</div>`).join("") : '<span class="readout">No versions yet.</span>';
      $$("#vcTree .vc").forEach(e => e.onclick = () => { sel = versions.find(v => v.id === +e.dataset.id); render(); });
      $("#vcMerge").disabled = !conflict;
    }
    $$("[data-vs]").forEach(b => b.onclick = () => {
      const s = b.dataset.vs, base = sel || null;
      const clock = { ...(base ? base.clock : {}) }; clock[s] = (clock[s] || 0) + 1;
      const v = { id: versions.length + 1, clock, depth: base ? base.depth + 1 : 0 };
      versions.push(v); sel = v; render();
      const L = leaves();
      $("#vcNote").innerHTML = L.length > 1
        ? `⚠️ <b>Conflict.</b> ${L.map(x => "D" + x.id + " " + fmt(x.clock)).join(" and ")} are siblings: neither clock is ≤ the other everywhere. Both are kept; a client must reconcile them.`
        : `D${v.id} ${fmt(v.clock)} written via ${s}. ${base ? `Every counter of D${base.id} is ≤ this one, so it safely replaces D${base.id}.` : "First version."} Tip: select an older version and write via a different server to create a conflict.`;
    });
    $("#vcMerge").onclick = () => {
      const L = leaves(), clock = {};
      L.forEach(v => Object.entries(v.clock).forEach(([k, n]) => clock[k] = Math.max(clock[k] || 0, n)));
      clock.Sx = (clock.Sx || 0) + 1;
      const v = { id: versions.length + 1, clock, depth: Math.max(...L.map(x => x.depth)) + 1 };
      versions.push(v); sel = v; render();
      $("#vcNote").innerHTML = `✅ The client merged ${L.map(x => "D" + x.id).join(" + ")} and wrote back via Sx: D${v.id} ${fmt(clock)} (element-wise max, then Sx+1). It descends from both siblings, so the conflict is resolved.`;
    };
    $("#vcReset").onclick = reset;
    reset();
  })();

  /* ---------- Lesson 7: gossip ---------- */
  (() => {
    const IDS = [0, 1, 2, 3, 4];
    let nodes, tick = 0;
    const lg = $("#gLog");
    function reset() { nodes = IDS.map(id => ({ id, alive: true, table: Object.fromEntries(IDS.map(j => [j, { hb: 0, at: 0 }])), dead: new Set() })); }
    function step() {
      tick++;
      nodes.forEach(n => { if (!n.alive) return; n.table[n.id] = { hb: n.table[n.id].hb + 1, at: tick }; });
      nodes.forEach(n => {
        if (!n.alive) return;
        shuffle(nodes.filter(m => m.id !== n.id && m.alive)).slice(0, 2).forEach(peer => {
          IDS.forEach(j => { if (n.table[j].hb > peer.table[j].hb) peer.table[j] = { hb: n.table[j].hb, at: tick }; });
        });
      });
      const me = nodes[0];
      IDS.forEach(j => {
        if (j === 0) return;
        const age = tick - me.table[j].at;
        if (age >= 6 && !me.dead.has(j)) { me.dead.add(j); log(lg, `🚨 n0: n${j}'s heartbeat hasn't moved for ${age} rounds → marking OFFLINE and gossiping that.`, "miss"); }
        if (age < 6 && me.dead.has(j)) { me.dead.delete(j); log(lg, `✅ n0: n${j}'s heartbeat is increasing again → back ONLINE.`, "hit"); }
      });
      render();
    }
    function render() {
      const me = nodes[0];
      $("#gTable").innerHTML = `<tr><th>Member</th>${IDS.map(j => `<th>n${j}</th>`).join("")}</tr><tr><td>Heartbeat</td>${IDS.map(j => { const age = tick - me.table[j].at; return `<td class="${age >= 6 ? "dead" : age >= 3 ? "stale" : ""}">${me.table[j].hb}</td>`; }).join("")}</tr><tr><td>Rounds since increase</td>${IDS.map(j => { const age = tick - me.table[j].at; return `<td class="${age >= 6 ? "dead" : age >= 3 ? "stale" : ""}">${age}${age >= 6 ? " ☠" : ""}</td>`; }).join("")}</tr>`;
      $("#gTick").textContent = `gossip round ${tick} · each live node tells 2 random peers`;
    }
    $("#gKill").onclick = () => { nodes[3].alive = false; log(lg, "💥 n3 crashed (it stops incrementing its heartbeat).", "miss"); };
    $("#gRevive").onclick = () => { nodes[3].alive = true; log(lg, "🔧 n3 restarted."); };
    reset(); render(); setInterval(step, 800);
  })();

  /* ---------- Lesson 8a: hinted handoff ---------- */
  (() => {
    let st;
    function reset() { st = { s1: { up: true, d: [] }, s2: { up: true, d: [] }, s3: { up: true, d: [] }, s4: { up: true, d: [] } }; render(); $("#hhNote").textContent = "Home replicas for cart:7 are s1, s2, s3 (N=3, W=3). s4 is the next healthy server on the ring."; }
    function render(hl = []) { $("#hhNodes").innerHTML = Object.entries(st).map(([k, n]) => `<div class="nd${n.up ? "" : " down"}${hl.includes(k) ? " hit" : ""}"><b>${n.up ? "🗄" : "💀"} ${k}</b>${k === "s4" ? ' <small class="readout">(not a home replica)</small>' : ""}<br>${n.d.map(x => `<span class="mono">${x}</span>`).join("<br>") || '<small class="readout">empty</small>'}</div>`).join(""); }
    $("#hhKill").onclick = () => { st.s2.up = false; render(); $("#hhNote").textContent = "s2 is temporarily down. A strict quorum (W=3) would now reject writes."; };
    $("#hhWrite").onclick = () => {
      const targets = ["s1", "s2", "s3"].filter(k => st[k].up);
      targets.forEach(k => { if (!st[k].d.includes("cart:7")) st[k].d.push("cart:7"); });
      if (!st.s2.up) { st.s4.d = ["cart:7 💌 hint: for s2"]; render([...targets, "s4"]); $("#hhNote").innerHTML = "Sloppy quorum: the write used the first 3 <b>healthy</b> servers (s1, s3, s4). s4 stores the data with a <b>hint</b> that it belongs to s2. The write succeeded. ✅"; }
      else { render(targets); $("#hhNote").textContent = "All home replicas are up: a normal write to s1, s2, s3."; }
    };
    $("#hhBack").onclick = async () => {
      if (st.s2.up) return; st.s2.up = true; render(["s2"]);
      $("#hhNote").textContent = "s2 is back. s4 notices via gossip…";
      await sleep(900);
      if (st.s4.d.length) { st.s2.d.push("cart:7"); st.s4.d = []; render(["s2", "s4"]); $("#hhNote").innerHTML = "<b>Hinted handoff:</b> s4 sent cart:7 to s2 and deleted its temporary copy. Replicas are back to s1, s2, s3. ✅"; }
    };
    $("#hhReset").onclick = reset; reset();
  })();

  /* ---------- Lesson 8b: Merkle ---------- */
  (() => {
    let A, B;
    const h = s => (Ring.hash(s) % 0xffff).toString(16).padStart(4, "0");
    function reset() { A = Array.from({ length: 8 }, (_, i) => `k${i + 1}=v1`); B = [...A]; render(); $("#mkNote").textContent = "Change a key, then compare."; }
    function tree(d) {
      const leaves = [0, 1, 2, 3].map(i => h(d[2 * i] + d[2 * i + 1]));
      const mid = [h(leaves[0] + leaves[1]), h(leaves[2] + leaves[3])];
      return { root: h(mid[0] + mid[1]), mid, leaves };
    }
    function render(diff = null) {
      [["#mkA", A], ["#mkB", B]].forEach(([id, d]) => {
        const t = tree(d), cls = (lvl, i) => !diff ? "" : diff[lvl] && diff[lvl].includes(i) ? " diff" : diff[lvl] ? " same" : "";
        $(id).innerHTML = `<div class="lvl"><span class="mk${cls("root", 0)}">root<br>${t.root}</span></div>
          <div class="lvl">${t.mid.map((x, i) => `<span class="mk${cls("mid", i)}">${x}</span>`).join("")}</div>
          <div class="lvl">${t.leaves.map((x, i) => `<span class="mk${cls("leaf", i)}">${x}</span>`).join("")}</div>
          <div class="lvl">${d.map((x, i) => `<span class="mk${cls("key", i)}" style="min-width:0;font-size:10px">${x}</span>`).join("")}</div>`;
      });
    }
    $("#mkMut").onclick = () => { const i = Math.floor(Math.random() * 8); B[i] = `k${i + 1}=v${Math.floor(Math.random() * 8) + 2}`; render(); $("#mkNote").textContent = "Replica B changed one key. Can you spot which? Compare the trees."; };
    $("#mkCmp").onclick = async () => {
      const a = tree(A), b = tree(B), diff = {};
      let comps = 1;
      diff.root = a.root !== b.root ? [0] : []; render(diff);
      if (!diff.root.length) return $("#mkNote").innerHTML = "Roots match: replicas are identical. 1 comparison, done. ✅";
      $("#mkNote").textContent = "Roots differ → compare their children…"; await sleep(800);
      diff.mid = [0, 1].filter(i => a.mid[i] !== b.mid[i]); comps += 2; render(diff); await sleep(800);
      diff.leaf = []; diff.mid.forEach(m => [2 * m, 2 * m + 1].forEach(i => { comps++; if (a.leaves[i] !== b.leaves[i]) diff.leaf.push(i); })); render(diff); await sleep(800);
      diff.key = []; diff.leaf.forEach(l => [2 * l, 2 * l + 1].forEach(i => { if (A[i] !== B[i]) diff.key.push(i); })); render(diff);
      $("#mkNote").innerHTML = `Found it: <b>${diff.key.map(i => `k${i + 1}`).join(", ")}</b> after ${comps} hash comparisons, without scanning every key. Only bucket ${diff.leaf.map(x => x + 1).join(", ")} needs syncing. With millions of keys the savings are enormous.`;
    };
    $("#mkReset").onclick = reset; reset();
  })();

  /* ---------- Lesson 9: architecture ---------- */
  (() => {
    const svg = $("#archSvg"), cx = 470, cy = 150, R = 110;
    const pos = i => [cx + R * Math.cos(i / 8 * Math.PI * 2 - Math.PI / 2), cy + R * Math.sin(i / 8 * Math.PI * 2 - Math.PI / 2)];
    svgEl("circle", { cx, cy, r: R, fill: "none", stroke: cssVar("--border"), "stroke-width": 6 }, svg);
    const client = [80, 150], coord = 6, reps = [7, 0, 1];
    const g = svgEl("g", { class: "node" }, svg); svgEl("rect", { x: 30, y: 125, width: 100, height: 50, rx: 10 }, g); svgEl("text", { x: 80, y: 155, "text-anchor": "middle" }, g).textContent = "💻 Client";
    const path = (a, b) => `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`;
    [path(client, pos(coord)), ...reps.map(r => path(pos(coord), pos(r)))].forEach((d, i) => { svgEl("path", { d, class: "edge" }, svg); const c = svgEl("circle", { r: 4, class: "packet" }, svg); svgEl("animateMotion", { dur: "1.6s", begin: (i * 0.25) + "s", repeatCount: "indefinite", path: d }, c); });
    for (let i = 0; i < 8; i++) {
      const [x, y] = pos(i), role = i === coord ? "coordinator" : reps.includes(i) ? "replica" : "";
      const n = svgEl("g", { class: "node" + (i === coord ? " hot" : reps.includes(i) ? " new" : "") }, svg);
      svgEl("rect", { x: x - 30, y: y - 16, width: 60, height: 32, rx: 8 }, n);
      svgEl("text", { x, y: y + 4, "text-anchor": "middle", "font-size": 12 }, n).textContent = "n" + i;
      if (role) svgEl("text", { x: x + (x > cx ? 40 : -40), y: y + 4, "text-anchor": x > cx ? "start" : "end", "font-size": 11, fill: cssVar("--muted") }, svg).textContent = role;
    }
    svgEl("text", { x: 80, y: 205, "text-anchor": "middle", "font-size": 12, fill: cssVar("--muted") }, svg).textContent = "put(\"cart:7\", …)";
  })();

  /* ---------- Lesson 10: LSM ---------- */
  (() => {
    let logE = [], mem = new Map(), ssts = [], busy = false;
    const bloomBits = k => [Ring.hash(k) % 16, Ring.hash(k + "#") % 16];
    function render(hl = {}) {
      $("#lsLog").innerHTML = logE.slice(-8).map(e => `<div class="ent">${e}</div>`).join("") || '<small class="readout">empty</small>';
      $("#lsMem").innerHTML = [...mem].sort().map(([k, v]) => `<div class="ent${hl.mem === k ? " hl" : ""}">${k} = ${v}</div>`).join("") || '<small class="readout">empty</small>';
      $("#lsSst").innerHTML = ssts.map((s, i) => `<div class="sst${hl.sst === i ? " hl" : ""}${hl.skip && hl.skip.includes(i) ? " skip" : ""}"><small class="readout">SSTable ${ssts.length - i} · bloom ${s.bits.map(b => b ? "1" : "0").join("")}</small>${[...s.data].map(([k, v]) => `<div class="ent${hl.sst === i && hl.key === k ? " hl" : ""}">${k} = ${v}</div>`).join("")}</div>`).join("") || '<small class="readout">none yet</small>';
    }
    function put(k, v) {
      logE.push(`append ${k}=${v}`); mem.set(k, v);
      let note = `Wrote <b>${k}</b>: appended to the commit log, then inserted into the memtable.`;
      if (mem.size >= 4) {
        const data = new Map([...mem].sort()), bits = Array(16).fill(0);
        data.forEach((_, key) => bloomBits(key).forEach(b => bits[b] = 1));
        ssts.unshift({ data, bits }); mem = new Map();
        note += " Memtable was full, so it was <b>flushed</b> to a new sorted SSTable on disk (with a Bloom filter).";
      }
      render(); $("#lsNote").innerHTML = note;
    }
    $("#lsPut").onclick = () => { const k = $("#lsK").value.trim(), v = $("#lsV").value.trim() || "x"; if (k) put(k, v); };
    $("#lsRand").onclick = () => { for (let i = 0; i < 3; i++) put(["apple", "kiwi", "lime", "mango", "pear", "plum", "fig", "date", "grape", "peach"][Math.floor(Math.random() * 10)], Math.floor(Math.random() * 90 + 10)); };
    $("#lsGet").onclick = async () => {
      const k = $("#lsK").value.trim(); if (!k || busy) return; busy = true;
      if (mem.has(k)) { render({ mem: k }); $("#lsNote").innerHTML = `Found <b>${k}</b> in the memtable. Answered from memory without touching disk. ⚡`; busy = false; return; }
      $("#lsNote").innerHTML = `Not in memtable. Checking Bloom filters, newest SSTable first…`; render(); await sleep(700);
      const skip = [];
      for (let i = 0; i < ssts.length; i++) {
        const maybe = bloomBits(k).every(b => ssts[i].bits[b]);
        if (!maybe) { skip.push(i); render({ skip }); $("#lsNote").innerHTML = `SSTable ${ssts.length - i}: Bloom filter says <b>definitely not here</b>, skipped without reading disk.`; await sleep(700); continue; }
        render({ sst: i, skip, key: k });
        if (ssts[i].data.has(k)) { $("#lsNote").innerHTML = `SSTable ${ssts.length - i}: Bloom filter says <b>maybe</b>; read it and found <b>${k} = ${ssts[i].data.get(k)}</b>. ✅ (${skip.length} SSTable(s) skipped thanks to Bloom filters.)`; busy = false; return; }
        $("#lsNote").innerHTML = `SSTable ${ssts.length - i}: Bloom filter said maybe, but it was a <b>false positive</b>. Moving on.`; skip.push(i); await sleep(900);
      }
      $("#lsNote").innerHTML = `<b>${k}</b> isn't stored anywhere → null.`; busy = false; render({ skip });
    };
    ["apple=1", "kiwi=7", "lime=3", "mango=9", "pear=2"].forEach(x => { const [k, v] = x.split("="); put(k, v); });
    $("#lsNote").textContent = "Pre-loaded 5 writes (one flush already happened). Try get apple (on disk) and get pear (in memory).";
  })();

  SD.flashcards([
    ["Key-value store", "A non-relational database storing unique keys mapped to opaque values; API: get(key), put(key, value)."],
    ["CAP theorem", "A distributed system can provide at most two of consistency, availability and partition tolerance."],
    ["CP vs AP", "During a partition, CP refuses requests to stay consistent; AP keeps answering and reconciles later."],
    ["Replication factor N", "Each key is stored on N distinct servers found clockwise on the ring."],
    ["W and R", "Write quorum: acks needed for a write. Read quorum: responses needed for a read."],
    ["W + R > N", "Read and write sets overlap, giving strong consistency."],
    ["Fast reads setting", "R = 1, W = N."],
    ["Fast writes setting", "W = 1, R = N."],
    ["Coordinator", "Node that proxies a client request to the replicas."],
    ["Eventual consistency", "If updates stop, all replicas eventually converge."],
    ["Vector clock", "List of [server, counter] pairs attached to a version to detect ancestry or conflicts."],
    ["Sibling versions", "Versions whose vector clocks are concurrent (neither ≤ the other): a conflict."],
    ["Gossip protocol", "Nodes share heartbeat tables with random peers; stalled heartbeats mark nodes offline."],
    ["Sloppy quorum", "Use the first W/R healthy servers on the ring instead of strictly the home replicas."],
    ["Hinted handoff", "A stand-in node keeps data with a hint and returns it when the owner recovers."],
    ["Merkle tree", "Tree of hashes used to find differing data between replicas with minimal transfer."],
    ["Commit log", "Append-only file written first on every write, for durability."],
    ["Memtable", "In-memory sorted buffer of recent writes; flushed to an SSTable when full."],
    ["SSTable", "Sorted String Table: immutable sorted key-value file on disk."],
    ["Bloom filter", "Compact structure that says 'definitely not here' or 'maybe here'; lets reads skip SSTables."]
  ]);

  SD.quiz(CH, [
    ["Why is partition tolerance usually non-negotiable?", ["It's the cheapest", "Network failures are unavoidable in real systems", "Consistency requires it", "Clients demand it"], 1, "So the real choice during a partition is between C and A."],
    ["During a partition, a CP system will…", ["Accept writes on every node", "Reject some requests to avoid inconsistency", "Delete data", "Switch to AP automatically"], 1, "It trades availability for consistency."],
    ["N=3, W=2, R=2. Consistency?", ["Strong (W+R>N)", "Eventual", "None", "Depends on latency"], 0, "2 + 2 = 4 > 3, so read and write sets overlap."],
    ["Which setting optimizes for fast reads?", ["W=1, R=N", "R=1, W=N", "W=R=1", "W=R=N"], 1, "Reads wait for one replica; writes must reach all."],
    ["What does a vector clock let you detect?", ["Disk failures", "Whether two versions conflict or one descends from the other", "Network latency", "Hash collisions"], 1, "Compare counters element-wise."],
    ["D1 = [Sx:2, Sy:1] and D2 = [Sx:2, Sz:1]. They are…", ["D1 ancestor of D2", "D2 ancestor of D1", "Concurrent siblings (conflict)", "Identical"], 2, "Each has a counter the other lacks."],
    ["How does gossip detect a failed node?", ["A master node pings everyone", "Its heartbeat counter stops increasing in members' tables", "The node sends a goodbye message", "Clients report it"], 1, "Decentralized and robust."],
    ["What does hinted handoff solve?", ["Permanent disk loss", "Temporary node unavailability during writes", "Hot keys", "Slow reads"], 1, "A stand-in stores data and returns it when the node recovers."],
    ["Merkle trees are used to…", ["Encrypt values", "Efficiently find and sync differences between replicas", "Order writes", "Balance load"], 1, "Compare hashes top-down and only descend where they differ."],
    ["On the read path, Bloom filters help by…", ["Compressing data", "Skipping SSTables that definitely don't contain the key", "Speeding up writes", "Replicating data"], 1, "They answer 'definitely not' or 'maybe', avoiding unnecessary disk reads."]
  ]);
})();
