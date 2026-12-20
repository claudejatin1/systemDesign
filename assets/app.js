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
      if (done) ch.sections[sectionId] = true; else delete ch.sections[sectionId];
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

  window.SD = { Progress };
})();
