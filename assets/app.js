// Shared helpers: theme toggle and progress tracking (stored in localStorage).
(function () {
  const KEY = "sd-study-progress-v1";
  const THEME = "sd-study-theme";

  const Progress = {
    all() {
      try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
    },
    save(data) { localStorage.setItem(KEY, JSON.stringify(data)); },
    chapter(id) { return this.all()[id] || { sections: {}, quiz: null }; },
    setSection(chapterId, sectionId, done) {
      const data = this.all();
      const ch = data[chapterId] || { sections: {}, quiz: null };
      if (done) ch.sections[sectionId] = Date.now(); else delete ch.sections[sectionId];
      data[chapterId] = ch; this.save(data);
    },
    setQuiz(chapterId, score, total) {
      const data = this.all();
      const ch = data[chapterId] || { sections: {}, quiz: null };
      ch.quiz = { score, total, at: Date.now() };
      data[chapterId] = ch; this.save(data);
    },
    percent(chapterId, totalSections) {
      const n = Object.keys(this.chapter(chapterId).sections).length;
      return totalSections ? Math.round((n / totalSections) * 100) : 0;
    },
    reset() { localStorage.removeItem(KEY); }
  };

  function applyTheme(t) {
    if (t) document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.removeAttribute("data-theme");
  }
  applyTheme(localStorage.getItem(THEME));

  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("themeBtn");
    if (btn) {
      btn.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-theme") ||
          (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
        const next = cur === "dark" ? "light" : "dark";
        localStorage.setItem(THEME, next); applyTheme(next);
      });
    }
  });

  // Shared chapter-page wiring: table of contents, "mark as done", reading bar, mobile menu.

  // "Read full" links: open the reader at the page where this section starts in the
  // user's own PDF copy of the book. Only page numbers are stored here, never book text.
  const BOOK_PAGES = {"sdi":{"1":[6,8,9,10,12,15,17,20,23,25,26,28],"2":[34,36,36,38,39,39,39,39,40],"3":[43,43,43,44,46,49,50],"4":[52,52,53,54,58,58,60,61,62,52],"5":[72,75,77,79,80,82,85],"6":[88,90,93,94,96,97,99,101,104,105],"7":[111,112,112,113,114,115,117],"8":[120,121,121,124,125,126,124,130],"9":[134,136,136,142,137,137,146],"10":[152,155,153,157,160,160,161],"11":[167,168,172,172,174,175],"12":[179,180,184,186,191,192,194],"13":[201,203,206,209,203,216],"14":[221,223,236,227,229,229,239],"15":[246,248,255,251,257,260,260],"16":[264,264,264,264,265]},"ddia":{"1":[26,28,33,35,40],"2":[50,55,64,71],"3":[94,98,101,112,117],"4":[134,139,142,150],"5":[174,178,183,190,199],"6":[223,228,231,236],"7":[245,256,264,268,273],"8":[296,299,309,317],"9":[346,357,361,374,386],"10":[413,419,425,441],"11":[462,473,486,490,494],"12":[512,521,537,555]}};
  function addReadFull(lessons) {
    const m = location.pathname.match(/(chapter|ddia)-(\d+)\.html$/);
    if (!m) return;
    const book = m[1] === "ddia" ? "ddia" : "sdi", ch = m[2];
    const pages = (BOOK_PAGES[book] || {})[ch];
    if (!pages) return;
    lessons.forEach((s, i) => {
      const foot = s.querySelector(".section-foot");
      if (!foot || pages[i] == null || foot.querySelector(".read-full")) return;
      const a = document.createElement("a");
      a.className = "btn read-full"; a.target = "_blank"; a.rel = "noopener";
      a.href = `reader.html?book=${book}&ch=${ch}&s=${i + 1}&page=${pages[i]}&title=${encodeURIComponent(s.dataset.title)}`;
      a.textContent = "📖 Read full";
      a.title = "Open this section in your own copy of the book";
      foot.querySelector(".mark-done") ? foot.insertBefore(a, foot.querySelector(".mark-done")) : foot.appendChild(a);
    });
  }

  // Sections that have a runnable code example on code.html (id = page-section).
  const CODE_MAP = {"chapter-1":["s2","s3","s4","s5","s6","s7","s8","s9","s10","s11","s12"],"chapter-2":["s2","s3","s5","s6","s7"],"chapter-4":["s4","s5","s6","s7","s9","s10"],"chapter-5":["s1","s2","s3","s5","s6"],"chapter-6":["s3","s4","s6","s7","s8","s10"],"chapter-7":["s3","s4","s5","s6"],"chapter-8":["s3","s5","s6","s7"],"chapter-9":["s3","s4","s6","s7"],"chapter-10":["s4","s5","s6"],"chapter-11":["s3","s4","s5"],"chapter-12":["s2","s4","s5","s7"],"chapter-13":["s3","s4","s5","s6"],"chapter-14":["s3","s6"],"chapter-15":["s3","s4","s6"],"ddia-1":["s2","s3","s4","s5"],"ddia-2":["s1","s2","s3","s4"],"ddia-3":["s1","s2","s3","s4","s5"],"ddia-4":["s1","s2","s3","s4"],"ddia-5":["s1","s2","s3","s4","s5"],"ddia-6":["s1","s2","s3","s4"],"ddia-7":["s1","s2","s3","s4","s5"],"ddia-8":["s2","s3","s4"],"ddia-9":["s1","s2","s3","s4","s5"],"ddia-10":["s1","s2","s3","s4"],"ddia-11":["s1","s2","s3","s4","s5"],"ddia-12":["s1","s2","s3","s4"],"notes-fundamentals":["s1","s2","s3","s4","s5","s6","s7","s8","s9","s10"],"notes-lld":["s1","s2","s3","s4","s6","s7","s8"],"notes-interview-prep":["s3","s4","s5"]};
  function addCodeLinks(lessons) {
    const m = location.pathname.match(/([\w-]+)\.html$/);
    const secs = m && CODE_MAP[m[1]];
    if (!secs) return;
    lessons.forEach(s => {
      const foot = s.querySelector(".section-foot");
      if (!foot || !secs.includes(s.id) || foot.querySelector(".code-link")) return;
      const a = document.createElement("a");
      a.className = "btn code-link"; a.target = "_blank"; a.rel = "noopener";
      a.href = `code.html?id=${m[1]}-${s.id}`;
      a.textContent = "💻 Code example";
      a.title = "Open a runnable code example for this section";
      const before = foot.querySelector(".read-full") || foot.querySelector(".mark-done");
      before ? foot.insertBefore(a, before) : foot.appendChild(a);
    });
  }

  function initChapter(chapterId) {
    const $ = (s) => document.querySelector(s);
    const $$ = (s) => [...document.querySelectorAll(s)];
    const lessons = $$("section.lesson[data-title]");
    const tocList = $("#tocList");
    lessons.forEach((s, i) => {
      const li = document.createElement("li");
      li.innerHTML = `<a href="#${s.id}" data-id="${s.id}"><span class="chk">${i + 1}</span>${s.dataset.title}</a>`;
      tocList.appendChild(li);
    });
    addCodeLinks(lessons);
    addReadFull(lessons);
    function refresh() {
      const done = Progress.chapter(chapterId).sections;
      $$(".toc a[data-id]").forEach(a => {
        const ok = !!done[a.dataset.id];
        a.classList.toggle("complete", ok);
        a.querySelector(".chk").textContent = ok ? "✓" : (lessons.findIndex(s => s.id === a.dataset.id) + 1);
      });
      $$(".mark-done").forEach(b => {
        const ok = !!done[b.dataset.sec];
        b.classList.toggle("done", ok);
        b.textContent = ok ? "✓ Done" : "Mark as done";
      });
      $("#chapterPill").textContent = `${Progress.percent(chapterId, lessons.length)}% complete`;
    }
    $$(".mark-done").forEach(b => b.addEventListener("click", () => {
      Progress.setSection(chapterId, b.dataset.sec, !Progress.chapter(chapterId).sections[b.dataset.sec]);
      refresh();
    }));
    refresh();
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) $$(".toc a").forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    $$("section.lesson").forEach(s => io.observe(s));
    addEventListener("scroll", () => {
      const h = document.documentElement;
      $("#readBar").style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100 + "%";
    }, { passive: true });
    $("#tocToggle").addEventListener("click", () => $("#toc").classList.toggle("open"));
    $$(".toc a").forEach(a => a.addEventListener("click", () => $("#toc").classList.remove("open")));
  }

  // Flashcards widget: expects #fc, #fcFront, #fcBack, #fcPrev, #fcNext, #fcShuffle, #fcPos, #flashcards.
  function flashcards(cards) {
    const $ = (s) => document.querySelector(s);
    let i = 0;
    const fc = $("#fc");
    const show = () => {
      fc.classList.remove("flipped");
      setTimeout(() => { $("#fcFront").textContent = cards[i][0]; $("#fcBack").textContent = cards[i][1]; }, 150);
      $("#fcPos").textContent = `${i + 1} / ${cards.length}`;
    };
    fc.onclick = () => fc.classList.toggle("flipped");
    $("#fcPrev").onclick = () => { i = (i - 1 + cards.length) % cards.length; show(); };
    $("#fcNext").onclick = () => { i = (i + 1) % cards.length; show(); };
    $("#fcShuffle").onclick = () => { cards = cards.sort(() => Math.random() - .5); i = 0; show(); };
    document.addEventListener("keydown", e => {
      const r = $("#flashcards").getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0 || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.key === " ") { e.preventDefault(); fc.classList.toggle("flipped"); }
      if (e.key === "ArrowRight") $("#fcNext").click();
      if (e.key === "ArrowLeft") $("#fcPrev").click();
    });
    $("#fcFront").textContent = cards[0][0]; $("#fcBack").textContent = cards[0][1]; $("#fcPos").textContent = `1 / ${cards.length}`;
  }

  // Quiz widget: Q = [[question, [options], correctIndex, explanation], ...]; expects #quizBox, #quizScore, #quizRetry.
  function quiz(chapterId, Q) {
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    let answered = 0, score = 0;
    function build() {
      answered = 0; score = 0; $("#quizScore").textContent = "";
      $("#quizBox").innerHTML = Q.map((q, i) => `<div class="quiz-q" data-i="${i}"><p class="q">${i + 1}. ${q[0]}</p>${q[1].map((o, j) => `<button class="btn opt" data-j="${j}">${o}</button>`).join("")}<p class="explain">💡 ${q[3]}</p></div>`).join("");
      $$(".quiz-q").forEach(box => {
        const q = Q[+box.dataset.i];
        $$(".opt", box).forEach(b => b.onclick = () => {
          if (box.classList.contains("answered")) return;
          box.classList.add("answered");
          const j = +b.dataset.j;
          $$(".opt", box)[q[2]].classList.add("right");
          if (j !== q[2]) b.classList.add("wrong"); else score++;
          answered++;
          if (answered === Q.length) {
            const prev = Progress.chapter(chapterId).quiz;
            if (!prev || score >= prev.score) Progress.setQuiz(chapterId, score, Q.length);
            $("#quizScore").textContent = `Score: ${score}/${Q.length} ${score === Q.length ? "🏆 Perfect!" : score >= 7 ? "🎉 Nice work!" : "📖 Review the labs and try again."}`;
          } else $("#quizScore").textContent = `${answered}/${Q.length} answered`;
        });
      });
    }
    $("#quizRetry").onclick = build;
    build();
  }

  // ---------- PWA: service worker, install button, offline badge ----------
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault(); deferredPrompt = e;
    const b = document.getElementById("installBtn"); if (b) b.classList.add("show");
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    const b = document.getElementById("installBtn"); if (b) b.classList.remove("show");
  });
  document.addEventListener("DOMContentLoaded", () => {
    const b = document.getElementById("installBtn");
    if (b) b.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null; b.classList.remove("show");
    });
    const setOffline = () => document.body.classList.toggle("offline", !navigator.onLine);
    addEventListener("online", setOffline); addEventListener("offline", setOffline); setOffline();
  });

  window.SD = { Progress, initChapter, flashcards, quiz };
})();
