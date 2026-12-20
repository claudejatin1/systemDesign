// Chapter 5 interactivity: consistent hashing labs.
(() => {
  const CH = "ch5";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  SD.initChapter(CH);
  const { hash, points, lookup, ownership, draw, COLORS } = Ring;
  const KEYS = ["alice", "bob", "carol", "dave", "erin", "frank", "grace", "heidi", "ivan", "judy", "mallory", "niaj", "olivia", "peggy", "rupert", "sybil", "trent", "victor", "walter", "zoe"];
  const DEG = { s0: 10, s1: 100, s2: 190, s3: 280, s4: 140, s5: 340, s6: 60, s7: 225 };
  const srv = name => ({ name, deg: DEG[name] });
  const bars = (box, own, servers) => {
    const fair = 1 / servers.length;
    box.innerHTML = servers.map((s, i) => { const v = own[s.name] || 0; return `<div class="r"><span style="color:${COLORS[i % COLORS.length]};font-weight:700">${s.name}</span><div class="b"><i style="width:${Math.min(100, v / (fair * 2.5) * 100)}%;background:${COLORS[i % COLORS.length]}"></i></div><span class="mono">${(v * 100).toFixed(1)}%</span></div>`; }).join("") + `<p class="readout">Fair share: ${(fair * 100).toFixed(1)}% each</p>`;
  };

  /* ---------- Lesson 1: modulo ---------- */
  (() => {
    const keys = Array.from({ length: 60 }, (_, i) => "k" + (i + 1));
    let base = 4;
    function upd() {
      const n = +$("#mN").value; $("#mNV").textContent = n;
      const moved = keys.filter(k => hash(k) % n !== hash(k) % base).length;
      $("#mMoved").textContent = Math.round(moved / keys.length * 100) + "%";
      $("#mIdeal").textContent = n === base ? "0%" : Math.round(Math.abs(n - base) / Math.max(n, base) * 100) + "%";
      const buckets = Array.from({ length: n }, () => []);
      keys.forEach(k => buckets[hash(k) % n].push(k));
      $("#mGrid").innerHTML = buckets.map((b, i) => `<div class="shard"><h5><span style="color:${COLORS[i % 8]}">server ${i}</span><span class="readout">${b.length}</span></h5><div class="chips">${b.map(k => `<span class="chip${hash(k) % base !== i ? " moved" : ""}">${k}</span>`).join("")}</div></div>`).join("");
    }
    $("#mN").oninput = upd; $("#mReset").onclick = () => { base = +$("#mN").value; upd(); };
    upd();
  })();

  /* ---------- Lesson 2: lookup ---------- */
  (() => {
    const servers = ["s0", "s1", "s2", "s3"].map(srv);
    let keys = KEYS.slice(0, 4).map(name => ({ name })), hi = null;
    const render = () => draw($("#r2Svg"), { servers, keys, arrows: $("#r2Arrows").checked, highlightKey: hi });
    function add(name) {
      if (!name || keys.some(k => k.name === name)) return;
      keys.push({ name }); hi = name; render();
      const pos = hash(name), owner = lookup(points(servers), pos);
      $("#r2Note").innerHTML = `<b>${name}</b> hashes to <span class="mono">${pos.toLocaleString()}</span> (${(pos / Ring.MAX * 360).toFixed(1)}° around the ring). Walking clockwise, the first server is <b style="color:${COLORS[servers.findIndex(s => s.name === owner.server)]}">${owner.server}</b>, so ${owner.server} stores it.`;
    }
    $("#r2Add").onclick = () => { add($("#r2Key").value.trim()); $("#r2Key").value = ""; };
    $("#r2Key").addEventListener("keydown", e => { if (e.key === "Enter") $("#r2Add").click(); });
    $("#r2Rand").onclick = () => { for (let i = 0; i < 5; i++) add("key" + Math.floor(Math.random() * 9999)); };
    $("#r2Arrows").onchange = render;
    render();
  })();

  /* ---------- Lesson 3: add/remove ---------- */
  (() => {
    let servers, next, keys;
    function reset() { servers = ["s0", "s1", "s2", "s3"].map(srv); next = 4; keys = KEYS.map(name => ({ name })); $("#r3Moved").textContent = "0"; $("#r3Mod").textContent = "–"; $("#r3Note").textContent = "Add or remove a server."; render(); }
    const render = () => draw($("#r3Svg"), { servers, keys, arrows: true });
    function change(newServers, what) {
      const before = points(servers), after = points(newServers);
      let moved = 0;
      keys.forEach(k => { const a = lookup(before, hash(k.name)).server, b = lookup(after, hash(k.name)).server; k.moved = a !== b; if (k.moved) moved++; });
      const modMoved = keys.filter(k => hash(k.name) % servers.length !== hash(k.name) % newServers.length).length;
      servers = newServers; render();
      $("#r3Moved").textContent = `${moved}/${keys.length}`; $("#r3Mod").textContent = `${modMoved}/${keys.length}`;
      $("#r3Note").innerHTML = `${what}. Only <b>${moved}</b> of ${keys.length} keys moved (orange). With <code>hash % N</code>, <b>${modMoved}</b> would have moved.`;
    }
    $("#r3Add").onclick = () => { if (servers.length >= 8) return; const n = "s" + next++; change([...servers, srv(n)], `Added <b>${n}</b>`); };
    $("#r3Rem").onclick = () => { if (servers.length <= 2) return; const i = Math.floor(Math.random() * servers.length); const n = servers[i].name; change(servers.filter((_, j) => j !== i), `Removed <b>${n}</b>`); };
    $("#r3Reset").onclick = reset;
    reset();
  })();

  /* ---------- Lesson 4: uneven ---------- */
  (() => {
    let salt = 0;
    function upd() {
      const n = +$("#u4N").value; $("#u4NV").textContent = n;
      const servers = Array.from({ length: n }, (_, i) => ({ name: salt ? `s${i}-${salt}` : `s${i}` }));
      draw($("#u4Svg"), { servers, keys: [], labels: true });
      bars($("#u4Bars"), ownership(points(servers)), servers);
    }
    $("#u4N").oninput = upd; $("#u4Shuffle").onclick = () => { salt = Math.floor(Math.random() * 1000); upd(); };
    upd();
  })();

  /* ---------- Lesson 5: vnodes ---------- */
  (() => {
    function upd() {
      const v = +$("#v5N").value, big = $("#v5Big").checked; $("#v5NV").textContent = v;
      const servers = ["s0", "s1", "s2", "s3"].map((name, i) => ({ name, vnodes: big && i === 0 ? v * 2 : v }));
      draw($("#v5Svg"), { servers, keys: [], labels: v <= 3, showArcs: true });
      const own = ownership(points(servers));
      bars($("#v5Bars"), own, servers);
      const total = servers.reduce((a, s) => a + s.vnodes, 0);
      const dev = servers.map(s => (own[s.name] || 0) - s.vnodes / total);
      const std = Math.sqrt(dev.reduce((a, d) => a + d * d, 0) / dev.length);
      $("#v5Std").textContent = (std * 100).toFixed(1) + "%";
      const ratio = Math.max(...servers.map(s => (own[s.name] || 0) / (s.vnodes / total)));
      $("#v5Max").textContent = ratio.toFixed(2) + "×";
    }
    $("#v5N").oninput = upd; $("#v5Big").onchange = upd;
    upd();
  })();

  /* ---------- Lesson 6: affected keys ---------- */
  (() => {
    let mode = "add", step = 0;
    const base = ["s0", "s1", "s2", "s3"].map(srv);
    const keys = KEYS.slice(0, 14).map(name => ({ name }));
    function scenario() {
      const pts = points(base);
      if (mode === "add") {
        const nw = srv("s4"), after = points([...base, nw]);
        const p = after.find(x => x.server === "s4"), i = after.indexOf(p), prev = after[(i - 1 + after.length) % after.length];
        const nextOld = lookup(pts, p.pos);
        return { before: base, after: [...base, nw], target: "s4", prev: prev.server, next: nextOld.server };
      }
      const victim = "s1", p = pts.find(x => x.server === victim), i = pts.indexOf(p);
      return { before: base, after: base.filter(s => s.name !== victim), target: victim, prev: pts[(i - 1 + pts.length) % pts.length].server, next: pts[(i + 1) % pts.length].server };
    }
    function render() {
      const sc = scenario();
      const affected = keys.filter(k => lookup(points(sc.before), hash(k.name)).server !== lookup(points(sc.after), hash(k.name)).server).map(k => k.name);
      const STEPS = mode === "add" ? [
        [sc.before, [], `Starting ring with s0–s3. We're about to add <b>s4</b>.`],
        [sc.after, [], `<b>s4</b> lands on the ring. Before moving anything, figure out which keys it now owns.`],
        [sc.after, affected, `Walk <b>counter-clockwise</b> from s4 until the previous server (<b>${sc.prev}</b>). Keys in that arc (orange: ${affected.join(", ") || "none"}) used to belong to <b>${sc.next}</b>.`],
        [sc.after, [], `Copy just those ${affected.length} key(s) from ${sc.next} to s4. Every other key stays exactly where it was. ✅`]
      ] : [
        [sc.before, [], `Starting ring with s0–s3. Server <b>s1</b> is about to be removed.`],
        [sc.before, affected, `Walk counter-clockwise from s1 to the previous server (<b>${sc.prev}</b>). The keys in that arc are s1's: ${affected.join(", ") || "none"}.`],
        [sc.after, affected, `s1 is gone. Those keys now belong to the next server clockwise: <b>${sc.next}</b>.`],
        [sc.after, [], `Only s1's keys moved, all to ${sc.next}. (With vnodes they'd be spread over many servers instead.) ✅`]
      ];
      const [servers, mv, note] = STEPS[step % STEPS.length];
      draw($("#f6Svg"), { servers, keys: keys.map(k => ({ name: k.name, moved: mv.includes(k.name) })), arrows: true });
      $("#f6Note").innerHTML = `<b>Step ${step % STEPS.length + 1}/${STEPS.length}.</b> ${note}`;
    }
    $("#f6Step").onclick = () => { step++; render(); };
    $("#f6Mode").onclick = () => { mode = mode === "add" ? "remove" : "add"; step = 0; $("#f6Mode").textContent = `Scenario: ${mode} server`; render(); };
    render();
  })();

  SD.flashcards([
    ["Rehashing problem", "With hash % N, changing N remaps most keys, causing cache misses or mass data movement."],
    ["Hash ring", "The hash output range bent into a circle; servers and keys are placed on it."],
    ["Key lookup on a ring", "Walk clockwise from the key's position; the first server found owns it."],
    ["Keys moved when a server is added", "Only those between the new server and its counter-clockwise neighbour: ~k/n on average."],
    ["Server removed", "Its keys move to the next server clockwise; nothing else changes."],
    ["Basic ring problems", "Uneven partition sizes and uneven key distribution."],
    ["Virtual nodes", "Each server appears at many points on the ring, so load evens out."],
    ["More vnodes means…", "Better balance (lower std. deviation) but more metadata to store."],
    ["Weighted servers", "Give a bigger machine more virtual nodes."],
    ["Who uses consistent hashing?", "Dynamo, Cassandra, Discord, Akamai, Maglev (variant)."]
  ]);

  SD.quiz(CH, [
    ["Why is hash(key) % N a problem when N changes?", ["It's slow", "Most keys map to a different server", "It can't handle strings", "It needs a database"], 1, "The remainder changes for most keys, so most data or cache entries must move."],
    ["How do you find a key's server on a hash ring?", ["Closest server either way", "First server clockwise", "Random server", "Server with the lowest hash"], 1, "By convention you walk clockwise to the first server."],
    ["Adding one server to a ring of n servers with k keys moves about…", ["k keys", "k/2 keys", "k/n keys", "0 keys"], 2, "Only the keys in the new server's arc move."],
    ["When a server is removed, its keys go to…", ["All other servers equally", "The next server clockwise", "The previous server", "A new server"], 1, "Without vnodes, one neighbour absorbs everything."],
    ["What problem do virtual nodes mainly solve?", ["Security", "Uneven load distribution", "Hash collisions", "Network latency"], 1, "Many small arcs per server average out to an even share."],
    ["What's the trade-off of more virtual nodes?", ["More data loss", "More metadata to store", "Slower hash function", "Less availability"], 1, "The ring has more points to track and search."],
    ["How can you give a more powerful server more load?", ["Give it a shorter name", "Assign it more virtual nodes", "Remove other servers", "Use modulo"], 1, "Share is roughly proportional to vnode count."],
    ["Which system is a well-known user of consistent hashing?", ["Apache Cassandra", "SQLite", "Git", "Excel"], 0, "Cassandra partitions data across nodes using a token ring."],
    ["A new server s_new joins. Which keys does it take over?", ["Keys clockwise from it", "Keys counter-clockwise from it up to the previous server", "All keys", "Random keys"], 1, "That arc previously mapped to the next server clockwise."],
    ["Consistent hashing helps hotspots because…", ["It blocks hot keys", "Load is spread over many arcs instead of one big shard", "It caches everything", "It encrypts keys"], 1, "With vnodes, hot ranges are scattered across servers."]
  ]);
})();
