// Notes: interview prep labs.
(() => {
  const CH = "notes-interview-prep";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = n => Math.round(n).toLocaleString();
  SD.initChapter(CH);

  /* ---------- Weekly plan ---------- */
  (() => {
    const upd = () => {
      const t = $("#plTrack").value, h = +$("#plH").value, soon = $("#plSoon").checked;
      $("#plHV").textContent = h + " h";
      let w = t === "exp" ? { Coding: 50, "Applications & outreach": 20, Behavioural: 10, "System design": 20 } : t === "grad" ? { Coding: 60, "Applications & outreach": 20, Behavioural: 12, "System design": 8 } : { Coding: 62, "Applications & outreach": 25, Behavioural: 13, "System design": 0 };
      if (soon) w = t === "exp" ? { Coding: 55, "Applications & outreach": 5, Behavioural: 15, "System design": 25 } : { Coding: 70, "Applications & outreach": 5, Behavioural: 20, "System design": t === "grad" ? 5 : 0 };
      const col = ["var(--accent)", "var(--good)", "#f59e0b", "#ec4899"];
      $("#plBars").innerHTML = Object.entries(w).map(([k, v], i) => `<div class="hostrow"><span>${k}</span><div class="b"><i style="width:${v}%;background:${col[i]}"></i></div><span>${(h * v / 100).toFixed(1)} h</span></div>`).join("");
      const daily = (h * w.Coding / 100 / 6).toFixed(1);
      $("#plNote").innerHTML = `${soon ? "<b>Crunch mode:</b> fewer new applications, more mocks and story practice. " : ""}About <b>${daily} h of coding</b> on six days: re-solve one old problem, then one or two new ones from this week's pattern, then log them.${w["System design"] ? ` Spend the design hours on one chapter of this course per week.` : " System design is usually not tested at this level, so skip it for now."}`;
    };
    ["#plTrack", "#plH", "#plSoon"].forEach(s => $(s).oninput = $(s).onchange = upd); upd();
  })();

  /* ---------- Bullet upgrader ---------- */
  (() => {
    const upd = () => {
      const v = $("#buV").value.trim(), w = $("#buW").value.trim(), r = $("#buR").value.trim(), h = $("#buH").value.trim();
      const weak = /^(worked|helped|responsible|assisted|was)/i.test(v);
      const hasNum = /\d/.test(r);
      $("#buOut").innerHTML = `• ${v} ${w} ${r} by ${h}.<br><br>${weak ? "⚠️ Use a stronger verb (Built, Cut, Led, Designed, Automated…). " : "✅ Strong verb. "}${hasNum ? "✅ Has a measurable result." : "⚠️ Add a number: %, time saved, users, requests per second, money."} ${h.length > 8 ? "✅ Says how." : "⚠️ Say how you did it (the tech or method)."}`;
    };
    $$("#s2 input").forEach(i => i.oninput = upd); upd();
  })();

  /* ---------- Constraints to complexity ---------- */
  (() => {
    const T = [[1.3, "n ≤ 10–20", "O(n!) or O(2ⁿ)", "Brute force, backtracking, bitmask DP"], [2.7, "n ≤ 500", "O(n³)", "Triple loops, Floyd–Warshall, interval DP"], [3.7, "n ≤ 5,000", "O(n²)", "Nested loops, 2-D DP"], [6.1, "n ≤ 10⁶", "O(n log n) or O(n)", "Sorting, heaps, binary search, two pointers, hashing, sliding window"], [9.1, "n ≤ 10⁹ and beyond", "O(log n) or O(1)", "Binary search on the answer, maths, formulas"]];
    const upd = () => {
      const x = +$("#cxN").value, n = Math.round(10 ** x);
      $("#cxNV").textContent = n >= 1e6 ? "10^" + x.toFixed(1) : fmt(n);
      const row = T.find(r => x <= r[0]) || T[T.length - 1];
      $("#cxOut").innerHTML = `Rule of thumb: about 10⁸ simple operations per second.<br>${row[1]} → aim for <span class="r">${row[2]}</span><br>Typical tools: ${row[3]}`;
    };
    $("#cxN").oninput = upd; upd();
  })();

  /* ---------- Pattern finder ---------- */
  (() => {
    const P = [
      ["Sorted array, find a pair/triplet with a target", "Two pointers", "Move a left and right pointer inward based on the current sum. O(n) after sorting."],
      ["Longest/shortest subarray or substring meeting a condition", "Sliding window", "Grow the right edge; shrink the left while the window is invalid. O(n)."],
      ["Count subarrays with sum k, or many range-sum queries", "Prefix sums + hash map", "sum(i..j) = prefix[j] − prefix[i−1]; count earlier prefixes equal to current − k."],
      ["Linked list cycle, middle, kth from end", "Fast and slow pointers", "One pointer moves twice as fast; they meet in a cycle or the slow one lands in the middle."],
      ["Matching brackets, next greater element", "Stack / monotonic stack", "Push and pop as you scan; keep the stack sorted to answer 'next greater' in O(n)."],
      ["Sorted or rotated input, or 'O(log n)' required", "Binary search", "Halve the search space each step; also binary search on the answer."],
      ["Tree level by level", "BFS with a queue", "Process the queue one level at a time."],
      ["Tree depth, path sums, lowest common ancestor", "DFS returning values", "Recursive function returns information from children to the parent."],
      ["Grid of islands / can you reach X", "Graph DFS or BFS", "Flood fill from each unvisited cell; mark visited."],
      ["Fewest steps when every move costs the same", "BFS", "BFS finds the shortest path in unweighted graphs."],
      ["Weighted edges, cheapest path", "Dijkstra", "Priority queue keyed by distance; O(E log V)."],
      ["Top k / kth largest / merge k sorted lists", "Heap", "Keep a size-k heap: O(n log k)."],
      ["Count ways or best value with repeated subproblems", "Dynamic programming", "Define the state, the transition and the base case; memoise or fill a table."],
      ["Generate all subsets/permutations/combinations", "Backtracking", "Choose, explore, un-choose."],
      ["Prefix lookups, autocomplete, word search", "Trie", "One node per character (see Chapter 13)."],
      ["Ordering tasks with dependencies", "Topological sort", "Kahn's algorithm with in-degrees, or DFS post-order."],
      ["Group connected items / detect cycles while adding edges", "Union-find", "Disjoint sets with path compression."],
      ["Nothing obvious", "Hash map or sorting", "Trade O(n) memory for O(1) lookups, or sort for O(n log n) and scan."]
    ];
    const box = $("#pfBox");
    box.innerHTML = P.map(([c], i) => `<button class="btn" data-i="${i}">${c}</button>`).join("");
    $$("button", box).forEach(b => b.onclick = () => { $$("button", box).forEach(x => x.classList.toggle("on", x === b)); const [, p, how] = P[+b.dataset.i]; $("#pfNote").innerHTML = `👉 <b>${p}</b>. ${how}`; });
  })();

  /* ---------- Interview clock ---------- */
  (() => {
    const B = [[2, "Intro", "#64748b", "Agree how you'll work: “I'll talk through my thinking; stop me anytime.”"], [4, "Clarify", "#4f46e5", "Restate the problem. Ask about input size, edge cases, duplicates, what to return."], [3, "Examples", "#6366f1", "Write one normal and one edge-case example and agree on expected output."], [7, "Approach", "#8b5cf6", "Say the brute force and its complexity, then improve it. Get a nod before coding."], [19, "Code", "#10b981", "Write clean code with good names and small helpers. Narrate key decisions."], [6, "Test", "#f59e0b", "Trace your example by hand, then the edge cases. Fix bugs out loud."], [4, "Wrap up", "#ec4899", "State the final time and space complexity; discuss follow-ups and trade-offs."]];
    const tot = B.reduce((a, b) => a + b[0], 0);
    const box = $("#ivBox");
    box.innerHTML = B.map(([m, l, c], i) => `<div data-i="${i}" style="width:${m / tot * 100}%;background:${c}" title="${l}">${m >= 4 ? l : ""}</div>`).join("");
    const show = i => { $$("div", box).forEach((d, k) => d.classList.toggle("now", k === i)); $("#ivNote").innerHTML = `<b>${B[i][1]} (${B[i][0]} min).</b> ${B[i][3]}`; };
    $$("div", box).forEach(d => d.onclick = () => show(+d.dataset.i));
    let t = 0, timer = null;
    const tick = () => {
      let acc = 0, i = 0; for (; i < B.length; i++) { acc += B[i][0]; if (t < acc) break; }
      if (i >= B.length) { clearInterval(timer); timer = null; $("#ivClock").textContent = "45:00 · time!"; return; }
      show(i); $("#ivClock").textContent = `${t}:00 elapsed`; t++;
    };
    $("#ivStart").onclick = () => { if (timer) return; timer = setInterval(tick, 1000); tick(); };
    $("#ivReset").onclick = () => { clearInterval(timer); timer = null; t = 0; $("#ivClock").textContent = ""; show(0); };
    show(0);
  })();

  /* ---------- STAR ---------- */
  (() => {
    const KEY = "sd-star-stories";
    const ids = ["stS", "stT", "stA", "stR"];
    let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
    const load = () => { const s = saved[$("#stQ").value] || {}; ids.forEach(k => $("#" + k).value = s[k] || ""); upd(); };
    const upd = () => {
      const v = Object.fromEntries(ids.map(k => [k, $("#" + k).value.trim()]));
      saved[$("#stQ").value] = v; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {}
      const words = s => s ? s.split(/\s+/).length : 0;
      const tips = [];
      if (!v.stS) tips.push("Add a short situation."); else if (words(v.stS) > 50) tips.push("Situation is long: keep context brief.");
      if (words(v.stA) < words(v.stS)) tips.push("Action should be the longest part.");
      if (/\bwe\b/i.test(v.stA)) tips.push("Your Action says “we”: say what <i>you</i> did.");
      if (v.stR && !/\d/.test(v.stR)) tips.push("Put a number in the result if you can.");
      if (v.stR && !/learn/i.test(v.stR)) tips.push("Mention what you learned.");
      const total = ids.reduce((a, k) => a + words(v[k]), 0);
      $("#stNote").innerHTML = `${total} words ≈ ${Math.max(0.1, total / 140).toFixed(1)} min spoken (aim for 2–3). ${tips.length ? tips.join(" ") : total ? "✅ Looks well balanced." : ""}<br><span class="readout">Saved in this browser.</span>`;
    };
    ids.forEach(k => $("#" + k).oninput = upd); $("#stQ").onchange = load; load();
  })();

  /* ---------- Offers ---------- */
  (() => {
    const O = [{ n: "Offer A", base: 140, eq: 120, vest: "5/15/40/40", sign: 30, bonus: 10 }, { n: "Offer B", base: 150, eq: 160, vest: "25/25/25/25", sign: 10, bonus: 15 }];
    const box = $("#ofBox");
    box.innerHTML = O.map((o, i) => `<div class="pane"><h4>${o.n}</h4>
      <label>Base ($K/yr)<input class="txt" data-i="${i}" data-k="base" type="number" value="${o.base}"></label>
      <label>Equity over 4 yrs ($K)<input class="txt" data-i="${i}" data-k="eq" type="number" value="${o.eq}"></label>
      <label>Vesting % per year<select class="txt" data-i="${i}" data-k="vest">${["25/25/25/25", "5/15/40/40", "33/33/22/12", "10/20/30/40"].map(v => `<option ${v === o.vest ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label>Sign-on, year 1 ($K)<input class="txt" data-i="${i}" data-k="sign" type="number" value="${o.sign}"></label>
      <label>Target bonus (% of base)<input class="txt" data-i="${i}" data-k="bonus" type="number" value="${o.bonus}"></label></div>`).join("");
    const upd = () => {
      $$("[data-k]", box).forEach(e => O[+e.dataset.i][e.dataset.k] = e.dataset.k === "vest" ? e.value : +e.value);
      const years = O.map(o => { const v = o.vest.split("/").map(Number); return [0, 1, 2, 3].map(y => o.base + o.base * o.bonus / 100 + o.eq * v[y] / 100 + (y === 0 ? o.sign : 0)); });
      const max = Math.max(...years.flat());
      $("#ofBars").innerHTML = [0, 1, 2, 3].map(y => `<div class="hostrow"><span>Year ${y + 1} A</span><div class="b"><i style="width:${years[0][y] / max * 100}%"></i></div><span>$${fmt(years[0][y])}K</span></div><div class="hostrow"><span>Year ${y + 1} B</span><div class="b"><i style="width:${years[1][y] / max * 100}%;background:var(--good)"></i></div><span>$${fmt(years[1][y])}K</span></div>`).join("");
      const tA = years[0].reduce((a, b) => a + b, 0), tB = years[1].reduce((a, b) => a + b, 0);
      $("#ofOut").innerHTML = `Four-year total: A <span class="r">$${fmt(tA)}K</span>, B <span class="r">$${fmt(tB)}K</span><br>Year 1: A $${fmt(years[0][0])}K vs B $${fmt(years[1][0])}K. A schedule weighted to later years pays less if you leave early, and in later years usually depends on new stock grants.`;
    };
    $$("[data-k]", box).forEach(e => e.oninput = e.onchange = upd); upd();
  })();

  SD.flashcards([
    ["Prep tracks", "Intern, new grad, experienced: each has different timing and rounds."],
    ["Strong resume bullet", "Verb + what + how + measurable result."],
    ["ATS", "Applicant tracking system: parses your resume, so keep it simple and keyword-honest."],
    ["Referral ask", "Short, specific: role link, one line of proof, resume attached, clear ask."],
    ["OA first move", "Read constraints to pick the target complexity."],
    ["n ≤ 10⁵–10⁶", "Aim for O(n log n) or O(n)."],
    ["Sliding window signal", "Contiguous subarray/substring with a condition."],
    ["Monotonic stack signal", "Next greater/smaller element."],
    ["45-min round order", "Clarify → examples → approach → code → test → wrap up."],
    ["STAR", "Situation, Task, Action (longest), Result (numbers + lesson)."],
    ["Story bank", "6–8 real stories covering conflict, ambiguity, failure, initiative, feedback."],
    ["RSU vesting", "Shares vest over years; schedules can be even or weighted toward early or later years."],
    ["What to negotiate", "Level first, then sign-on and equity, using competing offers and data."]
  ]);

  SD.quiz(CH, [
    ["Best resume bullet?", ["Worked on caching", "Responsible for backend", "Cut API latency 40% by adding a Redis cache", "Did many things"], 2, "Verb + what + how + number."],
    ["What's the first thing to read in an OA problem?", ["The title", "The constraints", "The sample output only", "Other candidates' code"], 1, "They dictate complexity."],
    ["n can be 10⁵. A safe target complexity is…", ["O(n²)", "O(n log n)", "O(2ⁿ)", "O(n³)"], 1, "About 10⁸ simple operations per second."],
    ["'Longest substring without repeating characters' suggests…", ["Dijkstra", "Sliding window", "Union-find", "Topological sort"], 1, "Contiguous with a condition."],
    ["In a coding round, before writing code you should…", ["Start typing immediately", "Agree on an approach and its complexity", "Ask for the answer", "Write tests only"], 1, "Plan first."],
    ["In STAR, which part should be longest?", ["Situation", "Task", "Action", "Result"], 2, "Show what you did."],
    ["Your story says 'we did X'. Better to…", ["Keep it", "Say what you personally did", "Remove the story", "Blame a teammate"], 1, "Interviewers assess you."],
    ["Which design round asks for classes and methods?", ["High-level design", "Low-level design", "Behavioural", "OA"], 1, "Object-oriented design."],
    ["Often the easiest offer component to negotiate?", ["Base band", "Sign-on bonus", "401(k) match", "Holidays"], 1, "One-time cash is flexible."],
    ["A referral mainly helps by…", ["Guaranteeing an offer", "Getting your resume seen sooner", "Skipping interviews", "Raising pay"], 1, "It gets you into the process."]
  ]);
})();
