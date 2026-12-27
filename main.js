(() => {
  "use strict";

  const DATA = window.PORTFOLIO_DATA;
  const TOTAL_FRAMES = 100;
  const FRAME_PREFIX = "assets/frames/f_";
  const FRAME_EXT = ".webp";

  const THEME_PREVIEWS = {
    "day-sage": "assets/poster-day.webp",
    "dusk-amber": "assets/poster-dusk.webp",
    "night-slate": "assets/poster-night.webp",
    "mist-pine": "assets/poster-dusk.webp"
  };

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  let motionPaused = prefersReduced.matches;
  const frames = new Array(TOTAL_FRAMES);
  let targetProgress = 0;
  let currentProgress = 0;
  let rafId = null;
  let isDraggingScrubber = false;

  // Floating hover preview spring state
  const previewState = {
    active: false,
    tx: 0,
    ty: 0,
    cx: 0,
    cy: 0,
    raf: null
  };

  const body = document.body;
  const canvas = document.getElementById("cinema-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const fallbackImg = document.getElementById("cinema-fallback");
  const vignette = document.getElementById("cinema-vignette");
  const metaTheme = document.getElementById("meta-theme-color");
  const motionToggle = document.getElementById("motion-toggle");
  const motionLabel = motionToggle?.querySelector(".motion-label");
  const scrubberRange = document.getElementById("scrubber-range");
  const scrubberFill = document.getElementById("scrubber-track-fill");
  const scrubTime = document.getElementById("scrub-time");
  const scrubPhase = document.getElementById("scrub-phase");
  const scrubAction = document.getElementById("scrubber-action");
  const hoverPreview = document.getElementById("hover-preview");
  const hoverPreviewImg = document.getElementById("hover-preview-img");
  const hoverPreviewRole = document.getElementById("hover-preview-role");
  const hoverPreviewSummary = document.getElementById("hover-preview-summary");
  const announcer = document.getElementById("live-announcer");

  /* ---------------- 1. Hydrate from data.js ---------------- */
  function hydrate() {
    if (!DATA) return;

    document.title = DATA.meta.siteTitle;
    document.querySelector('meta[name="description"]')?.setAttribute("content", DATA.meta.description);

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el && typeof text === "string") el.textContent = text;
    };

    setText("brand-name", DATA.profile.name);
    setText("hero-eyebrow", DATA.profile.eyebrow);
    setText("hero-line1", DATA.profile.headlineLine1);
    setText("hero-italic", DATA.profile.headlineItalic);
    setText("hero-line2", DATA.profile.headlineLine2);
    setText("hero-tagline", DATA.profile.tagline);
    setText("hero-role", `${DATA.profile.role} — ${DATA.profile.location}`);
    setText("about-manifesto", DATA.about.manifesto);
    setText("about-bio", DATA.about.bio);
    setText("contact-availability", DATA.profile.availability);
    setText("footer-copy", `© ${DATA.profile.copyrightYear} ${DATA.profile.name} · Edit data.js to populate`);

    const emailLink = document.getElementById("contact-email-link");
    if (emailLink) {
      emailLink.replaceChildren(
        document.createTextNode(`${DATA.profile.email} `),
        Object.assign(document.createElement("span"), {
          className: "arrow",
          textContent: "↗"
        })
      );
      emailLink.querySelector(".arrow")?.setAttribute("aria-hidden", "true");
      emailLink.href = `mailto:${DATA.profile.email}`;
    }

    const stats = document.getElementById("about-stats");
    if (stats) {
      stats.replaceChildren(
        ...DATA.about.stats.map((s) => {
          const item = document.createElement("div");
          item.className = "stat-item";
          const dt = document.createElement("dt");
          dt.className = "stat-label";
          dt.textContent = s.label;
          const dd = document.createElement("dd");
          dd.className = "stat-value";
          dd.textContent = s.value;
          item.append(dt, dd);
          return item;
        })
      );
    }

    const caps = document.getElementById("capabilities-list");
    if (caps) {
      caps.replaceChildren(
        ...DATA.about.capabilities.map((cap) => {
          const row = document.createElement("div");
          row.className = "cap-row";
          const h3 = document.createElement("h3");
          h3.textContent = cap.title;
          const p = document.createElement("p");
          p.textContent = cap.items;
          row.append(h3, p);
          return row;
        })
      );
    }

    const ledger = document.getElementById("projects-ledger");
    if (ledger) {
      ledger.replaceChildren(
        ...DATA.projects.map((proj) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "ledger-row reveal";
          btn.dataset.category = proj.category;
          btn.dataset.projectId = proj.id;
          btn.setAttribute("aria-label", `Open case study: ${proj.title}`);

          const num = document.createElement("span");
          num.className = "ledger-num";
          num.textContent = proj.index;

          const title = document.createElement("span");
          title.className = "ledger-title";
          title.textContent = proj.title;

          const summary = document.createElement("span");
          summary.className = "ledger-summary";
          summary.textContent = proj.summary;

          const meta = document.createElement("span");
          meta.className = "ledger-meta";
          meta.textContent = `${proj.categoryLabel} · ${proj.year}`;

          const arrow = document.createElement("span");
          arrow.className = "ledger-arrow";
          arrow.setAttribute("aria-hidden", "true");
          arrow.textContent = "↗";

          btn.append(num, title, summary, meta, arrow);
          return btn;
        })
      );
    }

    const journey = document.getElementById("journey-ledger");
    if (journey) {
      journey.replaceChildren(
        ...DATA.journey.map((step) => {
          const li = document.createElement("li");
          li.className = "journey-row";
          const period = document.createElement("p");
          period.className = "journey-period";
          period.textContent = step.period;

          const middle = document.createElement("div");
          const role = document.createElement("h3");
          role.className = "journey-role";
          role.textContent = step.role;
          const org = document.createElement("p");
          org.className = "journey-org";
          org.textContent = step.org;
          middle.append(role, org);

          const detail = document.createElement("p");
          detail.className = "journey-detail";
          detail.textContent = step.detail;

          li.append(period, middle, detail);
          return li;
        })
      );
    }

    const socials = document.getElementById("social-links");
    if (socials) {
      socials.replaceChildren(
        ...DATA.socials.map((item) => {
          const li = document.createElement("li");
          const a = document.createElement("a");
          a.textContent = item.label;
          a.href = item.href;
          if (/^https?:\/\//.test(item.href)) {
            a.target = "_blank";
            a.rel = "noopener noreferrer";
          }
          li.append(a);
          return li;
        })
      );
    }
  }

  /* ---------------- 2. Native 1920x1080 Crisp Frame Engine ---------------- */
  function frameUrl(index) {
    return `${FRAME_PREFIX}${String(index + 1).padStart(3, "0")}${FRAME_EXT}`;
  }

  function resizeCanvas() {
    // Full crisp DPR scaling capped at 2x so 1080p frames stay razor-sharp without bloating GPU memory.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(window.innerWidth * dpr));
    const h = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      drawFrameAtProgress(currentProgress);
    }
  }

  function getNearestLoadedFrame(idx) {
    if (frames[idx]) return frames[idx];
    for (let d = 1; d < TOTAL_FRAMES; d++) {
      if (idx - d >= 0 && frames[idx - d]) return frames[idx - d];
      if (idx + d < TOTAL_FRAMES && frames[idx + d]) return frames[idx + d];
    }
    return null;
  }

  function drawCoverImage(img, focalX, focalY) {
    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;

    const canvasRatio = cw / ch;
    const imgRatio = iw / ih;
    let drawW, drawH, offsetX, offsetY;

    if (canvasRatio > imgRatio) {
      drawW = cw;
      drawH = cw / imgRatio;
      offsetX = 0;
      offsetY = (ch - drawH) * focalY;
    } else {
      drawH = ch;
      drawW = ch * imgRatio;
      offsetX = (cw - drawW) * focalX;
      offsetY = 0;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  }

  function drawFrameAtProgress(progress) {
    if (motionPaused) return;
    const p = Math.min(1, Math.max(0, progress));
    const idx = Math.round(p * (TOTAL_FRAMES - 1));
    const img = getNearestLoadedFrame(idx);
    if (!img) return;

    const isPortrait = window.innerHeight > window.innerWidth;
    drawCoverImage(img, isPortrait ? 0.48 : 0.5, isPortrait ? 0.45 : 0.48);

    if (!canvas.classList.contains("is-ready")) {
      canvas.classList.add("is-ready");
    }
  }

  function loadFrame(idx) {
    return new Promise((resolve) => {
      if (frames[idx]) {
        resolve();
        return;
      }
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        frames[idx] = img;
        if (idx === 0 && !motionPaused) {
          drawFrameAtProgress(currentProgress);
        }
        resolve();
      };
      img.onerror = () => resolve();
      img.src = frameUrl(idx);
    });
  }

  async function preloadFrames() {
    if (motionPaused) return;
    // Stride pass first so scrubbing covers Day -> Dusk -> Night instantaneously.
    const stride = [];
    for (let i = 0; i < TOTAL_FRAMES; i += 10) stride.push(i);
    stride.push(TOTAL_FRAMES - 1);
    await Promise.all(stride.map(loadFrame));
    drawFrameAtProgress(currentProgress);

    // Fill remaining 1080p frames cleanly in parallel batches of 5.
    const rest = [];
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      if (!frames[i]) rest.push(i);
    }
    for (let i = 0; i < rest.length; i += 5) {
      if (motionPaused) break;
      await Promise.all(rest.slice(i, i + 5).map(loadFrame));
    }
    if (!motionPaused) drawFrameAtProgress(currentProgress);
  }

  /* ---------------- 3. Fluid Scroll Sync + Interactive Timeline Scrubber ---------------- */
  function maxScrollY() {
    return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  }

  function computeProgress() {
    return Math.min(1, Math.max(0, window.scrollY / maxScrollY()));
  }

  function phaseName(p) {
    if (p < 0.2) return "Dawn";
    if (p < 0.42) return "Golden Hour";
    if (p < 0.62) return "Dusk";
    if (p < 0.82) return "Twilight";
    return "Starry Night";
  }

  function syncUI(p) {
    const dark = p > 0.14;
    body.classList.toggle("is-dark", dark);

    // Subtle edge vignette only — keep the center 1080p frame crisp
    const tint = p < 0.15 ? 0 : Math.min(0.28, (p - 0.15) * 0.36);
    vignette.style.setProperty("--vig-tint", tint.toFixed(3));

    if (metaTheme) {
      metaTheme.setAttribute("content", dark ? "#0B121D" : "#EFF1F3");
    }

    if (scrubTime) {
      const secs = Math.min(10, Math.round(p * 10));
      scrubTime.textContent = `00:${String(secs).padStart(2, "0")}`;
    }
    if (scrubPhase) scrubPhase.textContent = phaseName(p);
    if (scrubberFill) scrubberFill.style.transform = `scaleX(${p.toFixed(4)})`;
    if (scrubberRange && !isDraggingScrubber) {
      scrubberRange.value = String(Math.round(p * 1000));
    }
    if (scrubAction) {
      if (p > 0.88) {
        scrubAction.textContent = "Top ↑";
        scrubAction.href = "#intro";
      } else {
        scrubAction.textContent = "Scroll ↓";
        scrubAction.href = p < 0.18 ? "#about" : p < 0.45 ? "#work" : "#contact";
      }
    }
  }

  function tick() {
    const diff = targetProgress - currentProgress;
    if (Math.abs(diff) > 0.0004) {
      currentProgress += diff * 0.14;
      drawFrameAtProgress(currentProgress);
      syncUI(currentProgress);
      rafId = requestAnimationFrame(tick);
    } else {
      currentProgress = targetProgress;
      drawFrameAtProgress(currentProgress);
      syncUI(currentProgress);
      rafId = null;
    }
  }

  function onScroll() {
    if (isDraggingScrubber) return;
    targetProgress = computeProgress();
    if (motionPaused) {
      currentProgress = targetProgress;
      syncUI(targetProgress);
      if (fallbackImg) {
        fallbackImg.src =
          targetProgress < 0.22
            ? "assets/poster-day.webp"
            : targetProgress < 0.5
              ? "assets/poster-dusk.webp"
              : "assets/poster-night.webp";
      }
      return;
    }
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  // Click / drag anywhere on bottom timeline scrubber to scrub time & scroll fluidly
  if (scrubberRange) {
    const scrubTo = () => {
      const p = Number(scrubberRange.value) / 1000;
      targetProgress = p;
      currentProgress = p;
      window.scrollTo({ top: p * maxScrollY(), behavior: "instant" });
      if (!motionPaused) drawFrameAtProgress(p);
      else if (fallbackImg) {
        fallbackImg.src =
          p < 0.22
            ? "assets/poster-day.webp"
            : p < 0.5
              ? "assets/poster-dusk.webp"
              : "assets/poster-night.webp";
      }
      syncUI(p);
    };
    scrubberRange.addEventListener("pointerdown", () => (isDraggingScrubber = true));
    scrubberRange.addEventListener("input", scrubTo);
    window.addEventListener("pointerup", () => (isDraggingScrubber = false));
  }

  function updateMotionUI() {
    body.classList.toggle("reduced-motion", motionPaused);
    if (!motionToggle) return;
    motionToggle.classList.toggle("is-paused", motionPaused);
    const label = motionPaused ? "Resume scroll animation" : "Pause scroll animation";
    motionToggle.setAttribute("aria-label", label);
    motionToggle.setAttribute("title", label);
    if (motionLabel) motionLabel.textContent = motionPaused ? "Paused" : "Motion";
    if (motionPaused) {
      canvas.classList.remove("is-ready");
    }
  }

  motionToggle?.addEventListener("click", () => {
    motionPaused = !motionPaused;
    updateMotionUI();
    if (motionPaused) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (fallbackImg) {
        fallbackImg.src =
          targetProgress < 0.22
            ? "assets/poster-day.webp"
            : targetProgress < 0.5
              ? "assets/poster-dusk.webp"
              : "assets/poster-night.webp";
      }
      announce("Scroll animation paused.");
    } else {
      if (fallbackImg) fallbackImg.src = "assets/poster-day.webp";
      resizeCanvas();
      preloadFrames();
      drawFrameAtProgress(currentProgress);
      announce("Scroll animation resumed.");
    }
  });

  prefersReduced.addEventListener("change", (e) => {
    motionPaused = e.matches;
    updateMotionUI();
    if (!motionPaused) {
      resizeCanvas();
      preloadFrames();
    }
  });

  /* ---------------- 4. Single-Active Navigation Tracking ---------------- */
  function setupNavSpy() {
    const ids = ["intro", "about", "work", "journey", "contact"];
    const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
    const navLinks = document.querySelectorAll(".nav-link");
    const ratios = new Map(ids.map((id) => [id, 0]));

    const apply = (activeId) => {
      navLinks.forEach((link) => {
        const match = link.getAttribute("href") === `#${activeId}`;
        link.classList.toggle("is-active", match);
        if (match) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    };

    const pick = () => {
      if (window.scrollY < 140) {
        apply("intro");
        return;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 48) {
        apply("contact");
        return;
      }
      let bestId = "intro";
      let best = -1;
      for (const [id, r] of ratios.entries()) {
        if (r > best) {
          best = r;
          bestId = id;
        }
      }
      apply(bestId);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => ratios.set(en.target.id, en.isIntersecting ? en.intersectionRatio : 0));
        pick();
      },
      { rootMargin: "-25% 0px -35% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] }
    );
    sections.forEach((s) => observer.observe(s));
    window.addEventListener("scroll", pick, { passive: true });
    pick();
  }

  /* ---------------- 5. Cursor-Following Preview & Magnetic Micro-Motion ---------------- */
  function setupHoverPreview() {
    if (!finePointer.matches || !hoverPreview) return;

    const animatePreview = () => {
      previewState.cx += (previewState.tx - previewState.cx) * 0.14;
      previewState.cy += (previewState.ty - previewState.cy) * 0.14;
      const dx = previewState.tx - previewState.cx;
      const tilt = Math.max(-5, Math.min(5, dx * 0.04));
      hoverPreview.style.transform = `translate3d(${previewState.cx.toFixed(1)}px, ${previewState.cy.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
      if (previewState.active || Math.abs(dx) > 0.5) {
        previewState.raf = requestAnimationFrame(animatePreview);
      } else {
        previewState.raf = null;
      }
    };

    const ledger = document.getElementById("projects-ledger");
    ledger?.addEventListener("pointermove", (e) => {
      if (motionPaused) return;
      const row = e.target.closest?.(".ledger-row");
      if (!row) return;
      const proj = DATA.projects.find((p) => p.id === row.dataset.projectId);
      if (!proj) return;

      const offsetX = e.clientX + 26 + 336 > window.innerWidth ? e.clientX - 360 : e.clientX + 26;
      const offsetY = Math.max(24, Math.min(window.innerHeight - 280, e.clientY - 120));
      previewState.tx = offsetX;
      previewState.ty = offsetY;

      if (!previewState.active) {
        previewState.cx = offsetX;
        previewState.cy = offsetY;
        previewState.active = true;
        hoverPreview.classList.add("is-visible");
      }

      const bg = THEME_PREVIEWS[proj.theme] || "assets/poster-night.webp";
      hoverPreviewImg.style.backgroundImage = `url("${bg}")`;
      hoverPreviewRole.textContent = `${proj.role} · ${proj.year}`;
      hoverPreviewSummary.textContent = proj.stack.join(" · ");

      if (!previewState.raf) previewState.raf = requestAnimationFrame(animatePreview);
    });

    ledger?.addEventListener("pointerleave", () => {
      previewState.active = false;
      hoverPreview.classList.remove("is-visible");
    });
  }

  function setupMagnetics() {
    if (!finePointer.matches || prefersReduced.matches) return;
    document.querySelectorAll(".magnetic").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        if (motionPaused) return;
        const r = el.getBoundingClientRect();
        const x = (e.clientX - (r.left + r.width / 2)) * 0.14;
        const y = (e.clientY - (r.top + r.height / 2)) * 0.2;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });
  }

  /* ---------------- 6. Filter Links + Native Slide-Over Drawers ---------------- */
  function setupFiltersAndDrawers() {
    const projectDialog = document.getElementById("project-dialog");
    const inquiryDialog = document.getElementById("inquiry-drawer");
    const mobileMenu = document.getElementById("mobile-menu");

    // Safari fallback for closedby="any" light dismiss
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e, dlg) => {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      document.querySelectorAll('dialog[closedby="any"]').forEach((dlg) => {
        let downOutside = false;
        dlg.addEventListener("pointerdown", (e) => (downOutside = outside(e, dlg)));
        dlg.addEventListener("pointerup", (e) => {
          if (downOutside && outside(e, dlg)) dlg.close();
        });
      });
    }

    // Invoker command fallback
    if (!("commandForElement" in HTMLButtonElement.prototype)) {
      document.getElementById("menu-open")?.addEventListener("click", () => mobileMenu?.showModal());
      document.getElementById("inquiry-open")?.addEventListener("click", () => inquiryDialog?.showModal());
    }

    mobileMenu?.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => mobileMenu.close());
    });

    const filterBtns = document.querySelectorAll(".filter-link");
    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const cat = btn.dataset.filter;
        filterBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        let count = 0;
        document.querySelectorAll(".ledger-row").forEach((row) => {
          const match = cat === "all" || row.dataset.category === cat;
          row.hidden = !match;
          if (match) count++;
        });
        announce(`Showing ${count} ${count === 1 ? "project" : "projects"}.`);
      });
    });

    document.getElementById("projects-ledger")?.addEventListener("click", (e) => {
      const row = e.target.closest?.(".ledger-row");
      if (!row || !projectDialog) return;
      const proj = DATA.projects.find((p) => p.id === row.dataset.projectId);
      if (!proj) return;

      document.getElementById("dialog-meta").textContent = `${proj.index} · ${proj.categoryLabel}`;
      document.getElementById("dialog-title").textContent = proj.title;
      document.getElementById("dialog-role").textContent = proj.role;
      document.getElementById("dialog-year").textContent = proj.year;
      document.getElementById("dialog-stack").textContent = proj.stack.join(", ");
      document.getElementById("dialog-overview").textContent = proj.overview;
      document.getElementById("dialog-challenge").textContent = proj.challenge;
      document.getElementById("dialog-approach").textContent = proj.approach;
      document.getElementById("dialog-outcome").textContent = proj.outcome;

      const visual = document.getElementById("dialog-visual");
      const bg = THEME_PREVIEWS[proj.theme] || "assets/poster-night.webp";
      visual.style.backgroundImage = `url("${bg}")`;

      const live = document.getElementById("dialog-live");
      const repo = document.getElementById("dialog-repo");
      live.href = proj.liveUrl;
      repo.href = proj.repoUrl;
      live.textContent = proj.liveUrl === "#" ? "Live Demo (Placeholder) ↗" : "View Live Site ↗";
      repo.textContent = proj.repoUrl === "#" ? "Source Code (Placeholder) ↗" : "View Source ↗";

      hoverPreview?.classList.remove("is-visible");
      previewState.active = false;
      projectDialog.showModal();
    });

    [projectDialog, inquiryDialog].forEach((dlg) => {
      dlg?.addEventListener("close", () => (dlg.returnValue = ""));
    });
  }

  /* ---------------- 7. Reveal Fallback & Contact Actions ---------------- */
  function setupRevealFallback() {
    if (
      CSS.supports("(animation-timeline: view()) and (animation-range: entry)") ||
      prefersReduced.matches
    ) {
      return;
    }
    const items = document.querySelectorAll(".reveal");
    items.forEach((el) => el.classList.add("is-pending"));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("is-visible");
            en.target.classList.remove("is-pending");
            observer.unobserve(en.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    items.forEach((el) => observer.observe(el));
  }

  function setupContact() {
    const copyBtn = document.getElementById("copy-email-btn");
    const feedback = document.getElementById("copy-feedback");
    copyBtn?.addEventListener("click", async () => {
      const email = DATA?.profile?.email || "";
      try {
        await navigator.clipboard.writeText(email);
        feedback.textContent = "Copied";
        announce(`Copied ${email} to clipboard.`);
      } catch {
        feedback.textContent = email;
        announce(`Email is ${email}.`);
      }
      setTimeout(() => (feedback.textContent = ""), 2200);
    });

    const form = document.getElementById("contact-form");
    const status = document.getElementById("form-status");
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        status.classList.add("is-error");
        status.textContent = "Please complete your name, email, and message.";
        form.reportValidity();
        return;
      }
      status.classList.remove("is-error");
      status.textContent =
        "Shell verified — wire Formspree or Netlify Forms once you add your details.";
      form.reset();
    });
  }

  function announce(msg) {
    if (!announcer) return;
    announcer.textContent = "";
    requestAnimationFrame(() => (announcer.textContent = msg));
  }

  /* ---------------- Init ---------------- */
  hydrate();
  updateMotionUI();
  resizeCanvas();

  targetProgress = computeProgress();
  currentProgress = targetProgress;
  syncUI(currentProgress);

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener(
    "resize",
    () => {
      resizeCanvas();
      targetProgress = computeProgress();
      drawFrameAtProgress(currentProgress);
    },
    { passive: true }
  );

  setupNavSpy();
  setupHoverPreview();
  setupMagnetics();
  setupFiltersAndDrawers();
  setupRevealFallback();
  setupContact();

  if (!motionPaused) {
    preloadFrames();
  }
})();
