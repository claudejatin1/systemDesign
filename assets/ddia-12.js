// DDIA 12: the future of data systems.
(() => {
  const { $, $$, log } = DK;
  SD.initChapter("ddia-12");

  /* ---------- Idempotent request IDs ---------- */
  (() => {
    let charged = 0, reqs = 0, seen = new Set(), lastId = null, n = 0;
    const lg = $("#idLog");
    const draw = () => { $("#idCharged").textContent = "₹" + charged; $("#idReq").textContent = reqs; };
    const send = (id, why) => {
      reqs++;
      if ($("#idOn").checked && seen.has(id)) { log(lg, `↩︎ ${why}: request ${id} already processed → return the original result, charge nothing`, "hit"); return draw(); }
      seen.add(id); charged += 499; log(lg, `💳 ${why}: request ${id} → charged ₹499`, charged > 499 ? "miss" : ""); draw();
    };
    $("#idTap").onclick = () => { if (!$("#idOn").checked || !lastId) lastId = "req-" + (++n); send($("#idOn").checked ? lastId : "req-" + (++n), "Tap"); };
    $("#idRetry").onclick = () => { if (!lastId) lastId = "req-" + (++n); send($("#idOn").checked ? lastId : "req-" + (++n), "Retry after timeout"); };
    $("#idReset").onclick = () => { charged = 0; reqs = 0; seen = new Set(); lastId = null; lg.innerHTML = ""; draw(); };
    draw();
  })();

  /* ---------- Ethics checklist ---------- */
  (() => {
    const Q = [
      ["Do we collect only the data this feature actually needs?", "Data minimisation"],
      ["Could users explain, in their own words, what we collect and why?", "Meaningful consent"],
      ["Is there a retention period after which the data is deleted?", "Deletion"],
      ["Have we checked whether training data reflects past bias against some groups?", "Bias"],
      ["Can a person see, contest and correct an automated decision about them?", "Recourse"],
      ["Would we be comfortable if this data leaked or the company were sold?", "Data as liability"],
      ["Can users opt out without losing the core service?", "Real choice"]
    ];
    const box = $("#ethList");
    box.innerHTML = Q.map(([q, t], i) => `<label><input type="checkbox" data-i="${i}"> <span>${q} <span class="tag">${t}</span></span></label>`).join("");
    const upd = () => {
      const yes = $$("input", box).filter(c => c.checked).length;
      $("#ethNote").innerHTML = yes === Q.length ? "✅ Every question answered yes. Revisit them whenever the feature changes." : `${yes}/${Q.length} answered yes. The unchecked ones are the conversations to have before shipping.`;
    };
    $$("input", box).forEach(c => c.onchange = upd); upd();
  })();

  SD.flashcards([
    ["System of record", "The authoritative source; other systems derive from it."],
    ["Derived data", "Caches, indexes, views, aggregates: recomputable from the source."],
    ["Lambda architecture", "Batch and stream systems run in parallel and merged; now often replaced by unified engines."],
    ["Unbundling the database", "Log plus independent derived views, like database internals across an org."],
    ["Federated vs unbundled", "Unify reads across systems vs synchronise writes via a log."],
    ["Dataflow application", "State changes flow through functions into derived state, like a spreadsheet."],
    ["End-to-end argument", "Some guarantees (e.g. dedup) can only be enforced at the endpoints."],
    ["Request ID dedupe", "Client-generated unique ID makes retries safe."],
    ["Timeliness vs integrity", "Up-to-date (fixable by waiting) vs uncorrupted (permanent if violated)."],
    ["Trust, but verify", "Continuously audit derived data against its source."],
    ["Data minimisation", "Collect and keep only what's needed."]
  ]);
  SD.quiz("ddia-12", [
    ["Best way to keep a search index in sync with a database?", ["Dual writes from the app", "Derive it from the database's change log", "Nightly manual copy", "Never"], 1, "One ordered source."],
    ["Batch processing is especially good for…", ["Sub-second freshness", "Reprocessing historical data", "Locks", "Leader election"], 1, "Rebuild views from history."],
    ["Unbundling the database means…", ["Removing indexes", "Composing a log and many derived views across systems", "Using one database for everything", "Dropping transactions"], 1, "Database inside out."],
    ["What makes a double-tapped payment safe end to end?", ["Bigger servers", "A unique request ID deduplicated by the server", "Read committed", "Caching"], 1, "Idempotence at the endpoints."],
    ["Which is worse to violate?", ["Timeliness", "Integrity", "Latency", "Throughput"], 1, "Corruption is permanent."],
    ["Uniqueness constraints in a log-based system can be enforced by…", ["Random routing", "Routing all requests for a value to one partition, processed in order", "Clocks", "Caching"], 1, "Serial per value."],
    ["'Trust, but verify' recommends…", ["Never testing", "Continuous auditing of data integrity", "Disabling logs", "Only manual checks"], 1, "Bugs happen."],
    ["Predictive models trained on biased history can…", ["Remove bias", "Encode and amplify that bias", "Never matter", "Only affect ads"], 1, "Looks objective, isn't."],
    ["Data minimisation means…", ["Compressing data", "Collecting only what's needed and deleting it when no longer needed", "Smaller schemas", "Sampling logs"], 1, "Less to leak or misuse."],
    ["Why is stored personal data a liability?", ["It's slow", "It can leak, be misused or be demanded later", "It's cheap", "It's immutable"], 1, "Risk outlives intent."]
  ]);
})();
