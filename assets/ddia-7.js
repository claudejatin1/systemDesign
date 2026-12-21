// DDIA 7: transactions.
(() => {
  const { $, log, sleep, toggleGroup, drill } = DK;
  SD.initChapter("ddia-7");

  /* ---------- Read committed vs snapshot ---------- */
  (() => {
    let si = false, busy = false;
    toggleGroup([$("#snRc"), $("#snSi")], b => si = b.id === "snSi");
    $("#snRun").onclick = async () => {
      if (busy) return; busy = true; const lg = $("#snLog"); lg.innerHTML = "";
      const steps = [
        ["Start: savings = ₹500, current = ₹500 (total ₹1,000)", ""],
        ["📊 Reader starts a report transaction" + (si ? " (snapshot taken now)" : ""), ""],
        ["📊 Reader reads savings → ₹500", ""],
        ["💸 Transfer transaction: savings −100, current +100, COMMIT", "hit"],
        [si ? "📊 Reader reads current → ₹500 (from its snapshot)" : "📊 Reader reads current → ₹600 (latest committed value)", si ? "hit" : "miss"],
        [si ? "📊 Report total: ₹1,000 ✅ consistent" : "📊 Report total: ₹1,100 ❌ money appeared from nowhere (read skew)", si ? "hit" : "miss"]
      ];
      for (const [t, c] of steps) { log(lg, t, c); await sleep(500); }
      $("#snNote").innerHTML = si ? "MVCC kept the old version of <code>current</code> visible to the reader, whose snapshot predates the transfer." : "Read committed only promises you won't see <i>uncommitted</i> data. Reading before and after another commit within one transaction can show an inconsistent picture.";
      busy = false;
    };
  })();

  /* ---------- Lost updates ---------- */
  (() => {
    let mode = "naive";
    toggleGroup([$("#luNaive"), $("#luAtomic"), $("#luCas")], b => mode = { luNaive: "naive", luAtomic: "atomic", luCas: "cas" }[b.id]);
    $("#luRun").onclick = () => {
      let v = 0, retries = 0;
      const pending = Array.from({ length: 100 }, () => ({ read: null }));
      // simulate interleaving: random order of read/write steps
      const ops = []; pending.forEach((p, i) => { ops.push(["r", i]); ops.push(["w", i]); });
      ops.sort(() => Math.random() - .5);
      const done = new Set(), readDone = new Set();
      const queue = ops.filter(([t, i]) => { if (t === "r") { readDone.add(i); return true; } return true; });
      const order = []; const seenR = new Set();
      queue.forEach(op => { if (op[0] === "w" && !seenR.has(op[1])) order.push(["r", op[1]]), seenR.add(op[1]); if (op[0] === "r") { if (seenR.has(op[1])) return; seenR.add(op[1]); } order.push(op); });
      for (const [t, i] of order) {
        if (mode === "atomic") { if (t === "w") v++; continue; }
        if (t === "r") pending[i].read = v;
        else if (mode === "naive") v = pending[i].read + 1;
        else { while (pending[i].read !== v) { retries++; pending[i].read = v; } v = pending[i].read + 1; }
      }
      $("#luGot").textContent = v; $("#luRetry").textContent = mode === "cas" ? retries : "–";
    };
  })();

  /* ---------- Write skew ---------- */
  (() => {
    let mode = "si", busy = false;
    toggleGroup([$("#wsSi"), $("#wsLock"), $("#wsSer")], b => mode = { wsSi: "si", wsLock: "lock", wsSer: "ser" }[b.id]);
    $("#wsRun").onclick = async () => {
      if (busy) return; busy = true; const lg = $("#wsLog"); lg.innerHTML = "";
      const S = {
        si: [["A: SELECT count(*) admins → 2 ✔ (≥ 2, safe to leave)", ""], ["B: SELECT count(*) admins → 2 ✔ (A hasn't committed)", ""], ["A: UPDATE Ana SET admin = false; COMMIT", ""], ["B: UPDATE Ben SET admin = false; COMMIT", ""], ["❌ Admins left: 0. Each transaction was valid alone; together they broke the rule.", "miss"]],
        lock: [["A: SELECT * FROM members WHERE admin FOR UPDATE → 2 rows, locked", ""], ["B: SELECT … FOR UPDATE → waits for A's locks ⏳", ""], ["A: UPDATE Ana SET admin = false; COMMIT (locks released)", ""], ["B: query runs now → 1 admin. Not safe to leave: ROLLBACK", "hit"], ["✅ Admins left: 1.", "hit"]],
        ser: [["A: reads admins → 2", ""], ["B: reads admins → 2", ""], ["A: removes Ana; COMMIT ✔", ""], ["B: removes Ben; COMMIT → database detects B's read is now stale → ABORT", "hit"], ["✅ Admins left: 1. B's app can retry and will see only 1 admin.", "hit"]]
      };
      for (const [t, c] of S[mode]) { log(lg, t, c); await sleep(550); }
      busy = false;
    };
  })();

  drill([
    { q: "Transaction T reads a row that another transaction updated but hasn't committed (and later rolls back).", a: "Dirty read", why: "Seeing uncommitted data." },
    { q: "Two transactions read a counter of 41, each adds 1 and writes 42.", a: "Lost update", why: "Read-modify-write cycles overwrote each other." },
    { q: "A backup taken over an hour contains some tables before and some after a big transfer.", a: "Read skew", why: "Parts of the data from different points in time." },
    { q: "Two users each check that a meeting room is free at 3 pm and each insert a booking.", a: "Write skew", why: "Same read, different writes, together violate “no double booking”. (Also a phantom: the check is about rows that don't exist yet.)" },
    { q: "Two transactions both update the same row before either commits; the second overwrites the first's uncommitted value.", a: "Dirty write", why: "Overwriting uncommitted data; row locks prevent it." },
    { q: "A user with ₹100 starts two purchases of ₹80 at the same time; both check the balance and both succeed.", a: "Write skew", why: "Each decision is valid alone; combined they overdraw." }
  ], ["Dirty read", "Dirty write", "Read skew", "Lost update", "Write skew"], { q: "#anQ", opts: "#anOpts", note: "#anNote", score: "#anScore", next: "#anNext" });

  SD.flashcards([
    ["Atomicity", "All-or-nothing: an aborted transaction leaves no partial writes."],
    ["Consistency (ACID)", "App invariants hold; largely the application's responsibility."],
    ["Isolation", "Concurrent transactions don't interfere; serializable is the strongest."],
    ["Durability", "Committed data survives crashes (disk and/or replication)."],
    ["Dirty read", "Reading another transaction's uncommitted write."],
    ["Read committed", "No dirty reads or dirty writes."],
    ["Read skew", "Seeing data from different points in time within one transaction."],
    ["Snapshot isolation", "Each transaction reads a consistent snapshot; implemented with MVCC."],
    ["Lost update", "Concurrent read-modify-write cycles clobber each other."],
    ["Write skew", "Two transactions read the same data and update different rows, jointly breaking a rule."],
    ["Phantom", "A write changes the result of another transaction's search query."],
    ["Materialising conflicts", "Create lockable rows (e.g. one per time slot) so phantoms become row locks."],
    ["2PL", "Shared/exclusive locks held until commit; correct but slow."],
    ["SSI", "Optimistic serializable isolation: abort transactions whose reads went stale."]
  ]);
  SD.quiz("ddia-7", [
    ["Atomicity is best described as…", ["Speed", "Abortability: all or nothing", "Durability", "Ordering"], 1, "No partial results."],
    ["Read committed prevents…", ["Write skew", "Dirty reads and dirty writes", "Phantoms", "Lost updates"], 1, "That's all."],
    ["Snapshot isolation is usually implemented with…", ["2PL", "MVCC", "Gossip", "Bloom filters"], 1, "Multiple versions per row."],
    ["Read skew breaks…", ["Inserts", "Long-running reads like backups and analytics", "Single-row updates", "Indexes"], 1, "Inconsistent snapshots."],
    ["Simplest fix for a like counter's lost updates?", ["Bigger server", "Atomic increment", "Caching", "Read committed"], 1, "UPDATE … SET n = n + 1."],
    ["Write skew can happen under…", ["Serializable", "Snapshot isolation", "Serial execution", "2PL"], 1, "SI doesn't prevent it."],
    ["A phantom is…", ["A deleted row", "A write that changes another transaction's search result", "A dirty read", "A stale cache"], 1, "No existing row to lock."],
    ["Actual serial execution works when…", ["Transactions are long and interactive", "Transactions are short and data fits in memory", "Data is on tape", "Always"], 1, "One thread, fast transactions."],
    ["2PL's main downside?", ["Incorrect", "Poor performance and deadlocks", "No durability", "Read skew"], 1, "Readers and writers block each other."],
    ["SSI aborts a transaction when…", ["It's slow", "A value it read was changed by a committed transaction", "Disk is full", "It deadlocks"], 1, "Optimistic check at commit."]
  ]);
})();
