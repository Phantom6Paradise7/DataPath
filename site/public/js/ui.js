// Page chrome: theme toggle, scroll reveals, nav state, the data-distribution hero, challenge counter and copy buttons.
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("js");

  // Theme: system by default, toggle saves a choice.
  const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const themeBtn = document.getElementById("theme");
  const label = () => themeBtn.setAttribute("aria-label", isDark() ? "Switch to light mode" : "Switch to dark mode");
  label();
  themeBtn.addEventListener("click", () => {
    root.dataset.theme = isDark() ? "light" : "dark";
    try { localStorage.setItem("sja-theme", root.dataset.theme); } catch (e) { /* storage blocked: still works this visit */ }
    label();
  });

  // Nav gets a surface once you scroll.
  const nav = document.getElementById("nav");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 12);
  onScroll(); addEventListener("scroll", onScroll, { passive: true });

  // Reveal on scroll, with a small stagger for siblings.
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const sibs = [...e.target.parentElement.children].filter((c) => c.classList.contains("reveal"));
      e.target.style.transitionDelay = `${Math.min(sibs.indexOf(e.target), 6) * 70}ms`;
      e.target.classList.add("in"); io.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  // Challenge counter counts up to 50 when it comes into view.
  const count = document.getElementById("count");
  if (count) new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return; o.disconnect();
    if (reduce) { count.textContent = "50"; return; }
    const t0 = performance.now();
    const step = (t) => { const p = Math.min(1, (t - t0) / 1600); count.textContent = Math.round(50 * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, { threshold: .5 }).observe(count);

  // Copy buttons.
  document.querySelectorAll(".copy").forEach((b) => b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(document.querySelector(b.dataset.copy).innerText); b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1600); } catch (e) { /* clipboard blocked: text stays selectable */ }
  }));

  // Hero: salaries as data points. Dots rain down and settle into a histogram with a
  // density curve, then lift into a salary-vs-experience scatter where a regression
  // line draws itself, and back again.
  const cv = document.getElementById("dist");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1;
  const resize = () => { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (reduce) draw(0); };
  let seed = 3; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const N = 168, BINS = 15;
  // experience 0..1, salary 0..1 with a linear trend plus noise
  const pts = Array.from({ length: N }, () => { const e = rnd(); const s = Math.max(0.02, Math.min(0.98, 0.18 + 0.62 * e + gauss() * 0.09)); return { e, s, hi: rnd() < 0.06 }; });
  // histogram slots: stack each dot in its salary bin
  const counts = Array(BINS).fill(0);
  pts.forEach((p) => { p.bin = Math.min(BINS - 1, Math.floor(p.s * BINS)); p.slot = counts[p.bin]++; p.fall = rnd() * 0.9; });
  const maxC = Math.max(...counts);
  // least-squares line for the scatter
  const mx = pts.reduce((a, p) => a + p.e, 0) / N, my = pts.reduce((a, p) => a + p.s, 0) / N;
  const b1 = pts.reduce((a, p) => a + (p.e - mx) * (p.s - my), 0) / pts.reduce((a, p) => a + (p.e - mx) ** 2, 0), b0 = my - b1 * mx;
  const css = (v) => getComputedStyle(root).getPropertyValue(v).trim();
  const ease = (p) => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  let px = 0, py = 0;
  cv.parentElement.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); px = (e.clientX - r.left) / r.width - .5; py = (e.clientY - r.top) / r.height - .5; });
  const CYCLE = 12, t0 = performance.now();
  function draw(now) {
    const t = reduce ? 4 : (now - t0) / 1000;
    const acc = css("--node"), ink = css("--ink-3"), line = css("--line"), ink1 = css("--ink");
    ctx.clearRect(0, 0, W, H);
    const L = W * 0.1 + px * 6, R = W * 0.92 + px * 6, B = H * 0.8 + py * 4, T = H * 0.16;
    const bw = (R - L) / BINS, r = Math.max(2.4, Math.min(bw / 4.2, (B - T) / maxC / 2.3));
    // phase: 0 = histogram, 1 = scatter. Intro: rain into histogram.
    const c = (t % CYCLE) / CYCLE;
    const morph = t < CYCLE ? (c < .55 ? 0 : c < .65 ? ease((c - .55) / .1) : c < .9 ? 1 : 1 - ease((c - .9) / .1)) : (c < .45 ? 0 : c < .55 ? ease((c - .45) / .1) : c < .9 ? 1 : 1 - ease((c - .9) / .1));
    ctx.strokeStyle = line; ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) { const y = B - (k / 4) * (B - T); ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke(); }
    pts.forEach((p) => {
      const hx = L + bw * (p.bin + .5), hy = B - r - p.slot * r * 2.15;
      const sx = L + p.e * (R - L), sy = B - p.s * (B - T);
      const drop = reduce ? 1 : Math.max(0, Math.min(1, (t - p.fall) / 1.1));
      const fy = T - 40 + (hy - T + 40) * (1 - Math.pow(1 - drop, 3)) ;
      const y0 = t < 2.2 ? fy : hy;
      const x = hx + (sx - hx) * morph, y = y0 + (sy - y0) * morph;
      ctx.globalAlpha = drop ? (p.hi ? 1 : .78) : 0;
      ctx.fillStyle = p.hi ? ink1 : acc;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // density curve over the histogram, regression line over the scatter
    if (morph < .5 && t > 1.6) {
      const a = Math.min(1, (t - 1.6) / .8) * (1 - morph * 2);
      ctx.globalAlpha = a; ctx.strokeStyle = acc; ctx.lineWidth = 2.5; ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const xv = i / 60; let d = 0;
        pts.forEach((p) => { d += Math.exp(-((xv - p.s) ** 2) / (2 * 0.06 ** 2)); });
        const y = B - (d / (N * 0.06 * Math.sqrt(2 * Math.PI))) * (1 / BINS) * N * r * 2.15 - 8;
        const x = L + xv * (R - L);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (morph > .5) {
      const a = (morph - .5) * 2;
      const x1 = L, x2 = L + (R - L) * a;
      ctx.strokeStyle = ink1; ctx.lineWidth = 2.5; ctx.lineCap = "round"; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x1, B - b0 * (B - T)); ctx.lineTo(x2, B - (b0 + b1 * a) * (B - T)); ctx.stroke();
    }
    ctx.strokeStyle = ink; ctx.globalAlpha = .6; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(L, B + 1); ctx.lineTo(R, B + 1); ctx.stroke(); ctx.globalAlpha = 1;
    if (!reduce) requestAnimationFrame(draw);
  }
  new ResizeObserver(resize).observe(cv);
  if (reduce) { new MutationObserver(() => draw(0)).observe(root, { attributes: true, attributeFilter: ["data-theme"] }); matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => draw(0)); }
  else requestAnimationFrame(draw);
})();
