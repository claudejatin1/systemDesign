// Chapter 12 interactivity: chat system labs.
(() => {
  const CH = "ch12";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = (box, html, cls = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; box.prepend(d); while (box.children.length > 60) box.lastChild.remove(); };
  const fmt = n => Math.round(n).toLocaleString();
  SD.initChapter(CH);

  /* ---------- Lesson 2: polling vs long polling vs websocket ---------- */
  (() => {
    const MSG = [3.2, 4.1, 11.5, 19.8, 20.4, 27.0]; const T = 30;
    let mode = "poll";
    const btns = { poll: $("#tpPoll"), long: $("#tpLong"), ws: $("#tpWs") };
    const tl = $("#tpTl");
    const mark = (t, top, h, color, w = 3) => `<i class="ev" style="left:${t / T * 100}%;top:${top}px;height:${h}px;background:${color};width:${w}px"></i>`;
    const draw = () => {
      let req = 0, empty = 0, delay = 0, html = `<span class="lbl" style="top:6px">messages</span><span class="lbl" style="top:64px">network</span><div class="lane" style="top:40px"></div><div class="lane" style="top:100px"></div>`;
      MSG.forEach(t => html += mark(t, 18, 22, "var(--accent)"));
      if (mode === "poll") {
        const polls = []; for (let t = 5; t <= T; t += 5) polls.push(t);
        polls.forEach(t => { const got = MSG.some(m => m <= t && m > t - 5); req++; if (!got) empty++; html += mark(t, 76, 24, got ? "var(--good)" : "var(--bad)"); });
        MSG.forEach(m => delay += Math.ceil(m / 5) * 5 - m);
      } else if (mode === "long") {
        let t = 0; const timeout = 10;
        while (t < T) {
          const m = MSG.find(x => x > t);
          if (m !== undefined && m - t <= timeout) { req++; html += mark(m, 76, 24, "var(--good)"); delay += 0.15; t = m + 0.15; }
          else { req++; empty++; t += timeout; if (t <= T) html += mark(t, 76, 24, "var(--bad)"); }
        }
      } else {
        req = 1 + MSG.length; html += mark(0.2, 70, 30, "var(--muted)", 4);
        MSG.forEach(m => html += mark(m, 76, 24, "var(--good)")); delay = 0.05 * MSG.length;
        const hb = []; for (let t = 10; t < T; t += 10) hb.push(t); hb.forEach(t => html += mark(t, 90, 8, "var(--muted)")); req += hb.length;
      }
      tl.innerHTML = html;
      $("#tpReq").textContent = req; $("#tpEmpty").textContent = empty; $("#tpLat").textContent = (delay / MSG.length).toFixed(2) + " s";
    };
    Object.entries(btns).forEach(([k, b]) => b.onclick = () => { mode = k; Object.values(btns).forEach(x => x.classList.toggle("on", x === b)); draw(); });
    draw();
  })();

  /* ---------- Lesson 3: service discovery ---------- */
  (() => {
    const S = [["cs-mum-1", "asia", 72], ["cs-mum-2", "asia", 35], ["cs-fra-1", "eu", 50], ["cs-fra-2", "eu", 88], ["cs-chi-1", "us", 40], ["cs-chi-2", "us", 61]].map(([n, r, l]) => ({ n, r, l, up: true }));
    let rec = null; const box = $("#sdSrv");
    const draw = () => {
      box.innerHTML = S.map(s => `<div class="srv ${s.up ? "" : "down"} ${rec === s ? "flash" : ""}"><b>${s.n}</b><div class="bar"><i style="width:${s.l}%"></i></div><small>${s.up ? s.l + "% load" : "down"}</small></div>`).join("");
    };
    $("#sdLogin").onclick = () => {
      const region = $("#sdRegion").value;
      const local = S.filter(s => s.up && s.r === region).sort((a, b) => a.l - b.l);
      const any = S.filter(s => s.up).sort((a, b) => a.l - b.l);
      rec = local[0] || any[0];
      if (!rec) { $("#sdNote").textContent = "No servers are up!"; draw(); return; }
      rec.l = Math.min(99, rec.l + 4);
      $("#sdNote").innerHTML = `1. Login goes through the load balancer to the stateless API servers.<br>2. Service discovery picks <b>${rec.n}</b> (${local.length ? "closest region, lowest load" : "no healthy server in your region, so the least loaded elsewhere"}).<br>3. The client opens a WebSocket straight to ${rec.n} and stays connected.`;
      draw();
    };
    $("#sdKill").onclick = () => {
      if (!rec) return;
      rec.up = false;
      $("#sdNote").innerHTML = `<b>${rec.n}</b> crashed and its WebSocket connections dropped. Clients reconnect, and service discovery stops recommending the dead server. Log in again to see where you land.`;
      rec = null; draw();
    };
    draw();
  })();

  /* ---------- Lesson 4: ordering ---------- */
  (() => {
    let msgs = [], seq = 0, sortBy = "ts";
    const draw = () => {
      const list = msgs.slice().sort(sortBy === "ts" ? (a, b) => a.ts - b.ts || a.storeOrder - b.storeOrder : (a, b) => a.id - b.id);
      $("#orBox").innerHTML = list.map(m => `<div class="me">${m.text}<small>id ${m.id} · ${new Date(m.ts).toISOString().slice(11, 23)}</small></div>`).join("") || `<span class="readout">No messages yet.</span>`;
      const wrong = sortBy === "ts" && list.some((m, i) => i && m.id < list[i - 1].id);
      $("#orNote").innerHTML = !msgs.length ? "Send three messages typed in quick succession." : wrong ? "<b>Out of order!</b> These messages were sent within the same millisecond, so the timestamp can't tell them apart, and the store returned them in a different order. Sort by message_id instead." : sortBy === "id" ? "<b>Correct order.</b> The per-chat sequence increases with every message, so ties are impossible." : "Order looks right this time, but with equal timestamps it's luck. Try again.";
    };
    $("#orSend").onclick = () => {
      const base = Date.now(), texts = ["on my way", "5 min", "grab a table?"];
      const fresh = texts.map(t => ({ text: t, id: ++seq, ts: base }));
      fresh.forEach((m, i) => m.storeOrder = [2, 0, 1][i] + seq * 10);
      msgs = msgs.concat(fresh).slice(-9); draw();
    };
    const set = k => { sortBy = k; $("#orTs").classList.toggle("on", k === "ts"); $("#orId").classList.toggle("on", k === "id"); draw(); };
    $("#orTs").onclick = () => set("ts"); $("#orId").onclick = () => set("id");
    draw();
  })();

  /* ---------- Lesson 5: multi-device sync ---------- */
  (() => {
    const store = []; let id = 0;
    const D = { phone: { name: "📱 Phone", on: true, max: 0, seen: [] }, lap: { name: "💻 Laptop", on: true, max: 0, seen: [] } };
    const lg = $("#syLog");
    const draw = () => {
      $("#syDevs").innerHTML = Object.values(D).map(d => `<div class="pane"><h4><span class="dot ${d.on ? "on" : ""}"></span>${d.name}</h4><span class="readout">cur_max_message_id = ${d.max}</span><div class="bubbles" style="min-height:60px;margin-top:6px">${d.seen.slice(-4).map(m => `<div>${m.t}<small>#${m.id}</small></div>`).join("")}</div></div>`).join("");
    };
    const sync = d => {
      const missing = store.filter(m => m.id > d.max);
      if (missing.length) { d.seen.push(...missing); d.max = missing[missing.length - 1].id; log(lg, `${d.name} reconnects and asks for messages with id &gt; old max → gets ${missing.length}`, "hit"); }
    };
    const words = ["hey!", "lunch?", "check this out", "running late", "🎉", "call me", "done ✅"];
    $("#syMsg").onclick = () => {
      const m = { id: ++id, t: words[id % words.length] }; store.push(m);
      log(lg, `Message #${m.id} stored in the KV store`);
      Object.values(D).forEach(d => { if (d.on) { d.seen.push(m); d.max = m.id; log(lg, `→ pushed to ${d.name} over its WebSocket`, "hit"); } else log(lg, `→ ${d.name} is offline; it will catch up later`, "miss"); });
      draw();
    };
    const toggle = k => { const d = D[k]; d.on = !d.on; log(lg, `${d.name} is now ${d.on ? "online" : "offline"}`); if (d.on) sync(d); draw(); };
    $("#syPhone").onclick = () => toggle("phone"); $("#syLap").onclick = () => toggle("lap");
    draw();
  })();

  /* ---------- Lesson 6: group copy cost ---------- */
  (() => {
    const upd = () => {
      const n = Math.round(10 ** +$("#grN").value), m = +$("#grM").value;
      $("#grNV").textContent = fmt(n); $("#grMV").textContent = fmt(m);
      const copies = n * m;
      $("#grWork").innerHTML = `Copies per message = <span class="r">${fmt(n)}</span><br>Copies per day     = ${fmt(n)} × ${fmt(m)} = <span class="r">${fmt(copies)}</span><br>${n <= 100 ? "✅ Comfortable: copying into each inbox keeps sync simple." : n <= 1000 ? "⚠️ Getting expensive: every message is stored hundreds of times." : "❌ Too costly: a channel this big should store one copy and let members read from it."}`;
    };
    $$("#s6 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Lesson 7: heartbeat ---------- */
  (() => {
    const drops = [[12, 3], [30, 2], [41, 4], [70, 45], [128, 3]].filter(d => d[0] < 120);
    const T = 120; const tl = $("#hbTl");
    const run = () => {
      const hb = $("#hbOn").checked;
      let html = `<span class="lbl" style="top:4px">network</span><span class="lbl" style="top:48px">what friends see</span>`;
      drops.forEach(([s, d]) => html += `<i class="ev" style="left:${s / T * 100}%;width:${Math.max(0.8, d / T * 100)}%;top:18px;height:20px;background:var(--bad)"></i>`);
      let flips = 0;
      drops.forEach(([s, d]) => {
        if (!hb) { flips += 2; html += `<i class="ev" style="left:${s / T * 100}%;width:${Math.max(0.8, d / T * 100)}%;top:62px;height:20px;background:var(--muted)"></i>`; }
        else if (d > 30) { flips += 2; const off = s + 30; html += `<i class="ev" style="left:${off / T * 100}%;width:${(d - 30) / T * 100}%;top:62px;height:20px;background:var(--muted)"></i>`; }
      });
      html += `<i class="ev" style="left:0;width:100%;top:62px;height:20px;background:var(--good);opacity:.25"></i>`;
      tl.innerHTML = html;
      $("#hbFlip").textContent = flips;
      $("#hbReal").textContent = drops.reduce((a, d) => a + d[1], 0) + " s";
      $("#hbNote").innerHTML = hb ? "Short blips are absorbed: the dot only turns grey after <b>30 s without a heartbeat</b>, during the one real outage." : "Every tiny drop flips the dot to offline and back. Friends see you flicker, and each flip is fanned out to all of them.";
    };
    $("#hbRun").onclick = run; $("#hbOn").onchange = run; run();
  })();

  SD.flashcards([
    ["Polling", "Client asks for news at a fixed interval; mostly empty answers, delayed messages."],
    ["Long polling", "Server holds the request until data arrives or a timeout; still reconnects a lot."],
    ["WebSocket", "Persistent two-way connection, upgraded from HTTP; server can push instantly."],
    ["Stateful chat servers", "Each client stays connected to one server, so they can't be round-robined."],
    ["Service discovery", "E.g. ZooKeeper: recommends the best chat server by region and load."],
    ["Why a key-value store for messages?", "Huge volume of small writes, easy horizontal scaling, low latency."],
    ["Message ordering", "Use a unique, increasing message_id; timestamps can collide."],
    ["Local sequence", "ID generator per conversation: simple, ordered where it matters."],
    ["cur_max_message_id", "Per device: fetch only messages with a larger ID."],
    ["Small group delivery", "Copy each message into every member's sync queue (inbox)."],
    ["Heartbeat", "Periodic ping; user marked offline only after a timeout with none."],
    ["Presence fan-out", "Publish status to friends' channels; for big groups, fetch on demand."],
    ["Offline user", "Message stored and delivered via push notification."]
  ]);

  SD.quiz(CH, [
    ["Which lets the server push a message instantly?", ["Polling", "WebSocket", "DNS", "Cron"], 1, "A persistent two-way connection."],
    ["Long polling's weakness?", ["Never returns", "Sender and receiver may be on different servers, plus constant reconnects", "Needs UDP", "Can't send text"], 1, "And disconnects are hard to detect."],
    ["Why is the chat service called stateful?", ["It stores passwords", "Each client keeps a connection to a specific server", "It uses SQL", "It caches images"], 1, "Connections live on that server."],
    ["What picks a chat server for a client?", ["DNS round robin", "Service discovery like ZooKeeper", "The client randomly", "The KV store"], 1, "Based on location, capacity and load."],
    ["Why not order messages by created_at?", ["Too slow", "Two messages can share a timestamp", "It's not stored", "Clocks are perfect"], 1, "Use an increasing message_id."],
    ["Simplest sufficient way to order messages?", ["UUID v4", "A local sequence per conversation", "Random IDs", "Alphabetical"], 1, "Order only matters within one chat."],
    ["How does a device know which messages it's missing?", ["Downloads everything", "Compares against its cur_max_message_id", "Asks friends", "Uses timestamps only"], 1, "Fetch IDs greater than its max."],
    ["Small group messages are…", ["Stored once and polled", "Copied into each member's sync queue", "Sent by email", "Not stored"], 1, "Simple sync, fine for small groups."],
    ["What prevents the green dot from flickering?", ["Polling", "Heartbeats with a timeout", "Bigger servers", "Longer messages"], 1, "Short drops are ignored."],
    ["Where do users and settings live?", ["Key-value store only", "A relational database", "The CDN", "WebSocket"], 1, "Classic relational data."]
  ]);
})();
