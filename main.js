(() => {
  "use strict";

  const DATA = window.PORTFOLIO_DATA;

  const THEME_PREVIEWS = {
    "day-sage": "assets/poster-day.webp",
    "dusk-amber": "assets/poster-dusk.webp",
    "night-slate": "assets/poster-night.webp",
    "mist-pine": "assets/poster-dusk.webp"
  };

  // Exact sky/cloud edge colors sampled from hero-scrub.mp4 (0.0s -> 9.8s)
  const AMBIENT_STOPS = [
    { p: 0.0, top: [239, 241, 243], bot: [222, 226, 230] },
    { p: 0.12, top: [236, 239, 241], bot: [215, 219, 224] },
    { p: 0.25, top: [212, 177, 147], bot: [202, 182, 159] },
    { p: 0.4, top: [184, 128, 95], bot: [192, 155, 118] },
    { p: 0.55, top: [46, 49, 64], bot: [68, 62, 66] },
    { p: 0.7, top: [31, 40, 58], bot: [44, 49, 56] },
    { p: 0.85, top: [30, 38, 55], bot: [36, 40, 41] },
    { p: 1.0, top: [29, 37, 55], bot: [29, 33, 29] }
  ];

  // Pinned 3D Scene Beats timeline synced straight to video moments:
  // [enterStart, enterEnd, exitStart, exitEnd, jumpTarget]
  const BEATS = {
    intro:   { es: -0.2, ee: -0.05, xs: 0.08, xe: 0.19, jump: 0.0,  next: "about" },
    about:   { es: 0.16, ee: 0.25,  xs: 0.37, xe: 0.46, jump: 0.31, next: "work" },
    work:    { es: 0.44, ee: 0.52,  xs: 0.64, xe: 0.72, jump: 0.58, next: "journey" },
    journey: { es: 0.70, ee: 0.76,  xs: 0.82, xe: 0.88, jump: 0.79, next: "contact" },
    contact: { es: 0.86, ee: 0.92,  xs: 1.2,  xe: 1.35, jump: 0.97, next: "intro" }
  };

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  let motionPaused = prefersReduced.matches;
  let videoReady = false;
  let videoUnlocked = false;
  let targetProgress = 0;
  let currentProgress = 0;
  let scrollVelocity = 0;
  let pendingSeekTime = null;
  let lastSetTime = -1;
  let rafId = null;
  let isDraggingScrubber = false;

  // Cursor parallax normalized (-1..1) for subtle 3D depth separation
  let pointerX = 0;
  let pointerY = 0;
  let smoothPX = 0;
  let smoothPY = 0;

  const body = document.body;
  const video = document.getElementById("cinema-video");
  const ambientBg = document.getElementById("cinema-ambient-bg");
  const fallbackImg = document.getElementById("cinema-fallback");
  const vignette = document.getElementById("cinema-vignette");
  const atmoCanvas = document.getElementById("atmosphere-canvas");
  const atmoCtx = atmoCanvas?.getContext("2d");
  const metaTheme = document.getElementById("meta-theme-color");
  const motionToggle = document.getElementById("motion-toggle");
  const motionLabel = motionToggle?.querySelector(".motion-label");
  const scrubberRange = document.getElementById("scrubber-range");
  const scrubberFill = document.getElementById("scrubber-track-fill");
  const scrubTime = document.getElementById("scrub-time");
  const scrubPhase = document.getElementById("scrub-phase");
  const scrubAction = document.getElementById("scrubber-action");
  const announcer = document.getElementById("live-announcer");
  const beatEls = {};
  Object.keys(BEATS).forEach((k) => {
    beatEls[k] = document.getElementById(k);
  });

  /* ---------------- 1. Hydrate Content from data.js ---------------- */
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
      const arrow = document.createElement("span");
      arrow.className = "arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "↗";
      emailLink.replaceChildren(document.createTextNode(`${DATA.profile.email} `), arrow);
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
          btn.className = "ledger-row";
          btn.dataset.category = proj.category;
          btn.dataset.projectId = proj.id;
          btn.setAttribute("aria-label", `Open case study: ${proj.title}`);

          const num = document.createElement("span");
          num.className = "ledger-num";
          num.textContent = proj.index;

          const main = document.createElement("span");
          main.className = "ledger-main";
          const title = document.createElement("span");
          title.className = "ledger-title";
          title.textContent = proj.title;
          const meta = document.createElement("span");
          meta.className = "ledger-meta";
          meta.textContent = `${proj.categoryLabel} · ${proj.year}`;
          main.append(title, meta);

          const arrow = document.createElement("span");
          arrow.className = "ledger-arrow";
          arrow.setAttribute("aria-hidden", "true");
          arrow.textContent = "↗";

          btn.append(num, main, arrow);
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
          const role = document.createElement("h3");
          role.className = "journey-role";
          role.textContent = step.role;
          const org = document.createElement("p");
          org.className = "journey-org";
          org.textContent = step.org;
          const detail = document.createElement("p");
          detail.className = "journey-detail";
          detail.textContent = step.detail;
          li.append(period, role, org, detail);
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

  /* ---------------- 2. Hardware-Accelerated 24fps Video Scrub Engine ---------------- */
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp01((x - edge0) / (edge1 - edge0 || 0.0001));
    return t * t * (3 - 2 * t);
  }

  function lerpRGB(a, b, t) {
    return `rgb(${Math.round(lerp(a[0], b[0], t))}, ${Math.round(lerp(a[1], b[1], t))}, ${Math.round(lerp(a[2], b[2], t))})`;
  }

  function updateAmbientSky(p) {
    if (!ambientBg) return;
    let i = 0;
    while (i < AMBIENT_STOPS.length - 2 && p > AMBIENT_STOPS[i + 1].p) i++;
    const a = AMBIENT_STOPS[i];
    const b = AMBIENT_STOPS[i + 1];
    const t = clamp01((p - a.p) / (b.p - a.p || 1));
    ambientBg.style.setProperty("--sky-top", lerpRGB(a.top, b.top, t));
    ambientBg.style.setProperty("--sky-bot", lerpRGB(a.bot, b.bot, t));
  }

  function setupVideo() {
    if (!video) return;

    const markReady = () => {
      if (videoReady) return;
      videoReady = true;
      if (!motionPaused) {
        video.classList.add("is-ready");
        applySeek(currentProgress);
      }
    };

    if (video.readyState >= 1) {
      markReady();
    } else {
      video.addEventListener("loadedmetadata", markReady, { once: true });
      video.addEventListener("canplay", markReady, { once: true });
    }

    video.addEventListener("seeked", () => {
      if (pendingSeekTime !== null && !motionPaused) {
        const next = pendingSeekTime;
        pendingSeekTime = null;
        if (Math.abs(video.currentTime - next) > 0.008) {
          lastSetTime = next;
          video.currentTime = next;
        }
      }
    });

    const unlock = () => {
      if (videoUnlocked || motionPaused) return;
      videoUnlocked = true;
      const promise = video.play();
      if (promise && typeof promise.then === "function") {
        promise
          .then(() => {
            video.pause();
            applySeek(currentProgress);
          })
          .catch(() => {
            videoUnlocked = false;
          });
      }
    };
    window.addEventListener("touchstart", unlock, { once: true, passive: true });
    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
  }

  function applySeek(progress) {
    if (!video || !videoReady || motionPaused) return;
    const dur = video.duration;
    if (!dur || !Number.isFinite(dur)) return;

    const targetTime = Math.min(0.999, Math.max(0, progress)) * dur;
    if (Math.abs(targetTime - lastSetTime) < 0.004) return;

    if (video.seeking) {
      pendingSeekTime = targetTime;
      return;
    }

    pendingSeekTime = null;
    lastSetTime = targetTime;
    try {
      video.currentTime = targetTime;
    } catch {
      // Ignore transient pre-metadata errors
    }
  }

  /* ---------------- 3. Pinned 3D Scene Beats & Fly-Through Depth Zoom ---------------- */
  function maxScrollY() {
    return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  }

  function computeProgress() {
    return clamp01(window.scrollY / maxScrollY());
  }

  function phaseName(p) {
    if (p < 0.19) return "Dawn";
    if (p < 0.45) return "Golden Hour";
    if (p < 0.71) return "Twilight";
    if (p < 0.87) return "Starry Night";
    return "Horizon";
  }

  function activeBeatId(p) {
    if (p < 0.18) return "intro";
    if (p < 0.45) return "about";
    if (p < 0.71) return "work";
    if (p < 0.87) return "journey";
    return "contact";
  }

  function updateBeats(p) {
    const useDepth = !motionPaused && !prefersReduced.matches;
    const isDesktop = finePointer.matches && window.innerWidth >= 928;

    for (const [id, b] of Object.entries(BEATS)) {
      const el = beatEls[id];
      if (!el) continue;

      const enter = smoothstep(b.es, b.ee, p);
      const exit = smoothstep(b.xs, b.xe, p);
      const alpha = enter * (1 - exit);

      const isVisible = alpha > 0.025;
      el.style.opacity = alpha.toFixed(3);
      el.style.visibility = isVisible ? "visible" : "hidden";

      if (alpha > 0.12) {
        el.removeAttribute("inert");
        el.removeAttribute("aria-hidden");
      } else {
        el.setAttribute("inert", "");
        el.setAttribute("aria-hidden", "true");
      }

      if (!isVisible) continue;

      // Normalized depth progress: -1 (entering from behind), 0 (hold), +1 (flying past camera)
      const depth = exit > 0.001 ? exit : enter - 1;
      const layer1 = el.querySelector(".depth-layer");
      const layer2 = el.querySelector(".depth-layer-alt") || el.querySelector(".depth-layer-slow");

      if (useDepth) {
        const px = smoothPX * 10;
        const py = smoothPY * 6;

        if (id === "intro") {
          // Fly-through zoom on Dawn hero title: scales forward + widens tracking as you fly past into the sky
          const scale = 1 + depth * 0.18;
          const yOff = depth * -28;
          const blur = Math.abs(depth) * 7;
          const track = depth * 0.04;
          if (layer1) {
            layer1.style.transform = `translate3d(${(px * -0.5).toFixed(1)}px, ${(yOff + py * -0.4).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
            layer1.style.letterSpacing = `${(-0.04 + track).toFixed(3)}em`;
            layer1.style.filter = isDesktop && blur > 0.4 ? `blur(${blur.toFixed(1)}px)` : "";
          }
          if (layer2) {
            layer2.style.transform = `translate3d(${(px * 0.35).toFixed(1)}px, ${(depth * 24).toFixed(1)}px, 0)`;
          }
        } else {
          // All other beats emerge smoothly out of distance (scale 0.93 -> 1.0 -> 1.07)
          const scale = 1 + depth * 0.075;
          const blur = Math.abs(depth) * 5;
          const drift1 = depth * -16;
          const drift2 = depth * 18;
          if (layer1) {
            layer1.style.transform = `translate3d(${(px * -0.45).toFixed(1)}px, ${(drift1 + py * -0.35).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
            layer1.style.filter = isDesktop && blur > 0.5 ? `blur(${blur.toFixed(1)}px)` : "";
          }
          if (layer2) {
            const altScale = 1 + depth * 0.095;
            layer2.style.transform = `translate3d(${(px * 0.45).toFixed(1)}px, ${(drift2 + py * 0.35).toFixed(1)}px, 0) scale(${altScale.toFixed(3)})`;
            layer2.style.filter = isDesktop && blur > 0.5 ? `blur(${(blur * 1.1).toFixed(1)}px)` : "";
          }
        }
      } else {
        if (layer1) {
          layer1.style.transform = "";
          layer1.style.filter = "";
          layer1.style.letterSpacing = "";
        }
        if (layer2) {
          layer2.style.transform = "";
          layer2.style.filter = "";
        }
      }
    }
  }

  function syncChrome(p) {
    const dark = p > 0.14;
    body.classList.toggle("is-dark", dark);
    updateAmbientSky(p);

    const tint = p < 0.15 ? 0 : Math.min(0.28, (p - 0.15) * 0.34);
    vignette?.style.setProperty("--vig-tint", tint.toFixed(3));
    metaTheme?.setAttribute("content", dark ? "#0B121D" : "#EFF1F3");

    if (scrubTime) {
      const secs = Math.min(10, Math.round(p * 10));
      scrubTime.textContent = `00:${String(secs).padStart(2, "0")}`;
    }
    if (scrubPhase) scrubPhase.textContent = phaseName(p);
    if (scrubberFill) scrubberFill.style.transform = `scaleX(${p.toFixed(4)})`;
    if (scrubberRange && !isDraggingScrubber) {
      scrubberRange.value = String(Math.round(p * 1000));
    }

    const active = activeBeatId(p);
    document.querySelectorAll(".nav-link").forEach((link) => {
      const match = link.dataset.beat === active;
      link.classList.toggle("is-active", match);
      if (match) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    document.querySelectorAll(".beat-dot").forEach((dot) => {
      const match = dot.dataset.beat === active;
      dot.classList.toggle("is-active", match);
      if (match) dot.setAttribute("aria-current", "location");
      else dot.removeAttribute("aria-current");
    });

    if (scrubAction) {
      const next = BEATS[active].next;
      scrubAction.dataset.beat = next;
      scrubAction.textContent = active === "contact" ? "Dawn ↑" : "Next ↓";
    }
  }

  /* ---------------- 4. Subtle Foreground 3D Atmosphere Canvas ---------------- */
  const PARTICLES = Array.from({ length: 38 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    r: i < 12 ? 1.8 + Math.random() * 2.2 : 0.7 + Math.random() * 1.4,
    vx: 0.004 + Math.random() * 0.01,
    vy: -0.005 - Math.random() * 0.012,
    phase: Math.random() * Math.PI * 2,
    depth: 0.4 + Math.random() * 1.1
  }));

  function resizeAtmo() {
    if (!atmoCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    atmoCanvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    atmoCanvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
  }

  let lastAtmoTime = 0;
  function renderAtmosphere(ts) {
    if (!atmoCtx || !atmoCanvas || motionPaused) return;
    const dt = lastAtmoTime ? Math.min(0.05, (ts - lastAtmoTime) / 1000) : 0.016;
    lastAtmoTime = ts;

    const w = atmoCanvas.width;
    const h = atmoCanvas.height;
    atmoCtx.clearRect(0, 0, w, h);

    const p = currentProgress;
    // Weights for Dawn mist / Golden dust motes / Night fireflies & faint foreground stars
    const dawnW = 1 - smoothstep(0.12, 0.3, p);
    const goldW = smoothstep(0.14, 0.28, p) * (1 - smoothstep(0.45, 0.62, p));
    const nightW = smoothstep(0.46, 0.68, p);

    for (let i = 0; i < PARTICLES.length; i++) {
      const pt = PARTICLES[i];
      pt.x += (pt.vx * dt * (0.6 + dawnW * 0.8)) + scrollVelocity * 0.0005 * pt.depth;
      pt.y += pt.vy * dt * (goldW + nightW * 0.65);

      if (pt.x > 1.08) pt.x = -0.08;
      if (pt.x < -0.08) pt.x = 1.08;
      if (pt.y < -0.05) pt.y = 1.05;
      if (pt.y > 1.05) pt.y = -0.05;

      const twinkle = 0.55 + 0.45 * Math.sin(ts * 0.0018 + pt.phase);
      const px = (pt.x - smoothPX * 0.025 * pt.depth) * w;
      const py = (pt.y - smoothPY * 0.02 * pt.depth) * h;

      if (dawnW > 0.05 && i < 8) {
        // Soft wide translucent Dawn mist wisps drifting along lower clouds
        const wy = (0.58 + (i / 8) * 0.38) * h;
        const rad = w * (0.14 + (i % 3) * 0.05);
        const grad = atmoCtx.createRadialGradient(px, wy, 0, px, wy, rad);
        grad.addColorStop(0, `rgba(255, 255, 255, ${(0.09 * dawnW).toFixed(3)})`);
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        atmoCtx.fillStyle = grad;
        atmoCtx.beginPath();
        atmoCtx.arc(px, wy, rad, 0, Math.PI * 2);
        atmoCtx.fill();
      }

      if (goldW > 0.05 && i >= 6 && i < 28) {
        // Warm golden sunlit dust motes
        const alpha = 0.38 * goldW * twinkle;
        const rad = pt.r * 2.2;
        const g = atmoCtx.createRadialGradient(px, py, 0, px, py, rad * 2);
        g.addColorStop(0, `rgba(255, 224, 170, ${alpha.toFixed(3)})`);
        g.addColorStop(1, "rgba(255, 200, 120, 0)");
        atmoCtx.fillStyle = g;
        atmoCtx.beginPath();
        atmoCtx.arc(px, py, rad * 2, 0, Math.PI * 2);
        atmoCtx.fill();
      }

      if (nightW > 0.05) {
        // Delicate warm fireflies low near the grass & faint celestial specks above
        const isFirefly = i < 14;
        const fy = isFirefly ? (0.58 + ((i * 7) % 10) * 0.036) * h + Math.sin(ts * 0.001 + pt.phase) * 14 : py;
        const alpha = (isFirefly ? 0.55 : 0.25) * nightW * twinkle;
        const rad = isFirefly ? pt.r * 1.9 : pt.r * 0.9;
        const g = atmoCtx.createRadialGradient(px, fy, 0, px, fy, rad * (isFirefly ? 3.2 : 1.8));
        if (isFirefly) {
          g.addColorStop(0, `rgba(246, 214, 148, ${alpha.toFixed(3)})`);
          g.addColorStop(1, "rgba(246, 214, 148, 0)");
        } else {
          g.addColorStop(0, `rgba(225, 236, 255, ${alpha.toFixed(3)})`);
          g.addColorStop(1, "rgba(225, 236, 255, 0)");
        }
        atmoCtx.fillStyle = g;
        atmoCtx.beginPath();
        atmoCtx.arc(px, fy, rad * (isFirefly ? 3.2 : 1.8), 0, Math.PI * 2);
        atmoCtx.fill();
      }
    }
  }

  /* ---------------- 5. Unified Smooth Animation Loop ---------------- */
  let lastScrollPos = 0;
  function mainLoop(ts) {
    const prev = currentProgress;
    currentProgress += (targetProgress - currentProgress) * (motionPaused ? 1 : 0.16);
    scrollVelocity = (currentProgress - prev) * 60;
    smoothPX += (pointerX - smoothPX) * 0.08;
    smoothPY += (pointerY - smoothPY) * 0.08;

    applySeek(currentProgress);
    updateBeats(currentProgress);
    syncChrome(currentProgress);

    if (!motionPaused) {
      renderAtmosphere(ts);
      rafId = requestAnimationFrame(mainLoop);
    } else {
      updateFallbackImage(currentProgress);
      rafId = null;
    }
  }

  function kickLoop() {
    if (motionPaused) {
      currentProgress = targetProgress;
      updateBeats(currentProgress);
      syncChrome(currentProgress);
      updateFallbackImage(currentProgress);
      return;
    }
    if (!rafId) rafId = requestAnimationFrame(mainLoop);
  }

  function onScroll() {
    if (isDraggingScrubber) return;
    targetProgress = computeProgress();
    const diff = targetProgress - lastScrollPos;
    lastScrollPos = targetProgress;
    if (Math.abs(diff) > 0) kickLoop();
  }

  function updateFallbackImage(p) {
    if (!fallbackImg) return;
    const nextSrc =
      p < 0.22
        ? "assets/poster-day.webp"
        : p < 0.5
          ? "assets/poster-dusk.webp"
          : "assets/poster-night.webp";
    if (!fallbackImg.getAttribute("src")?.endsWith(nextSrc)) {
      fallbackImg.src = nextSrc;
    }
  }

  function jumpToBeat(beatKey) {
    const b = BEATS[beatKey];
    if (!b) return;
    const y = b.jump * maxScrollY();
    window.scrollTo({ top: y, behavior: motionPaused ? "instant" : "smooth" });
  }

  // Hook up every [data-beat] nav link, dot, hero link, mobile sheet link, and scrubber Next button
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest?.("[data-beat]");
    if (!trigger) return;
    if (trigger.classList.contains("beat")) return; // ignore section clicks
    e.preventDefault();
    const key = trigger.dataset.beat;
    document.getElementById("mobile-menu")?.close();
    jumpToBeat(key);
  });

  if (scrubberRange) {
    const scrubTo = () => {
      const p = Number(scrubberRange.value) / 1000;
      targetProgress = p;
      currentProgress = p;
      window.scrollTo({ top: p * maxScrollY(), behavior: "instant" });
      applySeek(p);
      updateBeats(p);
      syncChrome(p);
      updateFallbackImage(p);
    };
    scrubberRange.addEventListener("pointerdown", () => (isDraggingScrubber = true));
    scrubberRange.addEventListener("input", scrubTo);
    window.addEventListener("pointerup", () => (isDraggingScrubber = false));
  }

  function updateMotionUI() {
    body.classList.toggle("reduced-motion", motionPaused);
    if (!motionToggle) return;
    motionToggle.classList.toggle("is-paused", motionPaused);
    const label = motionPaused ? "Resume cinematic motion" : "Pause cinematic motion";
    motionToggle.setAttribute("aria-label", label);
    motionToggle.setAttribute("title", label);
    if (motionLabel) motionLabel.textContent = motionPaused ? "Paused" : "Motion";
    if (motionPaused) {
      video?.classList.remove("is-ready");
    } else if (videoReady) {
      video?.classList.add("is-ready");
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
      pendingSeekTime = null;
      atmoCtx?.clearRect(0, 0, atmoCanvas.width, atmoCanvas.height);
      updateFallbackImage(currentProgress);
      updateBeats(currentProgress);
      announce("Cinematic motion paused.");
    } else {
      lastAtmoTime = 0;
      kickLoop();
      announce("Cinematic motion resumed.");
    }
  });

  prefersReduced.addEventListener("change", (e) => {
    motionPaused = e.matches;
    updateMotionUI();
    kickLoop();
  });

  if (finePointer.matches) {
    window.addEventListener(
      "pointermove",
      (e) => {
        pointerX = (e.clientX / window.innerWidth) * 2 - 1;
        pointerY = (e.clientY / window.innerHeight) * 2 - 1;
      },
      { passive: true }
    );
  }

  /* ---------------- 6. Work Filters, Right-Side Peek Plate & Drawers ---------------- */
  function setupFiltersAndDrawers() {
    const projectDialog = document.getElementById("project-dialog");
    const inquiryDialog = document.getElementById("inquiry-drawer");
    const mobileMenu = document.getElementById("mobile-menu");
    const peekPlate = document.getElementById("work-peek-plate");
    const peekImg = document.getElementById("work-peek-img");
    const peekRole = document.getElementById("work-peek-role");
    const peekSummary = document.getElementById("work-peek-summary");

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

    if (!("commandForElement" in HTMLButtonElement.prototype)) {
      document.getElementById("menu-open")?.addEventListener("click", () => mobileMenu?.showModal());
      document.getElementById("inquiry-open")?.addEventListener("click", () => inquiryDialog?.showModal());
    }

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

    const ledger = document.getElementById("projects-ledger");
    ledger?.addEventListener("pointerover", (e) => {
      const row = e.target.closest?.(".ledger-row");
      if (!row || !peekPlate) return;
      const proj = DATA.projects.find((p) => p.id === row.dataset.projectId);
      if (!proj) return;
      peekImg.style.backgroundImage = `url("${THEME_PREVIEWS[proj.theme] || "assets/poster-night.webp"}")`;
      peekRole.textContent = `${proj.role} · ${proj.year}`;
      peekSummary.textContent = proj.summary;
      peekPlate.classList.add("is-visible");
    });

    ledger?.addEventListener("pointerleave", () => {
      peekPlate?.classList.remove("is-visible");
    });

    ledger?.addEventListener("click", (e) => {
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
      visual.style.backgroundImage = `url("${THEME_PREVIEWS[proj.theme] || "assets/poster-night.webp"}")`;

      const live = document.getElementById("dialog-live");
      const repo = document.getElementById("dialog-repo");
      live.href = proj.liveUrl;
      repo.href = proj.repoUrl;
      live.textContent = proj.liveUrl === "#" ? "Live Demo (Placeholder) ↗" : "View Live Site ↗";
      repo.textContent = proj.repoUrl === "#" ? "Source Code (Placeholder) ↗" : "View Source ↗";

      peekPlate?.classList.remove("is-visible");
      projectDialog.showModal();
    });

    [projectDialog, inquiryDialog].forEach((dlg) => {
      dlg?.addEventListener("close", () => (dlg.returnValue = ""));
    });
  }

  /* ---------------- 7. Contact Actions ---------------- */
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
  setupVideo();
  resizeAtmo();

  targetProgress = computeProgress();
  currentProgress = targetProgress;
  updateBeats(currentProgress);
  syncChrome(currentProgress);

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener(
    "resize",
    () => {
      resizeAtmo();
      targetProgress = computeProgress();
      updateBeats(currentProgress);
      syncChrome(currentProgress);
    },
    { passive: true }
  );

  setupFiltersAndDrawers();
  setupContact();
  kickLoop();
})();
