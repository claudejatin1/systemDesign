// Chapter 7 interactivity: unique ID generators.
(() => {
  const CH = "ch7";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  SD.initChapter(CH);
  const SEG = [["sign", 1, "#64748b"], ["timestamp", 41, "#6366f1"], ["datacenter", 5, "#10a36b"], ["machine", 5, "#c98a07"], ["sequence", 12, "#d9443b"]];
  const EPOCH = 1704067200000n; // our custom epoch: 2024-01-01T00:00:00Z

  /* ---------- Lesson 1 ---------- */
  (() => {
    let down = false;
    const upd = () => {
      const r = +$("#aiR").value, cap = 8000; $("#aiRV").textContent = r.toLocaleString();
      const ok = down ? 0 : Math.min(r, cap);
      $("#aiOk").textContent = ok.toLocaleString(); $("#aiFail").textContent = (r - ok).toLocaleString();
      $("#aiNote").innerHTML = down ? "💥 The only database is down, so <b>nothing</b> in the system can create a record. Single point of failure." : r > cap ? `One primary can only hand out roughly ${cap.toLocaleString()} IDs/sec in this example (every ID is a locked write). Demand exceeds it, so requests queue up and fail.` : "Fine for now: one database keeps up. But we need 10,000+/sec and multiple data centers.";
      $("#aiKill").textContent = down ? "🔧 Restore DB" : "💥 Crash the DB";
    };
    $("#aiR").oninput = upd; $("#aiKill").onclick = () => { down = !down; upd(); }; upd();
  })();

  /* ---------- Lesson 2: multi-master ---------- */
  (() => {
    let k, servers, order;
    function reset() { k = +$("#mmK").value; servers = Array.from({ length: k }, (_, i) => ({ next: i + 1, ids: [] })); order = []; render(); $("#mmKV").textContent = k; }
    function render() {
      $("#mmBox").innerHTML = servers.map((s, i) => `<div class="pane"><b>DB ${i + 1}</b><br><small class="readout">start ${i + 1}, step ${s.step || k}</small><div class="mono" style="margin-top:6px">${s.ids.join(", ") || "–"}</div></div>`).join("");
    }
    $("#mmK").oninput = reset;
    $("#mmGen").onclick = () => {
      for (let i = 0; i < 12; i++) { const s = servers[Math.floor(Math.random() * servers.length)]; const id = s.next; s.next += s.step || k; s.ids.push(id); order.push(id); }
      render();
      const sorted = order.every((v, i) => !i || v > order[i - 1]);
      $("#mmNote").innerHTML = `Creation order: <span class="mono">${order.slice(-12).join(" → ")}</span><br>${sorted ? "Happens to be increasing this time." : "⚠️ <b>Not increasing with time.</b> A later ID can be smaller, because each server counts independently."}`;
    };
    $("#mmAdd").onclick = () => {
      if (servers.length >= 6) return;
      const newK = servers.length + 1;
      servers.push({ next: newK, ids: [], step: newK });
      const maxSeen = Math.max(0, ...order);
      const clash = servers.slice(0, -1).some(s => { for (let x = s.next; x < s.next + 40 * k; x += k) if (x % newK === newK % newK && x >= newK) return true; return false; });
      render();
      $("#mmNote").innerHTML = `Added DB ${newK} with step ${newK}, but the others still step by ${k}. ${clash ? "Their sequences will now <b>overlap</b> with the new server's (duplicate IDs!)." : ""} Every server must be reconfigured with a new k and fresh offsets above ${maxSeen}, which is painful in production.`;
    };
    reset();
  })();

  /* ---------- Lesson 3: UUID ---------- */
  (() => {
    const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); }));
    $("#uuGen").onclick = () => { for (let i = 0; i < 5; i++) { const d = document.createElement("div"); d.textContent = uuid(); $("#uuList").prepend(d); } };
    function risk() {
      const rate = Math.pow(10, +$("#uuRate").value), years = +$("#uuYears").value;
      $("#uuRateV").textContent = rate >= 1e9 ? rate / 1e9 + " billion" : rate >= 1e6 ? rate / 1e6 + " million" : rate.toLocaleString();
      $("#uuYearsV").textContent = years + " years";
      const n = rate * years * 365 * 86400, space = Math.pow(2, 122);
      const p = -Math.expm1(-(n * n) / (2 * space));
      $("#uuRisk").innerHTML = `That's ${n.toExponential(2)} UUIDs. Chance of at least one duplicate (birthday bound): <b>${p < 1e-12 ? p.toExponential(1) : (p * 100).toPrecision(3) + "%"}</b>. ${p < 0.01 ? "Collisions are not the problem with UUIDs; size and ordering are." : "At this extreme scale, collisions start to matter."}`;
    }
    ["uuRate", "uuYears"].forEach(id => $("#" + id).oninput = risk);
    $("#uuGen").click(); risk();
  })();

  /* ---------- Lesson 4: ticket server ---------- */
  (() => {
    let down = false, counters = [1, 2], running = false;
    const svg = $("#tkSvg");
    function draw(active = -1) {
      svg.innerHTML = "";
      const two = $("#tkTwo").checked;
      const ts = two ? [[520, 60], [520, 140]] : [[520, 100]];
      for (let i = 0; i < 4; i++) {
        const y = 25 + i * 50;
        ts.forEach(([tx, ty], j) => { if (two && (i % 2) !== j) return; svgEl("path", { d: `M150 ${y} L${tx - 70} ${ty}`, class: "edge" + (active === i ? "" : " dash") }, svg); });
        const g = svgEl("g", { class: "node" + (active === i ? " hot" : "") }, svg); svgEl("rect", { x: 30, y: y - 18, width: 120, height: 36, rx: 8 }, g); svgEl("text", { x: 90, y: y + 5, "text-anchor": "middle" }, g).textContent = `🖥 Web ${i + 1}`;
      }
      ts.forEach(([tx, ty], j) => {
        const g = svgEl("g", { class: "node" + (down && j === 0 ? " down" : " new") }, svg);
        svgEl("rect", { x: tx - 70, y: ty - 26, width: 160, height: 52, rx: 10 }, g);
        svgEl("text", { x: tx + 10, y: ty - 3, "text-anchor": "middle" }, g).textContent = `🎟 Ticket server${two ? (j ? " B" : " A") : ""}`;
        svgEl("text", { x: tx + 10, y: ty + 14, "text-anchor": "middle", class: "sub" }, g).textContent = down && j === 0 ? "DOWN" : `next = ${counters[j]}${two ? " (step 2)" : ""}`;
      });
    }
    $("#tkTwo").onchange = () => { counters = [1, 2]; draw(); $("#tkNote").textContent = $("#tkTwo").checked ? "Two servers: A hands out odd numbers, B even. More available, but IDs from A and B interleave out of time order." : "Single ticket server."; };
    $("#tkKill").onclick = () => { down = !down; $("#tkKill").textContent = down ? "🔧 Restore ticket server" : "💥 Ticket server down"; draw(); };
    $("#tkGo").onclick = async () => {
      if (running) return; running = true; const got = [];
      const two = $("#tkTwo").checked;
      for (let i = 0; i < 8; i++) {
        const w = i % 4, j = two ? w % 2 : 0;
        draw(w); await sleep(350);
        if (down && j === 0) got.push(`Web ${w + 1}: ❌ no ID`);
        else { got.push(`Web ${w + 1}: ${counters[j]}`); counters[j] += two ? 2 : 1; }
        draw(w); $("#tkNote").innerHTML = got.join(" · ");
      }
      draw(); running = false;
      if (down && !two) $("#tkNote").innerHTML += "<br>💥 With the only ticket server down, <b>no</b> web server can create anything.";
    };
    draw();
  })();

  /* ---------- Lesson 5/6: snowflake ---------- */
  let lastMs = -1n, seq = 0n;
  function snowflake(dc, m) {
    let now = BigInt(Date.now()) - EPOCH;
    if (now === lastMs) { seq = (seq + 1n) & 4095n; if (seq === 0n) { while (now <= lastMs) now = BigInt(Date.now()) - EPOCH; } }
    else seq = 0n;
    lastMs = now;
    return (now << 22n) | (BigInt(dc) << 17n) | (BigInt(m) << 12n) | seq;
  }
  function decode(id) {
    const ts = id >> 22n, dc = (id >> 17n) & 31n, m = (id >> 12n) & 31n, s = id & 4095n;
    return { ts, dc, m, s, date: new Date(Number(ts + EPOCH)) };
  }
  function renderBits(box, id, segs = SEG) {
    const bin = id.toString(2).padStart(64, "0");
    let i = 0;
    box.innerHTML = segs.map(([name, n, c]) => { const part = bin.slice(i, i + n); i += n; return [...part].map(b => `<span class="bit" style="background:${c}" title="${name}">${b}</span>`).join(""); }).join("");
  }
  (() => {
    const upd = () => { $("#sfDV").textContent = $("#sfD").value; $("#sfMV").textContent = $("#sfM").value; };
    ["sfD", "sfM"].forEach(id => $("#" + id).oninput = upd); upd();
    function emit(id) {
      const d = decode(id);
      renderBits($("#sfBits"), id);
      $("#sfOut").innerHTML = `ID = <b>${id}</b><br>timestamp = ${d.ts} ms since 2024-01-01 (${d.date.toISOString()})<br>datacenter = ${d.dc} · machine = ${d.m} · sequence = ${d.s}`;
      const row = document.createElement("div"); row.textContent = `${id}  (seq ${d.s})`; $("#sfList").prepend(row);
      $("#dcIn").value = id.toString(); $("#dcGo").click();
    }
    $("#sfOne").onclick = () => emit(snowflake(+$("#sfD").value, +$("#sfM").value));
    $("#sfBurst").onclick = () => { const ids = []; for (let i = 0; i < 6; i++) ids.push(snowflake(+$("#sfD").value, +$("#sfM").value)); ids.forEach(emit); };
    $("#dcGo").onclick = () => {
      let id; try { id = BigInt($("#dcIn").value.trim()); } catch { $("#dcOut").textContent = "That's not a valid integer."; return; }
      const d = decode(id);
      $("#dcOut").innerHTML = `Shift and mask the bits:<br><span class="mono">timestamp = id &gt;&gt; 22 = ${d.ts}</span> → ${d.date.toUTCString()}<br><span class="mono">datacenter = (id &gt;&gt; 17) &amp; 31 = ${d.dc}</span> · <span class="mono">machine = (id &gt;&gt; 12) &amp; 31 = ${d.m}</span> · <span class="mono">sequence = id &amp; 4095 = ${d.s}</span>`;
    };
    $("#sfOne").click();
    const ep = () => {
      const y = +$("#epY").value; $("#epYV").textContent = y;
      const end = new Date(Date.UTC(y, 0, 1) + (2 ** 41 - 1));
      const left = (end - Date.now()) / (365.25 * 86400e3);
      $("#epOut").innerHTML = `With an epoch of 1 Jan ${y}, the 41-bit timestamp overflows around <b>${end.getUTCFullYear()}</b>, about <b>${left.toFixed(0)} years</b> from today.${y === 1970 ? " Using the Unix epoch wastes over half the range already!" : ""}`;
    };
    $("#epY").oninput = ep; ep();
  })();

  /* ---------- Lesson 7: tuning ---------- */
  (() => {
    function upd() {
      let t = +$("#tbT").value, d = +$("#tbD").value, m = +$("#tbM").value;
      let s = 63 - t - d - m;
      $("#tbTV").textContent = t; $("#tbDV").textContent = d; $("#tbMV").textContent = m;
      if (s < 0) { $("#tbSeq").innerHTML = `<span style="color:var(--bad)">${s} (too many!)</span>`; return; }
      $("#tbSeq").textContent = s;
      const yrs = (2 ** t) / (365.25 * 86400e3);
      $("#tbLife").textContent = yrs >= 1 ? yrs.toFixed(1) + " years" : (yrs * 365).toFixed(0) + " days";
      $("#tbNodes").textContent = (2 ** (d + m)).toLocaleString();
      $("#tbRate").textContent = (2 ** s).toLocaleString();
      const bin = "0".repeat(64);
      renderBits($("#tbBits"), 0n, [["sign", 1, "#64748b"], ["timestamp", t, "#6366f1"], ["datacenter", d, "#10a36b"], ["machine", m, "#c98a07"], ["sequence", s, "#d9443b"]]);
      void bin;
    }
    ["tbT", "tbD", "tbM"].forEach(id => $("#" + id).oninput = upd); upd();
  })();

  SD.flashcards([
    ["Why not one auto-increment DB?", "Single point of failure and limited write throughput; hard across data centers."],
    ["Multi-master increment", "k servers each step by k from different offsets. Not time-ordered; changing k is painful."],
    ["UUID", "128-bit ID generated without coordination. Too big, not numeric, not time-ordered (v4)."],
    ["Ticket server", "One central DB hands out increasing numbers. Simple but a single point of failure."],
    ["Snowflake layout", "1 sign · 41 timestamp · 5 datacenter · 5 machine · 12 sequence = 64 bits."],
    ["Timestamp bits", "41 bits of milliseconds since a custom epoch ≈ 69.7 years; makes IDs sortable."],
    ["Custom epoch", "A recent start time subtracted from now, so the 41 bits last longer."],
    ["Sequence bits", "12 bits = 4,096 IDs per millisecond per machine; resets every millisecond."],
    ["Datacenter & machine IDs", "5 bits each: 32 data centers × 32 machines, fixed at startup."],
    ["Clock skew risk", "Machines may disagree on time; use NTP and refuse to generate if the clock moves backwards."],
    ["Section tuning", "Trade sequence bits for timestamp bits (or vice versa) to fit your traffic and lifespan."]
  ]);

  SD.quiz(CH, [
    ["Which requirement rules out UUIDs here?", ["Uniqueness", "IDs must fit in 64 bits and be numeric", "No coordination", "High throughput"], 1, "UUIDs are 128 bits and usually hex strings."],
    ["Multi-master with k=3: which IDs does server 2 generate?", ["1, 4, 7", "2, 5, 8", "3, 6, 9", "2, 4, 6"], 1, "Start at its offset (2) and step by k (3)."],
    ["The main weakness of a single ticket server is…", ["IDs aren't numeric", "It's a single point of failure", "IDs are 128-bit", "It needs NTP"], 1, "If it's down, no one can create IDs."],
    ["In Snowflake, which section makes IDs sortable by time?", ["Sequence", "Machine ID", "Timestamp (most significant bits)", "Sign bit"], 2, "The timestamp sits in the high bits, so later IDs are larger."],
    ["How long does a 41-bit millisecond timestamp last?", ["~7 years", "~35 years", "~69 years", "~690 years"], 2, "2^41 ms ≈ 69.7 years."],
    ["Why use a custom epoch instead of 1970?", ["It's required by law", "To maximize the remaining lifespan of the timestamp bits", "To make IDs random", "For security"], 1, "Counting from 1970 would waste ~55 of the ~70 years."],
    ["How many IDs can one machine create per millisecond with 12 sequence bits?", ["12", "1,024", "4,096", "65,536"], 2, "2^12 = 4,096."],
    ["Datacenter and machine bits are 5 each. Max machines in total?", ["10", "64", "1,024", "32"], 2, "2^10 = 1,024 (32 DCs × 32 machines)."],
    ["A machine's clock jumps backwards. Safest behaviour?", ["Keep generating", "Refuse to generate until the clock passes the last timestamp used", "Reset the sequence to 4095", "Switch to UUIDs forever"], 1, "Otherwise it could reissue IDs that already exist."],
    ["A low-traffic system must run 150 years. A sensible tweak?", ["More sequence bits", "Move bits from sequence to timestamp", "Remove the timestamp", "Use 128 bits"], 1, "Fewer IDs per ms are needed; a longer lifespan is."]
  ]);
})();
