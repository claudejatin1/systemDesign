// Chapter 10 interactivity: notification system labs.
(() => {
  const CH = "ch10";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = (box, html, cls = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; box.prepend(d); while (box.children.length > 60) box.lastChild.remove(); };
  const fmt = n => Math.round(n).toLocaleString();
  SD.initChapter(CH);

  /* ---------- Lesson 1: per-second estimator ---------- */
  (() => {
    const upd = () => {
      const p = +$("#qp").value, s = +$("#qs").value, e = +$("#qe").value, k = +$("#qk").value;
      $("#qpV").textContent = p + " M"; $("#qsV").textContent = s + " M"; $("#qeV").textContent = e + " M"; $("#qkV").textContent = k + "×";
      const ps = x => x * 1e6 / 86400;
      const tot = ps(p + s + e);
      $("#qWork").innerHTML = `Push  ${p} M / 86,400 s ≈ <span class="r">${fmt(ps(p))}/s</span><br>SMS   ${s} M / 86,400 s ≈ <span class="r">${fmt(ps(s))}/s</span><br>Email ${e} M / 86,400 s ≈ <span class="r">${fmt(ps(e))}/s</span><br>Total ≈ ${fmt(tot)}/s on average, <span class="r">${fmt(tot * k)}/s at peak</span><br>If one worker sends ~50/s, you need about <span class="r">${Math.max(1, Math.ceil(tot * k / 50))} workers</span> at peak.`;
    };
    $$("#s1 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Lesson 2: devices ---------- */
  (() => {
    const lg = $("#dvLog"); let devs = [], n = 0;
    const tok = () => Math.random().toString(16).slice(2, 10);
    const add = plat => { const d = { id: ++n, plat, token: tok(), valid: true }; devs.push(d); log(lg, `➕ device #${d.id} (${plat}) registered token <code>${d.token}…</code>`, "hit"); };
    $("#dvIos").onclick = () => add("ios");
    $("#dvAnd").onclick = () => add("android");
    $("#dvUn").onclick = () => {
      const d = devs.find(x => x.valid);
      if (!d) return log(lg, "No installed devices left.");
      d.valid = false; log(lg, `🗑 app removed from device #${d.id}. Our DB still holds its token.`);
    };
    $("#dvSend").onclick = () => {
      if (!devs.length) return log(lg, "This user has no devices yet. Install the app first.", "miss");
      devs.slice().forEach(d => {
        const via = d.plat === "ios" ? "APNs" : "FCM";
        if (d.valid) log(lg, `✅ ${via} delivered to device #${d.id}`, "hit");
        else { log(lg, `❌ ${via}: token for #${d.id} is no longer valid → deleting it from the device table`, "miss"); devs = devs.filter(x => x !== d); }
      });
    };
    add("ios");
  })();

  /* ---------- Lesson 4: queues per channel ---------- */
  (() => {
    const CH4 = [["ios", "📱 iOS"], ["and", "🤖 Android"], ["sms", "💬 SMS"], ["mail", "✉️ Email"]];
    const box = $("#fqChan"); let mode = "split", timer = null, down = new Set(), Q = {}, shared = [], sent = 0;
    const reset = () => { CH4.forEach(([k]) => Q[k] = []); shared = []; sent = 0; };
    reset();
    box.innerHTML = CH4.map(([k, l]) => `<div class="c" data-k="${k}"><b>${l}</b><div class="depth"></div><small class="st">provider up</small></div>`).join("");
    $$(".c", box).forEach(c => c.onclick = () => { const k = c.dataset.k; down.has(k) ? down.delete(k) : down.add(k); draw(); });
    const draw = () => {
      $$(".c", box).forEach(c => {
        const k = c.dataset.k, n = mode === "split" ? Q[k].length : shared.filter(x => x === k).length;
        c.classList.toggle("down", down.has(k));
        $(".st", c).textContent = (down.has(k) ? "provider DOWN" : "provider up") + ` · ${n} waiting`;
        $(".depth", c).innerHTML = "<i></i>".repeat(Math.min(15, Math.ceil(n / 2)));
      });
      const waiting = mode === "split" ? CH4.reduce((a, [k]) => a + Q[k].length, 0) : shared.length;
      $("#fqSent").textContent = sent; $("#fqWait").textContent = waiting;
      let starved = 0;
      if (mode === "single" && shared.length && down.has(shared[0])) starved = CH4.filter(([k]) => !down.has(k)).length;
      $("#fqStuck").textContent = starved;
      if (!timer) return;
      if (!down.size) $("#fqNote").innerHTML = "All providers healthy. Click <b>SMS</b> to take its provider down.";
      else if (mode === "single") $("#fqNote").innerHTML = starved ? "<b>Head-of-line blocking:</b> the job at the front of the shared line is stuck waiting on a dead provider, so healthy channels get nothing either." : "Waiting for a job for the broken provider to reach the front of the line…";
      else $("#fqNote").innerHTML = "<b>Isolated failure:</b> only the broken channel's queue grows. Everything else keeps flowing, and its backlog drains once the provider recovers.";
    };
    const tick = () => {
      for (let i = 0; i < 4; i++) { const k = CH4[Math.floor(Math.random() * 4)][0]; mode === "split" ? Q[k].push(k) : shared.push(k); }
      if (mode === "split") CH4.forEach(([k]) => { if (!down.has(k)) { const t = Math.min(2, Q[k].length); Q[k].splice(0, t); sent += t; } });
      else for (let i = 0; i < 6 && shared.length; i++) { if (down.has(shared[0])) break; shared.shift(); sent++; }
      if (shared.length > 120) shared.length = 120;
      CH4.forEach(([k]) => { if (Q[k].length > 60) Q[k].length = 60; });
      draw();
    };
    const setMode = m => { mode = m; reset(); $("#fqSingle").classList.toggle("on", m === "single"); $("#fqSplit").classList.toggle("on", m === "split"); draw(); };
    $("#fqSingle").onclick = () => setMode("single");
    $("#fqSplit").onclick = () => setMode("split");
    $("#fqRun").onclick = () => {
      if (timer) { clearInterval(timer); timer = null; $("#fqRun").textContent = "▶ Run traffic"; return; }
      timer = setInterval(tick, 250); $("#fqRun").textContent = "⏸ Pause"; draw();
    };
    draw();
  })();

  /* ---------- Lesson 5: retries + dedupe ---------- */
  (() => {
    const f = $("#rtF"), lg = $("#rtLog"); let busy = false;
    const upd = () => $("#rtFV").textContent = f.value + "%"; f.oninput = upd; upd();
    $("#rtRun").onclick = async () => {
      if (busy) return; busy = true; lg.innerHTML = "";
      const ids = ["e1", "e2", "e3", "e4", "e2", "e5", "e6", "e3", "e7", "e8", "e8", "e9"];
      const fail = +f.value / 100, retry = $("#rtRetry").checked, dedupe = $("#rtDedupe").checked;
      const handled = new Set(), count = {}; let lost = 0;
      for (const id of ids) {
        if (dedupe && handled.has(id)) { log(lg, `🔁 ${id} already in the log → dropped`, "hit"); await sleep(120); continue; }
        let ok = false, wait = 100;
        for (let a = 1; a <= (retry ? 4 : 1); a++) {
          if (Math.random() >= fail) { ok = true; log(lg, `✅ ${id} sent on attempt ${a}`, "hit"); break; }
          log(lg, `⚠️ ${id} attempt ${a} failed${retry && a < 4 ? `, retry in ${wait} ms` : ""}`, "miss");
          await sleep(Math.min(wait, 400) / 2); wait *= 2;
        }
        if (ok) { handled.add(id); count[id] = (count[id] || 0) + 1; }
        else { lost++; log(lg, `💀 ${id} gave up${retry ? " after 4 tries → alert on-call" : " (no retries)"}`, "miss"); }
        await sleep(120);
      }
      // events that failed but whose duplicate later succeeded aren't lost
      const uniq = [...new Set(ids)];
      const realLost = uniq.filter(id => !count[id]).length;
      $("#rtOk").textContent = uniq.filter(id => count[id] === 1).length;
      $("#rtDup").textContent = uniq.filter(id => count[id] > 1).length;
      $("#rtLost").textContent = realLost;
      busy = false;
    };
  })();

  /* ---------- Lesson 6: templates ---------- */
  (() => {
    const T = {
      ship: ["📦 On its way!", "Hi {name}, your order {value} has shipped and should arrive in 2–3 days."],
      pay: ["💳 Payment received", "Thanks {name}! We received your payment of {value}."],
      otp: ["🔐 Your login code", "{name}, your code is {value}. It expires in 5 minutes. Never share it."]
    };
    const upd = () => {
      const [t, b] = T[$("#tpPick").value];
      const fill = s => s.replace("{name}", $("#tpName").value || "there").replace("{value}", $("#tpVal").value || "…");
      $("#tpOut").innerHTML = `<b>${fill(t)}</b>${fill(b)}`;
      $("#tpRaw").textContent = "Stored template: " + b;
    };
    $("#tpPick").onchange = () => { $("#tpVal").value = { ship: "#48213", pay: "₹1,250", otp: "731 904" }[$("#tpPick").value]; upd(); };
    ["#tpName", "#tpVal"].forEach(s => $(s).oninput = upd); upd();
  })();

  /* ---------- Lesson 6: settings + cap ---------- */
  (() => {
    const cap = $("#pfCap"), lg = $("#pfLog");
    const upd = () => $("#pfCapV").textContent = cap.value + "/day"; cap.oninput = upd; upd();
    $("#pfRun").onclick = () => {
      lg.innerHTML = "";
      const ev = [["push", "Friend replied to you", 0], ["mail", "Weekly digest", 1], ["sms", "Login code", 0], ["push", "Flash sale!", 1], ["push", "Order shipped", 0], ["mail", "New feature tour", 1], ["push", "Someone liked your photo", 0], ["mail", "Receipt for your order", 0], ["push", "We miss you!", 1], ["sms", "Delivery arriving now", 0]];
      const ok = { push: $("#pfPush").checked, sms: $("#pfSms").checked, mail: $("#pfMail").checked };
      const promo = $("#pfPromo").checked; let used = 0;
      const lines = [];
      ev.forEach(([c, t, m], i) => {
        const h = `${String(8 + i).padStart(2, "0")}:00 ${c.toUpperCase()} “${t}”`;
        if (!ok[c]) lines.push([`🚫 ${h} → user opted out of ${c}`, "miss"]);
        else if (m && !promo) lines.push([`🚫 ${h} → marketing not allowed`, "miss"]);
        else if (used >= +cap.value) lines.push([`⏳ ${h} → daily cap reached, dropped`, "miss"]);
        else { used++; lines.push([`✅ ${h} → sent (${used}/${cap.value})`, "hit"]); }
      });
      lines.reverse().forEach(([h, c]) => log(lg, h, c));
    };
  })();

  /* ---------- Lesson 7: funnel ---------- */
  (() => {
    const q = $("#tkQ"), fr = $("#tkF");
    const upd = () => { $("#tkQV").textContent = q.value + "/10"; $("#tkFV").textContent = fr.value + "×"; };
    q.oninput = fr.oninput = upd; upd();
    const run = () => {
      const Q = +q.value, F = +fr.value, total = 10000;
      const sent = total * 0.995, delivered = sent * 0.96;
      const click = delivered * Math.max(0.005, (0.02 + Q * 0.012) / Math.sqrt(F));
      const unsub = delivered * Math.min(0.3, (0.002 + (10 - Q) * 0.002) * F * F / 2);
      const rows = [["Requested", total], ["Sent to provider", sent], ["Delivered", delivered], ["Clicked", click], ["Unsubscribed / turned off", unsub]];
      $("#tkFunnel").innerHTML = rows.map(([l, v], i) => `<div><div class="bar" style="width:${Math.max(18, v / total * 100)}%;${i === 4 ? "background:var(--bad)" : ""}">${l}: ${fmt(v)}</div></div>`).join("");
      $("#tkNote").innerHTML = unsub > click ? "<b>More people switched you off than clicked.</b> These users may never see another notification from you, important ones included." : `Click rate ${(click / delivered * 100).toFixed(1)}%, unsubscribe rate ${(unsub / delivered * 100).toFixed(1)}%. Tracking these numbers per template tells you what to keep sending.`;
    };
    $("#tkRun").onclick = run; run();
  })();

  SD.flashcards([
    ["APNs", "Apple Push Notification service: delivers pushes to iOS devices using a device token."],
    ["FCM", "Firebase Cloud Messaging: Google's service for Android (and more) push."],
    ["Device token", "Identifier the OS issues per app install; our backend stores it to address pushes."],
    ["Why third-party providers?", "We can't reach phones or carriers directly; providers do the last mile."],
    ["Single-server problems", "Single point of failure, hard to scale, slow providers block everything."],
    ["Queue per channel", "Isolates failures: a dead SMS provider can't stall push or email."],
    ["Notification log", "DB record of each notification so crashed work can be resumed: no data loss."],
    ["Retry with backoff", "Re-queue failed sends, wait longer each attempt, alert after too many."],
    ["Dedupe", "Check the event ID before sending; gets close to once (exactly-once is impossible)."],
    ["Templates", "Stored message with placeholders, filled per send: consistent and fast."],
    ["Opt-in settings", "Per user, channel and type; checked before queueing."],
    ["Rate limiting users", "Cap notifications per person per day so they don't turn you off."],
    ["appKey / appSecret", "Authenticates clients calling the notification API."],
    ["Key monitoring metric", "Number of queued notifications: growing means add workers."]
  ]);

  SD.quiz(CH, [
    ["Who delivers a push to an iPhone?", ["Our server directly", "APNs", "FCM", "The SMS gateway"], 1, "Apple's service does the last mile."],
    ["What do we need to address an Android push?", ["Phone number", "A device registration token", "IMEI", "Email"], 1, "FCM uses registration tokens."],
    ["Biggest benefit of one queue per channel?", ["Cheaper storage", "A failing provider only backs up its own channel", "Exactly-once delivery", "No need for workers"], 1, "Failures are isolated."],
    ["How do we avoid losing notifications when a worker crashes?", ["Bigger servers", "Persist them in a notification log and retry", "Send twice always", "Use UDP"], 1, "The log lets others resume unfinished work."],
    ["Is exactly-once delivery achievable?", ["Yes, with TCP", "Not truly; dedupe by event ID gets close", "Yes, with SMS", "Only for email"], 1, "Networks and providers can always duplicate."],
    ["Why exponential backoff on retries?", ["To spam faster", "To give a struggling provider time to recover", "To skip dedupe", "For encryption"], 1, "Hammering a failing service makes things worse."],
    ["When should settings (opt-in) be checked?", ["After the provider responds", "Before the event is put on a queue", "Never", "Only for email"], 1, "Don't waste work on notifications that won't be sent."],
    ["What stops strangers sending notifications through our API?", ["Templates", "appKey/appSecret authentication", "Queues", "CDN"], 1, "Only verified clients may call it."],
    ["Queue depth keeps growing. What do you do?", ["Delete the queue", "Add more workers", "Disable retries", "Lower the cap to 0"], 1, "Workers can't keep up with incoming work."],
    ["Why rate-limit notifications per user?", ["To save disk", "Too many make users switch notifications off entirely", "Providers require it", "To speed up retries"], 1, "Respect attention or lose the channel."]
  ]);
})();
