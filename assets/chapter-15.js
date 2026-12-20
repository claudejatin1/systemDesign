// Chapter 15 interactivity: cloud file storage labs.
(() => {
  const CH = "ch15";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const fmt = n => Math.round(n).toLocaleString();
  const bytes = b => { const U = ["B", "KB", "MB", "GB", "TB", "PB", "EB"]; let i = 0; while (b >= 1000 && i < U.length - 1) { b /= 1000; i++; } return +b.toPrecision(3) + " " + U[i]; };
  SD.initChapter(CH);

  /* ---------- Lesson 1 ---------- */
  (() => {
    const upd = () => {
      const U = +$("#scU").value * 1e6, G = +$("#scG").value * 1e9, D = +$("#scD").value * 1e6, F = +$("#scF").value;
      $("#scUV").textContent = U / 1e6 + " M"; $("#scGV").textContent = G / 1e9 + " GB"; $("#scDV").textContent = D / 1e6 + " M"; $("#scFV").textContent = F;
      const qps = D * F / 86400;
      $("#scWork").innerHTML = `Space promised = ${U / 1e6} M × ${G / 1e9} GB = <span class="r">${bytes(U * G)}</span><br>Upload QPS = ${D / 1e6} M × ${F} ÷ 86,400 ≈ <span class="r">${fmt(qps)}/s</span>, peak ≈ <span class="r">${fmt(qps * 2)}/s</span><br>(Real usage is far below the promise: most people fill a fraction of their quota.)`;
    };
    $$("#s1 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Lesson 3: delta sync ---------- */
  (() => {
    let n = 10, changed = new Set(); const box = $("#bkBox");
    const draw = (up = new Set()) => { box.innerHTML = [...Array(n)].map((_, i) => `<i class="${up.has(i) ? "up" : changed.has(i) ? "chg" : ""}">${String.fromCharCode(97 + (i % 26))}${i}</i>`).join(""); };
    $("#bkEdit").onclick = () => { changed.add(Math.floor(Math.random() * n)); draw(); };
    $("#bkAppend").onclick = () => { n++; changed.add(n - 1); draw(); };
    $("#bkBig").onclick = () => { for (let i = 0; i < n / 2; i++) changed.add(Math.floor(n / 4) + i); draw(); };
    $("#bkSync").onclick = async () => {
      const delta = $("#bkDelta").checked;
      const list = delta ? [...changed] : [...Array(n).keys()];
      if (!list.length) return;
      const up = new Set();
      for (const i of list.sort((a, b) => a - b)) { up.add(i); draw(up); await sleep(90); }
      const mb = list.length * 4, full = n * 4;
      $("#bkUp").textContent = mb; $("#bkSave").textContent = Math.round((1 - mb / full) * 100) + "%";
      changed = new Set(); await sleep(500); draw();
    };
    draw();
  })();

  /* ---------- Lesson 4: conflicts ---------- */
  (() => {
    const BASE = "Team lunch on Friday at 1pm.";
    let server = { text: BASE, v: 1 }, base = { A: 1, B: 1 };
    const save = who => {
      const text = $("#cf" + who).value;
      if (base[who] === server.v) {
        server = { text, v: server.v + 1 }; base[who] = server.v;
        $("#cfNote").innerHTML = `✅ ${who === "A" ? "Alex" : "Bea"}'s save reached the server first. It's now <b>version ${server.v}</b>.`;
      } else {
        $("#cfNote").innerHTML = `⚠️ <b>Conflict.</b> ${who === "A" ? "Alex" : "Bea"} edited version ${base[who]}, but the server already has version ${server.v}.<br>Server copy: “${server.text}”<br>Your copy: “${text}”<br>The client keeps both, e.g. saving yours as <code>lunch (conflicted copy).txt</code>, and the user merges or picks one. <button class="btn" id="cfMerge">Merge both</button>`;
        $("#cfMerge").onclick = () => { const merged = server.text + "\n" + text; server = { text: merged, v: server.v + 1 }; base.A = base.B = server.v; $("#cfA").value = $("#cfB").value = merged; $("#cfNote").innerHTML = `🔀 Merged into <b>version ${server.v}</b>; both devices are in sync.`; };
      }
    };
    $("#cfSaveA").onclick = () => save("A"); $("#cfSaveB").onclick = () => save("B");
    $("#cfReset").onclick = () => { server = { text: BASE, v: 1 }; base = { A: 1, B: 1 }; $("#cfA").value = $("#cfB").value = BASE; $("#cfNote").textContent = "Change both notes, then save them one after the other."; };
  })();

  /* ---------- Lesson 5: flow ---------- */
  (() => {
    const S = [
      ["💻 Client 1", "You save <code>budget.xlsx</code> on your laptop. Two requests start in parallel: metadata and content."],
      ["🧾 API servers", "The <b>metadata</b> request reaches the API servers, which add the new file version to the metadata DB with status <b>pending</b>."],
      ["🔔 Notification service", "The API servers tell the <b>notification service</b> that a file is being added."],
      ["🧱 Block servers", "Meanwhile the <b>content</b> goes to block servers: split into blocks, compressed, encrypted, and uploaded to cloud storage."],
      ["☁️ Cloud storage", "When the upload completes, cloud storage triggers a callback to the API servers."],
      ["✅ Status: uploaded", "The API servers change the file's status to <b>uploaded</b> in the metadata DB."],
      ["📣 Notify devices", "The notification service answers the open <b>long-poll</b> requests of your other devices: “budget.xlsx changed”."],
      ["📱 Client 2", "Your phone fetches the new metadata, sees which block hashes it lacks, and downloads only those from the block servers. It then rebuilds the file."]
    ];
    let i = 0; const pipe = $("#flPipe");
    pipe.innerHTML = S.map((s, k) => `<span>${s[0]}</span>${k < S.length - 1 ? "<i>→</i>" : ""}`).join("");
    const draw = () => { $$("span", pipe).forEach((e, k) => { e.classList.toggle("on", k === i); e.classList.toggle("done", k < i); }); $("#flNote").innerHTML = `<b>Step ${i + 1}/${S.length}.</b> ${S[i][1]}`; };
    $("#flNext").onclick = () => { i = (i + 1) % S.length; draw(); };
    $("#flPrev").onclick = () => { i = (i - 1 + S.length) % S.length; draw(); };
    draw();
  })();

  /* ---------- Lesson 6: storage savings ---------- */
  (() => {
    const upd = () => {
      const dd = $("#svDedupe").checked, cap = $("#svCap").checked, cold = $("#svCold").checked;
      const versions = 60, fileGB = 0.5, changeShare = 0.1, files = 40;
      let kept = cap ? Math.min(10, versions) : versions;
      let perFile = dd ? fileGB + (kept - 1) * fileGB * changeShare : kept * fileGB;
      let total = perFile * files;
      if (dd) total *= 0.85;
      const hot = cold ? total * 0.3 : total, coldGB = cold ? total * 0.7 : 0;
      const cost = hot * 0.023 + coldGB * 0.004;
      const full = versions * fileGB * files, fullCost = full * 0.023;
      const bar = (l, v, c) => `<div class="hostrow"><span>${l}</span><div class="b"><i style="width:${v / full * 100}%;background:${c}"></i></div><span>${fmt(v)} GB</span></div>`;
      $("#svBars").innerHTML = bar("Keep everything", full, "var(--muted)") + bar("Hot storage", hot, "var(--accent)") + (cold ? bar("Cold archive", coldGB, "var(--good)") : "");
      $("#svWork").innerHTML = `Monthly bill ≈ <span class="r">$${cost.toFixed(2)}</span> vs $${fullCost.toFixed(2)} keeping everything hot (<span class="r">${Math.round((1 - cost / fullCost) * 100)}% less</span>)<br>Assumes 40 files × 60 versions × 0.5 GB, each edit changing ~10% of blocks.`;
    };
    $$("#s6 input").forEach(i => i.onchange = upd); upd();
  })();

  /* ---------- Lesson 7: failures ---------- */
  (() => {
    const C = [
      ["Load balancer", "The standby load balancer stopped receiving heartbeats, took over the virtual IP and kept routing. Users notice nothing."],
      ["Block server", "Its half-finished block uploads are picked up by other block servers. The client may retry a few blocks."],
      ["Cloud storage (region A)", "Blocks are replicated in region B, so reads and writes switch there."],
      ["API server", "API servers are stateless: the load balancer just stops sending it traffic."],
      ["Metadata cache", "Another cache replica serves reads while a new node is brought up and warmed."],
      ["Metadata DB primary", "A replica is promoted to primary; a new replica is added to replace it."],
      ["Notification server", "Every long-poll connection on it drops. Clients reconnect to other servers, which takes a while when it's millions of connections."],
      ["Offline backup queue", "The queue is replicated; consumers re-subscribe to the backup copy."]
    ];
    const down = new Set(); const box = $("#fxSrv");
    const draw = () => {
      box.innerHTML = C.map(([n], i) => `<div class="srv ${down.has(i) ? "down" : ""}" data-i="${i}"><b>${n}</b><br><small>${down.has(i) ? "failed → recovered" : "healthy"}</small></div>`).join("");
      $$(".srv", box).forEach(e => e.onclick = () => { const i = +e.dataset.i; down.has(i) ? down.delete(i) : down.add(i); $("#fxNote").innerHTML = down.has(i) ? `<b>${C[i][0]} failed.</b> ${C[i][1]}` : `${C[i][0]} is back.`; draw(); });
    };
    draw();
  })();

  SD.flashcards([
    ["Block", "Piece of a file (~4 MB) identified by a hash; a file is a list of block hashes."],
    ["Block servers", "Split files into blocks, compress, encrypt, and upload to cloud storage."],
    ["Delta sync", "Upload only blocks that changed."],
    ["Resumable upload", "Large uploads can continue after an interruption."],
    ["Why a relational DB for metadata?", "Strong consistency and ACID transactions built in."],
    ["Sync conflict", "First version processed wins; later one is shown to the user to merge or choose."],
    ["Notification service", "Uses long polling to tell clients when files change."],
    ["Offline backup queue", "Holds changes for offline clients until they reconnect."],
    ["Block dedupe", "Same hash → same block: store it once."],
    ["Version limits", "Cap versions and prefer valuable ones to save space."],
    ["Cold storage", "Move rarely-touched data to cheap archive tiers (e.g. S3 Glacier)."],
    ["Pending vs uploaded", "File status while content is uploading, flipped by storage callback."],
    ["Client-direct upload trade-off", "Faster, but logic in every client and easier to tamper with."]
  ]);

  SD.quiz(CH, [
    ["What does delta sync upload?", ["The whole file", "Only changed blocks", "Only metadata", "Thumbnails"], 1, "Saves bandwidth and time."],
    ["What identifies a block?", ["Filename", "A hash of its content", "Upload time", "User ID"], 1, "Same content → same hash."],
    ["Why a relational DB for metadata?", ["Cheapest", "Strong consistency via ACID transactions", "Stores blobs best", "No schema"], 1, "Everyone must see the same state."],
    ["Two users save the same file. Who wins?", ["Random", "The first version the server processes", "The bigger file", "Nobody"], 1, "The other gets a conflict to resolve."],
    ["How do other devices learn about a change?", ["They poll every hour", "Long polling to the notification service", "Email", "SMS"], 1, "Held requests are answered on change."],
    ["Where do block servers put blocks?", ["Metadata DB", "Cloud object storage", "The client cache", "Load balancer"], 1, "Replicated across regions."],
    ["Which saves the most storage for identical content?", ["Compression only", "Block-level deduplication", "Bigger disks", "More replicas"], 1, "Store identical blocks once."],
    ["What happens to old, untouched files?", ["Deleted", "Moved to cold storage", "Duplicated", "Sent to CDN"], 1, "Much cheaper per GB."],
    ["Why is a notification server failure painful?", ["Data is lost", "Many long-poll clients must reconnect", "Files are corrupted", "Metadata DB stops"], 1, "Reconnecting millions takes time."],
    ["Downside of uploading directly from client to storage?", ["Slower", "Chunking/encryption logic in every client, easier to tamper", "Impossible", "No compression"], 1, "Block servers centralise it."]
  ]);
})();
