// DDIA 1: reliability, scalability, maintainability.
(() => {
  const { $, $$, svgEl, fmt, drill } = DK;
  SD.initChapter("ddia-1");

  (() => {
    const upd = () => {
      const n = Math.round(10 ** +$("#mtN").value), y = +$("#mtY").value;
      $("#mtNV").textContent = fmt(n); $("#mtYV").textContent = y;
      const perDay = n / (y * 365);
      $("#mtWork").innerHTML = `Failures per day ≈ ${fmt(n)} disks ÷ (${y} years × 365) ≈ <span class="r">${perDay < 1 ? perDay.toFixed(2) : perDay.toFixed(1)}</span><br>That's roughly <span class="r">${perDay >= 1 ? "one every " + (24 / perDay).toFixed(1) + " hours" : "one every " + (1 / perDay).toFixed(1) + " days"}</span>.<br>${perDay >= 1 ? "At this size disk failure is routine, so software must expect it." : "Rare per day, but certain over a year: plan for it anyway."}`;
    };
    $$("#s2 input").forEach(i => i.oninput = upd); upd();
  })();

  (() => {
    let base = [];
    const sample = () => { const r = Math.random(); return r < 0.9 ? 20 + Math.random() * 60 : r < 0.99 ? 80 + Math.random() * 300 : 400 + Math.random() * 1600; };
    const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
    const draw = () => {
      if (!base.length) return;
      const f = +$("#pcF").value; $("#pcFV").textContent = f;
      const user = base.map(b => { let m = b; for (let k = 1; k < f; k++) m = Math.max(m, sample()); return m; }).sort((a, b) => a - b);
      const mean = user.reduce((a, b) => a + b, 0) / user.length;
      $("#pcMean").textContent = Math.round(mean) + " ms"; $("#pc50").textContent = Math.round(pct(user, .5)) + " ms"; $("#pc95").textContent = Math.round(pct(user, .95)) + " ms"; $("#pc99").textContent = Math.round(pct(user, .99)) + " ms";
      $("#pcSlow").textContent = Math.round(user.filter(x => x > 380).length / user.length * 100) + "%";
      const svg = $("#pcSvg"); svg.innerHTML = "";
      const bins = new Array(50).fill(0), max = 2000; user.forEach(v => bins[Math.min(49, Math.floor(v / max * 50))]++);
      const top = Math.max(...bins);
      bins.forEach((c, i) => svgEl("rect", { x: 10 + i * 13.6, y: 150 - c / top * 130, width: 11, height: c / top * 130, rx: 2, fill: "var(--accent)" }, svg));
      [[.5, "p50"], [.95, "p95"], [.99, "p99"]].forEach(([p, l]) => { const x = 10 + Math.min(1, pct(user, p) / max) * 680; svgEl("line", { x1: x, x2: x, y1: 10, y2: 150, stroke: "var(--bad)", "stroke-dasharray": "4 3" }, svg); svgEl("text", { x: x + 3, y: 20, "font-size": 11, fill: "var(--bad)" }, svg).textContent = l; });
      svgEl("text", { x: 10, y: 166, "font-size": 11, fill: "var(--muted)" }, svg).textContent = "0 ms";
      svgEl("text", { x: 640, y: 166, "font-size": 11, fill: "var(--muted)" }, svg).textContent = "2,000 ms";
    };
    $("#pcGen").onclick = () => { base = Array.from({ length: 1000 }, sample); draw(); };
    $("#pcF").oninput = draw;
    $("#pcGen").click();
  })();

  drill([
    { q: "Every server shows CPU, memory and request errors on one dashboard, and alerts fire before users notice.", a: "Operability", why: "Visibility into the running system makes ops easier." },
    { q: "A new teammate understands the payments module in an afternoon because it hides retries behind one clean API.", a: "Simplicity", why: "Good abstraction removes accidental complexity." },
    { q: "Adding a 'gift card' payment type took one new class and no changes to existing code.", a: "Evolvability", why: "The system is easy to adapt to new requirements." },
    { q: "When one disk fails, its data is still served from a replica and nobody notices.", a: "Reliability", why: "A fault was tolerated without becoming a failure." },
    { q: "Traffic tripled during a sale and we added six machines to keep p99 under 200 ms.", a: "Scalability", why: "Resources grew to keep performance steady as load grew." },
    { q: "A bad config push was rolled back in one click within two minutes.", a: "Reliability", why: "Fast recovery limits the damage of human error." },
    { q: "Ops can drain a machine for patching while its work moves elsewhere, with no downtime.", a: "Operability", why: "Routine maintenance doesn't disturb the running system." }
  ], ["Reliability", "Scalability", "Operability", "Simplicity", "Evolvability"], { q: "#nqQ", opts: "#nqOpts", note: "#nqNote", score: "#nqScore", next: "#nqNext" });

  SD.flashcards([
    ["Data-intensive application", "One where the amount, complexity or speed of change of data is the main challenge."],
    ["Fault vs failure", "A component deviating from spec vs the whole system no longer providing service."],
    ["Fault tolerance", "Designing so faults don't cause failures."],
    ["Why chaos testing?", "Deliberately triggering faults keeps fault-handling paths exercised."],
    ["Load parameters", "Numbers that describe load for your system (RPS, read/write ratio, fan-out…)."],
    ["Percentiles", "p50 = median; p99 = 99% of requests are faster than this."],
    ["Tail latency amplification", "A request fanning out to many calls is as slow as the slowest one."],
    ["Scale up vs out", "Vertical (bigger machine) vs horizontal (more machines)."],
    ["Accidental complexity", "Complexity from the implementation rather than the problem itself."],
    ["Maintainability's three parts", "Operability, simplicity, evolvability."]
  ]);
  SD.quiz("ddia-1", [
    ["Which is a failure rather than a fault?", ["One disk dies", "The whole service stops responding to users", "A replica falls behind", "A slow request"], 1, "A failure is visible to users."],
    ["Why report p99 instead of the mean?", ["It's smaller", "It shows the tail that many users actually feel", "It's easier to compute", "It ignores outliers"], 1, "Averages hide slow outliers."],
    ["A request calls 20 backends in parallel. Its latency is set by…", ["The fastest call", "The average call", "The slowest call", "The first call"], 2, "Tail latency amplification."],
    ["10,000 disks with 30-year MTTF fail about…", ["Once a decade", "About once a day", "Never", "100 times a day"], 1, "10,000 / (30×365) ≈ 0.9 per day."],
    ["Which fault source tends to be correlated across machines?", ["Random disk failures", "Software bugs", "Cosmic rays", "Power supply wear"], 1, "Same code, same bug, everywhere at once."],
    ["Scaling out means…", ["Buying a bigger server", "Adding more machines", "Adding RAM", "Rewriting code"], 1, "Horizontal scaling."],
    ["Best tool for managing complexity?", ["More features", "Good abstractions", "Bigger servers", "Fewer tests"], 1, "Hide detail behind clean interfaces."],
    ["What is a load parameter?", ["A CPU model", "A number describing load, such as requests per second", "A latency target", "A config file"], 1, "Describe load before asking about scale."],
    ["A leading cause of outages in practice is…", ["Hardware", "Human configuration errors", "Cosmic rays", "Clocks"], 1, "Design to minimise and recover from human error."],
    ["Evolvability means…", ["Fast startup", "Ease of making changes as requirements change", "High availability", "Smaller binaries"], 1, "Change is constant."]
  ]);
})();
