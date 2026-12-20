// Chapter 3 interactivity: interview framework labs.
(() => {
  const CH = "ch3";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const bubble = (box, text, who) => { const d = document.createElement("div"); d.className = "bubble " + who; d.innerHTML = text; box.appendChild(d); box.scrollTop = box.scrollHeight; };
  SD.initChapter(CH);

  /* ---------- Lesson 1: flags ---------- */
  (() => {
    const CARDS = [
      ["\"Before I draw anything, can I ask a few questions about who uses this and how much?\"", true, "Clarifying first is exactly what interviewers hope to see."],
      ["\"We'll obviously need Kubernetes, Kafka, a service mesh and five microservices.\" (for 10k users)", false, "Over-engineering: complexity with no requirement behind it."],
      ["\"I see two options here: push or pull. Let me compare them for our read/write ratio.\"", true, "Offering alternatives and weighing trade-offs is a strong signal."],
      ["*Draws silently for six minutes*", false, "The interviewer can't evaluate thinking they can't hear."],
      ["\"Good point. If writes are that bursty, a queue in front of the DB makes sense. Let me adjust.\"", true, "Taking feedback constructively and adapting is collaborative."],
      ["\"No, my design handles that fine,\" when the interviewer points out a hotspot.", false, "Stubbornness. Engage with the concern instead."],
      ["\"I'll assume 10 million daily users. Let me write that down so we can revisit it.\"", true, "Explicit, written assumptions keep everyone aligned."],
      ["\"This design is perfect; I can't think of anything to improve.\"", false, "There's always a bottleneck or next step. Claiming perfection signals weak critical thinking."],
      ["\"I'm a bit stuck on how to keep these counters consistent. Could I get a hint?\"", true, "Asking for a hint beats freezing. It shows self-awareness."]
    ];
    let order = CARDS.map((_, i) => i).sort(() => Math.random() - .5), k = 0, right = 0, tot = 0;
    const show = () => { $("#flagCard").textContent = CARDS[order[k % order.length]][0]; };
    const answer = g => {
      const c = CARDS[order[k % order.length]]; tot++;
      const ok = g === c[1]; if (ok) right++;
      $("#flagFb").innerHTML = `${ok ? "✅ Correct." : "❌ Not quite."} ${c[1] ? "🟢 Green flag" : "🚩 Red flag"}: ${c[2]}`;
      $("#flagScore").textContent = `${right}/${tot}`;
      k++; setTimeout(show, 300);
    };
    $("#flagGreen").onclick = () => answer(true); $("#flagRed").onclick = () => answer(false);
    show();
  })();

  /* ---------- Lesson 2: steps ---------- */
  (() => {
    const S = [
      ["STEP 1", "Understand & scope", "Ask clarifying questions about features, users, scale, growth and constraints. Write down every assumption. Outcome: a short, agreed list of requirements."],
      ["STEP 2", "High-level design", "Draw the main boxes and arrows, walk a use case through them, sanity-check with estimates, and ask for feedback. Outcome: a blueprint you both agree on."],
      ["STEP 3", "Deep dive", "Choose with the interviewer which 2–3 components to explore: data model, scaling a hot path, consistency, failure handling. Outcome: depth where it matters."],
      ["STEP 4", "Wrap up", "Name bottlenecks and improvements, discuss failures and operations (monitoring, rollout), and how you'd handle the next 10× of scale. Recap briefly."]
    ];
    $("#steps4").innerHTML = S.map((s, i) => `<div class="st" data-i="${i}"><b>${s[0]}</b>${s[1]}</div>`).join("");
    const pick = i => { $$("#steps4 .st").forEach((e, j) => e.classList.toggle("on", i === j)); $("#stepDetail").innerHTML = `<b>${S[i][1]}.</b> ${S[i][2]}`; };
    $$("#steps4 .st").forEach(e => e.onclick = () => pick(+e.dataset.i));
    pick(0);
    let i = 0; const t = setInterval(() => { i = (i + 1) % 4; pick(i); }, 4000);
    $("#steps4").addEventListener("click", () => clearInterval(t), { once: true });
  })();

  /* ---------- Lesson 3: scope chat ---------- */
  (() => {
    const Q = [
      ["What are the core features: upload, feed, likes, comments, DMs?", 3, "Upload photos, follow people, and see a feed of people you follow. Likes are nice-to-have; skip DMs.", "Core: upload, follow, feed. Likes optional. No DMs."],
      ["How many users, and how many are active daily?", 3, "Around 50 million monthly, roughly 20 million daily.", "50M MAU, 20M DAU"],
      ["Is it mobile, web, or both?", 2, "Mostly mobile, with a web version.", "Mobile-first, plus web"],
      ["How is the feed ordered: newest first, or ranked?", 2, "Keep it simple: newest first.", "Feed: reverse-chronological"],
      ["How big are photos, and do we keep originals forever?", 2, "Up to ~5 MB uploads; we keep them indefinitely.", "Photos ≤5 MB, kept forever"],
      ["How fast are we expecting to grow?", 2, "We'd like to handle 3× within a year.", "Plan for 3× growth in 12 months"],
      ["Which programming language should the backend use?", 0, "Use whatever you're comfortable with. It doesn't change the design.", null],
      ["Should the logo be blue or green?", 0, "…That's not really a design concern for today.", null],
      ["Can I just start drawing the database schema?", 0, "Sure, but we haven't agreed what we're building yet.", null]
    ];
    let left = 5, pts = 0;
    $("#scopeQs").innerHTML = Q.map((q, i) => `<button class="btn" data-i="${i}">❓ ${q[0]}</button>`).join("");
    $$("#scopeQs .btn").forEach(b => b.onclick = () => {
      if (!left || b.disabled) return;
      const q = Q[+b.dataset.i]; b.disabled = true; left--; pts += q[1];
      b.classList.add(q[1] ? "good" : "bad");
      bubble($("#scopeChat"), q[0], "me");
      setTimeout(() => {
        bubble($("#scopeChat"), q[2], "them");
        if (q[3]) { $("#scopeNotes").style.display = "block"; const li = document.createElement("li"); li.textContent = q[3]; $("#scopeList").appendChild(li); }
        if (!left) bubble($("#scopeChat"), pts >= 12 ? `🏆 ${pts}/13 insight points: you've nailed down scope. Time to sketch!` : pts >= 8 ? `👍 ${pts}/13: good scope. You may have missed something useful (scale? growth? features?).` : `🤔 ${pts}/13: you spent questions on things that don't shape the design.`, "note");
      }, 450);
      $("#scopeLeft").textContent = left; $("#scopePts").textContent = pts;
    });
  })();

  /* ---------- Lesson 4: blueprint ---------- */
  (() => {
    const C = {
      client: ["📱 Mobile / web", 60, 150, true], lb: ["⚖️ Load balancer", 200, 150, true], api: ["🖥 API servers", 340, 150, true],
      db: ["🗄 Metadata DB", 520, 80, true], obj: ["🪣 Object storage", 520, 220, true], cdn: ["🛰 CDN", 200, 260, true],
      cache: ["⚡ Feed cache", 520, 150, true], queue: ["📨 Queue + workers", 680, 220, false],
      ml: ["🤖 ML ranking cluster", 680, 60, false], k8s: ["☸️ Multi-cloud mesh", 680, 150, false]
    };
    const E = [["client", "lb"], ["lb", "api"], ["api", "db"], ["api", "obj"], ["api", "cache"], ["client", "cdn"], ["cdn", "obj"], ["api", "queue"], ["api", "ml"], ["api", "k8s"]];
    let on = new Set();
    $("#bpPal").innerHTML = Object.entries(C).map(([k, c]) => `<button class="btn" data-k="${k}">${c[0]}</button>`).join("");
    function draw() {
      const svg = $("#bpSvg"); svg.innerHTML = "";
      E.forEach(([a, b]) => { if (on.has(a) && on.has(b)) { const A = C[a], B = C[b]; svgEl("path", { d: `M${A[1]} ${A[2]} L${B[1]} ${B[2]}`, class: "edge" }, svg); const c = svgEl("circle", { r: 3.5, class: "packet" }, svg); svgEl("animateMotion", { dur: "1.8s", repeatCount: "indefinite", path: `M${A[1]} ${A[2]} L${B[1]} ${B[2]}` }, c); } });
      on.forEach(k => { const c = C[k]; const g = svgEl("g", { class: "node fade-in" + (c[3] ? "" : " down") }, svg); svgEl("rect", { x: c[1] - 62, y: c[2] - 20, width: 124, height: 40, rx: 9 }, g); svgEl("text", { x: c[1], y: c[2] + 5, "text-anchor": "middle", "font-size": 12 }, g).textContent = c[0]; });
      $$("#bpPal .btn").forEach(b => b.classList.toggle("on", on.has(b.dataset.k)));
    }
    $$("#bpPal .btn").forEach(b => b.onclick = () => { const k = b.dataset.k; on.has(k) ? on.delete(k) : on.add(k); draw(); });
    $("#bpAsk").onclick = () => {
      const core = Object.keys(C).filter(k => C[k][3]), missing = core.filter(k => !on.has(k)), extra = [...on].filter(k => !C[k][3]);
      let fb = [];
      if (!on.size) fb.push("There's nothing on the board yet. Start with the client and the API servers.");
      if (missing.length) fb.push(`Interviewer: "How would we handle ${missing.map(k => C[k][0].slice(2).trim().toLowerCase()).join(", ")}?" Those are still missing.`);
      if (extra.includes("ml")) fb.push(`"We agreed on a newest-first feed. Why the ML cluster?" Drop it unless it's a requirement.`);
      if (extra.includes("k8s")) fb.push(`"A multi-cloud mesh for 20M DAU feels heavy." That's an over-engineering flag.`);
      if (extra.includes("queue")) fb.push(`"A queue for generating thumbnails is a reasonable idea. Let's keep it for the deep dive."`);
      if (!missing.length && !extra.some(k => k !== "queue")) fb.unshift("✅ \"Great, this covers the flows we discussed. Let's dig into the feed and photo storage next.\"");
      $("#bpFb").innerHTML = fb.join("<br>");
    };
    $("#bpReset").onclick = () => { on = new Set(); draw(); $("#bpFb").textContent = "Add components, then ask the interviewer for feedback."; };
    draw();
  })();

  /* ---------- Lesson 5: deep dive ---------- */
  (() => {
    const P = {
      "Photo-sharing app": [["How the feed is generated: precompute vs on read", 1], ["Storing and serving photos (object storage + CDN)", 1], ["Sharding the metadata database by user", 1], ["Choosing the exact JPEG compression level", 0], ["The CSS for the upload button", 0], ["Comparing 7 logging libraries", 0]],
      "URL shortener": [["How the short code is generated (hash vs counter)", 1], ["Handling hot links with caching", 1], ["301 vs 302 redirects and analytics", 1], ["Which font the landing page uses", 0], ["Full proof of a hash function's collision bound", 0], ["Office network setup", 0]],
      "Chat app": [["Keeping persistent connections (WebSockets) for low latency", 1], ["Online / offline presence at scale", 1], ["Message storage and sync across devices", 1], ["Emoji picker design", 0], ["Writing your own TCP stack", 0], ["Picking a code formatter", 0]]
    };
    Object.keys(P).forEach(k => $("#ddProb").add(new Option(k, k)));
    let picked = new Set();
    function render() {
      picked = new Set();
      const opts = P[$("#ddProb").value].map((o, i) => [o, i]).sort(() => Math.random() - .5);
      $("#ddOpts").innerHTML = opts.map(([o, i]) => `<button class="btn" data-i="${i}">${o[0]}</button>`).join("");
      $("#ddFb").textContent = "Pick three topics.";
      $$("#ddOpts .btn").forEach(b => b.onclick = () => {
        if (picked.size >= 3 || picked.has(b.dataset.i)) return;
        picked.add(b.dataset.i);
        const good = P[$("#ddProb").value][+b.dataset.i][1];
        b.classList.add(good ? "good" : "bad");
        if (picked.size === 3) {
          const s = [...picked].reduce((a, i) => a + P[$("#ddProb").value][+i][1], 0);
          $("#ddFb").innerHTML = s === 3 ? "🏆 All three are high-signal deep dives that show scalable-design thinking." : `${s}/3 high-signal picks. The red ones either don't show design skill or are rabbit holes that eat the clock.`;
        }
      });
    }
    $("#ddProb").onchange = render; render();
  })();

  /* ---------- Lesson 6: wrap up ---------- */
  (() => {
    const W = [
      ["Name the main bottleneck and how to relieve it", 1, "The likely bottleneck is feed reads for users who follow many accounts; a precomputed feed cache would help."],
      ["Give a 30-second recap of the design", 1, "Quick recap: mobile clients hit API servers behind a load balancer, photos go to object storage behind a CDN, metadata is sharded by user."],
      ["Discuss failure cases", 1, "If a cache node dies we fall back to the DB with rate limits so we don't stampede it; object storage is replicated across zones."],
      ["Talk about operations: monitoring and rollout", 1, "I'd track p95 latency and error rates per endpoint, and roll out changes region by region behind feature flags."],
      ["Explain what changes at 10× scale", 1, "At 10× we'd need more shards, likely a separate feed service, and multi-region deployment."],
      ["Say the design is perfect", 0, "I think this design is basically perfect."],
      ["Start a brand-new component nobody asked about", 0, "Oh, and let me now design a recommendation engine from scratch…"]
    ];
    const sel = new Set();
    $("#wuOpts").innerHTML = W.map((w, i) => `<button class="btn" data-i="${i}">${w[0]}</button>`).join("");
    $$("#wuOpts .btn").forEach(b => b.onclick = () => { const i = b.dataset.i; sel.has(i) ? sel.delete(i) : sel.add(i); b.classList.toggle("on", sel.has(i)); b.style.borderColor = sel.has(i) ? "var(--accent)" : ""; });
    $("#wuGo").onclick = () => {
      const box = $("#wuChat"); box.style.display = "flex"; box.innerHTML = "";
      const items = [...sel].map(Number).sort();
      if (!items.length) return bubble(box, "Pick a few items first.", "note");
      items.forEach((i, k) => setTimeout(() => bubble(box, W[i][2], "me"), k * 500));
      setTimeout(() => {
        const bad = items.filter(i => !W[i][1]).length, good = items.length - bad;
        bubble(box, bad ? "Hmm. Some of that weakened an otherwise good finish." : good >= 3 ? "That's a really solid wrap-up. Thanks, I have a clear picture of your design." : "Good, though a little thin. Add one or two more points.", "them");
      }, items.length * 500 + 400);
    };
  })();

  /* ---------- Lesson 7: mock timer ---------- */
  (() => {
    const PROMPTS = ["Design a photo-sharing app", "Design a URL shortener", "Design a chat app", "Design a ride-hailing dispatch", "Design a news feed", "Design a rate limiter", "Design a parking-lot booking system", "Design a file-sync service"];
    PROMPTS.forEach(p => $("#mtProb").add(new Option(p, p)));
    const PH = [["Scope", 0.15, "#6366f1", "Ask clarifying questions. Write assumptions down."], ["High-level design", 0.30, "#10a36b", "Sketch the blueprint, walk a use case, get buy-in."], ["Deep dive", 0.45, "#c98a07", "Go deep on 2–3 components the interviewer cares about."], ["Wrap up", 0.10, "#d9443b", "Bottlenecks, failures, ops, next 10×, recap."]];
    let total, left, timer = null, phase = 0;
    const fmt = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    function reset() {
      clearInterval(timer); timer = null; total = +$("#mtLen").value * 60; left = total; phase = 0;
      $("#mtStart").textContent = "▶ Start"; render();
      $("#mtStep").textContent = "Press start. The timer tells you when to move to the next step.";
    }
    function phaseAt() { const el = (total - left) / total; let acc = 0; for (let i = 0; i < PH.length; i++) { acc += PH[i][1]; if (el < acc) return i; } return PH.length - 1; }
    function render() {
      $("#mtClock").textContent = fmt(left);
      const el = (total - left) / total;
      let acc = 0;
      $("#mtBar").innerHTML = PH.map((p, i) => { const s = `<span style="width:${p[1] * 100}%;background:${p[2]};opacity:${i === phase && timer ? 1 : 0.45}">${p[0]}</span>`; acc += p[1]; return s; }).join("") ;
      $("#mtBar").style.background = `linear-gradient(90deg, transparent ${el * 100}%, transparent 0)`;
    }
    function tick() {
      left = Math.max(0, left - 1);
      const p = phaseAt();
      if (p !== phase) { phase = p; $("#mtStep").innerHTML = `⏰ Time to move on → <b>${PH[p][0]}</b>: ${PH[p][3]}`; }
      if (!left) { clearInterval(timer); timer = null; $("#mtStep").innerHTML = "🏁 Time's up! How did your split compare to the plan?"; }
      render();
    }
    $("#mtStart").onclick = () => {
      if (timer) { clearInterval(timer); timer = null; $("#mtStart").textContent = "▶ Resume"; render(); return; }
      if (left === total) $("#mtStep").innerHTML = `🎬 <b>${$("#mtProb").value}</b>. Start with <b>${PH[0][0]}</b>: ${PH[0][3]}`;
      timer = setInterval(tick, 1000); $("#mtStart").textContent = "⏸ Pause"; render();
    };
    $("#mtNext").onclick = () => { if (phase < 3) { phase++; let acc = 0; for (let i = 0; i < phase; i++) acc += PH[i][1]; left = Math.min(left, Math.round(total * (1 - acc))); $("#mtStep").innerHTML = `→ <b>${PH[phase][0]}</b>: ${PH[phase][3]}`; render(); } };
    $("#mtReset").onclick = reset; $("#mtLen").onchange = reset;
    reset();
  })();

  SD.flashcards([
    ["Goal of a system design interview", "Show how you collaborate, handle ambiguity, ask good questions and reason about trade-offs, not produce a perfect design."],
    ["Over-engineering", "Adding complexity the requirements don't need. A classic red flag."],
    ["The 4 steps", "1 Scope · 2 High-level design & buy-in · 3 Deep dive · 4 Wrap up."],
    ["Step 1 essentials", "Clarify features, users, scale, growth, platforms, existing stack. Write assumptions down."],
    ["When the interviewer says 'you decide'", "State a reasonable assumption out loud and write it down."],
    ["Step 2 essentials", "Draw the key boxes, walk a use case, sanity-check scale, and ask for feedback."],
    ["API & schema in step 2?", "Depends on problem size: too low-level for huge systems, fair for focused ones. Ask."],
    ["Step 3 essentials", "Pick 2–3 high-signal components with the interviewer; avoid rabbit holes."],
    ["Step 4 essentials", "Bottlenecks, recap, failure cases, operations, next scale curve, future refinements."],
    ["Never say…", "…that your design is perfect."],
    ["Stuck?", "Say so and ask for a hint, rather than freezing in silence."],
    ["45-min time split", "≈ 3–10 / 10–15 / 10–25 / 3–5 minutes."]
  ]);

  SD.quiz(CH, [
    ["What's the first thing to do after hearing the question?", ["Draw the database schema", "Ask clarifying questions about scope and scale", "Pick a programming language", "Estimate cost"], 1, "Understanding the problem prevents designing the wrong system."],
    ["The interviewer says 'make an assumption'. You should…", ["Silently pick a number", "State it and write it down", "Refuse until they give a number", "Skip the topic"], 1, "Written assumptions keep the conversation aligned and can be revisited."],
    ["Which is the clearest red flag?", ["Asking for a hint", "Proposing two options", "Adding a global multi-cloud mesh for a small internal tool", "Writing assumptions down"], 2, "That's over-engineering: complexity without a requirement."],
    ["In step 2 you should…", ["Go deep on one component", "Sketch a blueprint and get the interviewer's buy-in", "Discuss monitoring tools", "Write production code"], 1, "Agree on the big picture before drilling down."],
    ["Roughly how long is the deep dive in a 45-minute interview?", ["1–2 minutes", "10–25 minutes", "30–40 minutes", "Whole interview"], 1, "The deep dive gets the largest share, guided by the interviewer."],
    ["Which deep dive best shows design skill for a chat app?", ["Emoji picker UI", "Presence and real-time delivery at scale", "Code formatting rules", "Company logo"], 1, "It touches connections, latency and state: core scalability concerns."],
    ["What should you NOT say in the wrap-up?", ["Here's the main bottleneck", "Here's what changes at 10×", "My design is perfect", "Here's how I'd monitor it"], 2, "There's always something to improve; acknowledging it shows judgment."],
    ["Why ask for feedback early in step 2?", ["To fill time", "Interviewers act as teammates and can steer you before you invest in the wrong direction", "It's required by law", "To avoid estimation"], 1, "Early buy-in saves you from deep-diving into something they don't care about."],
    ["You're stuck. Best move?", ["Stay silent until it clicks", "Change the topic", "Explain where you're stuck and ask for a hint", "End the interview"], 2, "Communicating keeps you collaborative and moving."],
    ["Is there one correct design?", ["Yes, the one the company uses", "No: a good answer fits the stated requirements and trade-offs", "Yes, always microservices", "Yes, always a single server"], 1, "A startup and a giant need different designs; context decides."]
  ]);
})();
