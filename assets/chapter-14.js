// Chapter 14 interactivity: video platform labs.
(() => {
  const CH = "ch14";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const fmt = n => Math.round(n).toLocaleString();
  const bytes = b => { const U = ["B", "KB", "MB", "GB", "TB", "PB", "EB"]; let i = 0; while (b >= 1000 && i < U.length - 1) { b /= 1000; i++; } return +b.toPrecision(3) + " " + U[i]; };
  SD.initChapter(CH);

  /* ---------- Lesson 1: cost ---------- */
  (() => {
    const upd = () => {
      const U = +$("#ecU").value * 1e6, W = +$("#ecW").value, P = +$("#ecP").value / 100, S = +$("#ecS").value * 1e6, C = +$("#ecC").value;
      $("#ecUV").textContent = U / 1e6 + " M"; $("#ecWV").textContent = W; $("#ecPV").textContent = Math.round(P * 100) + "%"; $("#ecSV").textContent = S / 1e6 + " MB"; $("#ecCV").textContent = "$" + C.toFixed(3);
      const store = U * P * S, views = U * W, cdn = views * S / 1e9 * C;
      $("#ecWork").innerHTML = `New storage per day = ${U / 1e6} M × ${Math.round(P * 100)}% × ${S / 1e6} MB = <span class="r">${bytes(store)}</span> (before extra encodings)<br>Views per day = ${U / 1e6} M × ${W} = ${fmt(views)}<br>CDN cost per day ≈ ${fmt(views)} × ${S / 1e9} GB × $${C} = <span class="r">$${fmt(cdn)}</span><br>Per year ≈ <span class="r">$${(cdn * 365 / 1e6).toFixed(1)} million</span>`;
    };
    $$("#s1 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Lesson 2: upload stepper ---------- */
  (() => {
    const S = [
      ["📱 Client", "The creator picks a file. The client asks the API servers for a <b>pre-signed upload URL</b> and, at the same time, sends the <b>metadata</b> (title, description, size)."],
      ["🗄 Metadata DB + cache", "API servers save the metadata in the <b>metadata database</b> and cache. The video's status is “uploading”."],
      ["☁️ Original storage", "The file goes straight to <b>original storage</b>, a blob store such as Amazon S3, using the pre-signed URL."],
      ["⚙️ Transcoding servers", "<b>Transcoding servers</b> fetch the original and convert it into several formats and resolutions."],
      ["📦 Transcoded storage", "Outputs are saved in <b>transcoded storage</b> (another blob store)."],
      ["🌍 CDN", "Transcoded videos are distributed to the <b>CDN</b>, ready to stream close to viewers."],
      ["📬 Completion queue", "Transcoding puts a “done” event on the <b>completion queue</b>."],
      ["🧑‍🔧 Completion handler", "<b>Completion handler</b> workers pick it up and update the metadata DB and cache: status “ready”, plus the stream URLs."],
      ["✅ Done", "API servers tell the client that the video is live and can be watched."]
    ];
    let i = 0; const pipe = $("#upPipe");
    pipe.innerHTML = S.map((s, k) => `<span>${s[0]}</span>${k < S.length - 1 ? "<i>→</i>" : ""}`).join("");
    const draw = () => { $$("span", pipe).forEach((e, k) => { e.classList.toggle("on", k === i); e.classList.toggle("done", k < i); }); $("#upNote").innerHTML = `<b>Step ${i + 1}/${S.length}.</b> ${S[i][1]}`; };
    $("#upNext").onclick = () => { i = (i + 1) % S.length; draw(); };
    $("#upPrev").onclick = () => { i = (i - 1 + S.length) % S.length; draw(); };
    draw();
  })();

  /* ---------- Lesson 3: chunked upload ---------- */
  (() => {
    const box = $("#chBox"), f = $("#chF"); let busy = false;
    box.innerHTML = "<i></i>".repeat(10);
    const upd = () => $("#chFV").textContent = f.value + "%"; f.oninput = upd; upd();
    $("#chRun").onclick = async () => {
      if (busy) return; busy = true;
      const cells = $$("i", box); cells.forEach(c => c.className = "");
      const chunked = $("#chOn").checked, p = +f.value / 100;
      let sent = 0, t = 0;
      if (chunked) {
        const todo = [...Array(10).keys()]; const done = new Set();
        while (done.size < 10) {
          const batch = todo.filter(k => !done.has(k)).slice(0, 3);
          batch.forEach(k => cells[k].className = "go"); await sleep(260); t += 10;
          batch.forEach(k => { sent += 100; if (Math.random() < p) cells[k].className = "fail"; else { cells[k].className = "up"; done.add(k); } });
          await sleep(160);
        }
        $("#chNote").innerHTML = `Three chunks upload at a time. Failed chunks (red) are simply retried, so <b>${fmt(sent - 1000)} MB</b> was re-sent instead of the whole file.`;
      } else {
        let tries = 0;
        while (true) {
          tries++; cells.forEach(c => c.className = "");
          let failed = false;
          for (let k = 0; k < 10; k++) {
            cells[k].className = "go"; await sleep(70); t += 10; sent += 100;
            if (Math.random() < p) { cells[k].className = "fail"; failed = true; break; }
            cells[k].className = "up";
          }
          if (!failed || tries >= 6) break;
          await sleep(250);
        }
        $("#chNote").innerHTML = `One big upload: every drop restarts from zero. ${tries} attempt${tries > 1 ? "s" : ""}, <b>${fmt(sent - 1000)} MB</b> wasted.${tries >= 6 ? " Gave up after 6 tries." : ""}`;
      }
      $("#chSent").textContent = fmt(sent); $("#chTime").textContent = Math.round(chunked ? t / 3 : t) + " s";
      busy = false;
    };
  })();

  /* ---------- Lesson 4: adaptive bitrate ---------- */
  (() => {
    const R = [[0.4, "240p"], [1, "360p"], [2.5, "480p"], [5, "720p"], [8, "1080p"], [16, "1440p"], [20, "4K"]];
    let buf = 10, q = 3, dip = 0;
    const b = $("#abB"); const upd = () => $("#abBV").textContent = (+b.value).toFixed(1) + " Mbps"; b.oninput = upd; upd();
    $("#abDip").onclick = () => dip = 12;
    setInterval(() => {
      if (!document.body.contains(b)) return;
      let bw = +b.value; if (dip > 0) { bw = 0.3; dip--; }
      if ($("#abAuto").checked) {
        let best = 0; R.forEach(([r], k) => { if (r <= bw * 0.8) best = k; });
        if (buf < 4) best = Math.min(best, Math.max(0, q - 1));
        q = best;
      }
      const need = R[q][0];
      buf = Math.max(0, Math.min(30, buf + bw / need * 0.5 - 0.5));
      const stall = buf <= 0.01;
      $("#abBuf").style.width = buf / 30 * 100 + "%";
      $("#abScr").style.filter = `blur(${Math.max(0, 3 - q) * 1.4}px)`;
      $("#abScr").textContent = stall ? "⏳ buffering…" : "▶ " + R[q][1];
      $("#abStat").textContent = `bandwidth ${bw.toFixed(1)} Mbps · playing ${R[q][1]} (${R[q][0]} Mbps) · buffer ${buf.toFixed(1)} s${$("#abAuto").checked ? "" : " · fixed quality"}`;
    }, 300);
    $("#abAuto").onchange = () => { if (!$("#abAuto").checked) q = 5; };
  })();

  /* ---------- Lesson 5: DAG ---------- */
  (() => {
    let par = false, busy = false;
    const tasks = () => {
      const T = [["inspect", "🔍 Inspect quality", 2, []], ["split", "✂️ Split video/audio/meta", 1, ["inspect"]], ["v360", "🎞 Encode 360p", 3, ["split"]], ["v720", "🎞 Encode 720p", 5, ["split"]], ["v1080", "🎞 Encode 1080p", 7, ["split"]], ["thumb", "🖼 Thumbnail", 1, ["split"]], ["audio", "🔊 Encode audio", 2, ["split"]], ["meta", "🏷 Inspect metadata", 1, ["split"]], ["merge", "📦 Assemble outputs", 1, ["v360", "v720", "v1080", "thumb", "audio", "meta"]]];
      if ($("#dgWm").checked) { T.splice(5, 0, ["wm", "💧 Watermark", 2, ["split"]]); T[T.length - 1][3].push("wm"); }
      return T;
    };
    const draw = T => $("#dgBox").innerHTML = T.map(([id, l, d]) => `<div id="dg-${id}">${l}<br><small class="readout">${d} min</small><i></i></div>`).join("");
    draw(tasks()); $("#dgWm").onchange = () => draw(tasks());
    const set = p => { par = p; $("#dgSeq").classList.toggle("on", !p); $("#dgPar").classList.toggle("on", p); };
    $("#dgSeq").onclick = () => set(false); $("#dgPar").onclick = () => set(true);
    $("#dgRun").onclick = async () => {
      if (busy) return; busy = true; const T = tasks(); draw(T);
      const done = new Map(); let clock = 0; const SCALE = 110;
      const run = async ([id, , d]) => { const el = $("#dg-" + id + " i"); el.style.transition = `width ${d * SCALE}ms linear`; el.style.width = "100%"; await sleep(d * SCALE); el.parentElement.classList.add("ok"); };
      if (!par) { for (const t of T) { await run(t); clock += t[2]; } }
      else {
        const finish = {};
        const order = T.slice();
        for (const t of order) finish[t[0]] = Math.max(0, ...t[3].map(x => finish[x])) + t[2];
        clock = Math.max(...Object.values(finish));
        await Promise.all(T.map(async t => { const start = Math.max(0, ...t[3].map(x => finish[x])); await sleep(start * SCALE); await run(t); }));
      }
      $("#dgNote").innerHTML = `${par ? "Parallel" : "Sequential"} run took <b>${clock} minutes</b>. ${par ? "Only the longest chain (inspect → split → 1080p → assemble) matters, because independent tasks overlap." : "Every task waits for the one before, even when it doesn't depend on it."}`;
      busy = false;
    };
  })();

  /* ---------- Lesson 7: long tail ---------- */
  (() => {
    const N = 100, views = [...Array(N)].map((_, i) => 1 / Math.pow(i + 1, 1.1));
    const tot = views.reduce((a, b) => a + b, 0);
    const upd = () => {
      const p = +$("#ltP").value, r = +$("#ltR").value / 100;
      $("#ltPV").textContent = p + "%"; $("#ltRV").textContent = Math.round(r * 100) + "%";
      const k = Math.round(N * p / 100);
      const onCdn = views.slice(0, k).reduce((a, b) => a + b, 0) / tot;
      const base = 1000; // $k per day if everything on CDN
      const cost = base * onCdn + base * (1 - onCdn) * r + (k < N ? 40 : 0);
      const svg = $("#ltSvg"); svg.innerHTML = "";
      views.forEach((v, i) => svgEl("rect", { x: 20 + i * 6.6, y: 160 - v / views[0] * 140, width: 5.4, height: v / views[0] * 140, rx: 1.5, fill: i < k ? "var(--accent)" : "var(--muted)", opacity: i < k ? 1 : .5 }, svg));
      svgEl("text", { x: 24, y: 176, "font-size": 11, fill: "var(--muted)" }, svg).textContent = "most popular →→→ long tail";
      $("#ltWork").innerHTML = `Videos on the CDN: <span class="r">${p}%</span>, serving <span class="r">${(onCdn * 100).toFixed(0)}% of views</span><br>Daily bill ≈ CDN $${fmt(base * onCdn)}K + own servers $${fmt(base * (1 - onCdn) * r + (k < N ? 40 : 0))}K = <span class="r">$${fmt(cost)}K</span> (vs $${base}K with everything on the CDN)`;
    };
    $$("#s7 input").forEach(i => i.oninput = upd); upd();
  })();

  SD.flashcards([
    ["Three main parts", "Clients, a CDN for video files, API servers for everything else."],
    ["Pre-signed URL", "Time-limited signed URL so clients upload straight to blob storage, securely."],
    ["Chunked upload", "Split the file; upload chunks in parallel; retry or resume only failed chunks."],
    ["Completion queue + handler", "Transcoding emits 'done' events; handlers update metadata DB and cache."],
    ["Streaming protocols", "MPEG-DASH, Apple HLS, Microsoft Smooth Streaming, Adobe HDS."],
    ["Adaptive bitrate", "Player switches quality per segment based on measured bandwidth."],
    ["Container vs codec", "Container (.mp4) wraps streams + metadata; codec (H.264, VP9) compresses."],
    ["Transcoding DAG", "Tasks as a directed acyclic graph so independent ones run in parallel."],
    ["GOP", "Group of pictures: an independently playable chunk, enabling parallel processing."],
    ["Resource manager", "Task queue + worker queue + running queue: assigns tasks to workers."],
    ["Content protection", "DRM, AES encryption, visual watermarking."],
    ["Recoverable vs not", "Retry failed tasks; stop and report on e.g. corrupt input."],
    ["Long-tail saving", "CDN only for popular videos; own servers and fewer encodings for the rest."]
  ]);

  SD.quiz(CH, [
    ["What streams video to viewers?", ["API servers", "The CDN", "The metadata DB", "Transcoding servers"], 1, "Edges close to viewers."],
    ["Why use a pre-signed URL for uploads?", ["Smaller videos", "Clients upload straight to storage, and only with permission", "Better codecs", "Faster transcoding"], 1, "Secure and offloads our servers."],
    ["Main benefit of chunked uploads?", ["Better quality", "Parallel transfer and resuming after failures", "No storage needed", "Skips transcoding"], 1, "Only failed chunks are retried."],
    ["What does adaptive bitrate do?", ["Compresses audio only", "Picks segment quality based on current bandwidth", "Encrypts video", "Uploads faster"], 1, "Avoids stalls on slow networks."],
    ["Which is a codec?", [".mp4", "H.264", "HLS", "CDN"], 1, ".mp4 is a container, HLS is a protocol."],
    ["Why model transcoding as a DAG?", ["It's required by HLS", "Flexible pipelines with independent tasks running in parallel", "To save metadata", "To avoid CDNs"], 1, "Different creators, different tasks."],
    ["What updates the metadata DB when transcoding finishes?", ["The client", "Completion handler reading the completion queue", "CDN", "DRM"], 1, "Asynchronous and decoupled."],
    ["A transcoding task fails once. What happens?", ["Delete the video", "Retry it (recoverable error)", "Ban the user", "Serve the original"], 1, "Retry a few times before giving up."],
    ["Biggest cost driver?", ["CPU for APIs", "CDN bandwidth for streaming", "Metadata DB", "DNS"], 1, "Video bytes add up fast."],
    ["Good way to cut CDN cost?", ["Serve everything from CDN", "Serve only popular videos from the CDN", "Stop encoding", "Disable streaming"], 1, "The long tail goes elsewhere."]
  ]);
})();
