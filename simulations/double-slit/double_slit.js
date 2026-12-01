/* Double-Slit Experiment: Physical Sensor vs. Observer Myth
   Exact density-matrix interference model:
   P(u) = E_A(u) + E_B(u) + 2 * V * sqrt(E_A(u) * E_B(u)) * cos(omega * u)
   with V = sqrt(1 - D^2), where D = physical slit sensor coupling in [0, 1].
*/

(function () {
  "use strict";

  const canvas = document.getElementById("ds-canvas");
  const ctx = canvas.getContext("2d");

  const sensorSlider = document.getElementById("sensor-slider");
  const sensorDisplay = document.getElementById("sensor-display");
  const mythBanner = document.getElementById("myth-banner");
  const hitsOut = document.getElementById("hits-out");
  const distOut = document.getElementById("dist-out");
  const visOut = document.getElementById("vis-out");
  const dualOut = document.getElementById("dual-out");

  const BINS = 140;
  const MAX_RENDERED_DOTS = 3200;
  const SLIT_OFFSET_U = 0.11;
  const DIFFRACTION_ALPHA = 1.65;
  const FRINGE_OMEGA = 6.2 * Math.PI;

  const state = {
    coupling: 0,          // 0..1 (physical slit sensor coupling = D)
    slits: "both",        // 'both' | 'A' | 'B'
    observer: "human",    // 'human' | 'computer' | 'nobody' (zero physical effect!)
    rate: "stream",       // 'single' | 'stream' | 'fast'
    hits: 0,
    sensorClicksA: 0,
    sensorClicksB: 0,
    bins: new Float64Array(BINS),
    dots: [],             // { u, xJitter, tagged, slit, bornAt }
    particles: [],        // active traveling quanta
    flashes: [],          // brief sensor flashes at slits
    wavePhase: 0,
    emitAccum: 0,
    cdf: new Float64Array(BINS),
    pdf: new Float64Array(BINS),
    pdfRef: new Float64Array(BINS),
    width: 900,
    height: 410,
    lastTime: 0,
  };

  function sinc(x) {
    if (Math.abs(x) < 1e-6) return 1;
    return Math.sin(x) / x;
  }

  function singleSlitEnvelope(u, centerU) {
    const s = sinc(Math.PI * DIFFRACTION_ALPHA * (u - centerU));
    return s * s;
  }

  function getDuality() {
    if (state.slits !== "both") {
      return { D: 1, V: 0 };
    }
    const D = state.coupling;
    const V = Math.sqrt(Math.max(0, 1 - D * D));
    return { D, V };
  }

  function evalProbability(u, slitsMode, V) {
    const eA = singleSlitEnvelope(u, -SLIT_OFFSET_U);
    const eB = singleSlitEnvelope(u, SLIT_OFFSET_U);
    if (slitsMode === "A") return eA;
    if (slitsMode === "B") return eB;
    return eA + eB + 2 * V * Math.sqrt(eA * eB) * Math.cos(FRINGE_OMEGA * u);
  }

  function rebuildDistributions() {
    const { V } = getDuality();
    let sum = 0;
    let sumRef = 0;
    for (let i = 0; i < BINS; i++) {
      const u = -1 + (2 * (i + 0.5)) / BINS;
      const p = Math.max(0, evalProbability(u, state.slits, V));
      const pRef = Math.max(0, evalProbability(u, "both", 1));
      state.pdf[i] = p;
      state.pdfRef[i] = pRef;
      sum += p;
      sumRef += pRef;
    }
    let acc = 0;
    for (let i = 0; i < BINS; i++) {
      state.pdf[i] /= sum || 1;
      state.pdfRef[i] /= sumRef || 1;
      acc += state.pdf[i];
      state.cdf[i] = acc;
    }
    state.cdf[BINS - 1] = 1;
  }

  function sampleU() {
    const r = Math.random();
    let lo = 0;
    let hi = BINS - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (state.cdf[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    const jitter = (Math.random() - 0.5) * (2 / BINS);
    return Math.max(-0.99, Math.min(0.99, -1 + (2 * (lo + 0.5)) / BINS + jitter));
  }

  function recordHit(u, tagged, slit, now) {
    const bin = Math.max(0, Math.min(BINS - 1, Math.floor(((u + 1) * 0.5) * BINS)));
    state.bins[bin] += 1;
    state.hits += 1;

    state.dots.push({
      u,
      xJitter: (Math.random() - 0.5) * 0.82,
      tagged,
      slit,
      bornAt: now,
    });
    if (state.dots.length > MAX_RENDERED_DOTS) {
      state.dots.shift();
    }
    hitsOut.textContent = state.hits.toLocaleString();
  }

  function spawnQuantum(now) {
    const targetU = sampleU();
    let slit = "both";
    let tagged = false;

    if (state.slits === "A") {
      slit = "A";
    } else if (state.slits === "B") {
      slit = "B";
    } else {
      // Physical sensor physically interacts with probability = coupling
      if (Math.random() < state.coupling) {
        tagged = true;
        // Weight which slit slightly toward the hit side for visual plausibility
        const pA = singleSlitEnvelope(targetU, -SLIT_OFFSET_U);
        const pB = singleSlitEnvelope(targetU, SLIT_OFFSET_U);
        slit = Math.random() < pA / (pA + pB + 1e-9) ? "A" : "B";
      }
    }

    state.particles.push({
      progress: 0,
      speed: state.rate === "fast" ? 1.55 : state.rate === "single" ? 0.58 : 1.05,
      targetU,
      slit,
      tagged,
      flashed: false,
      bornAt: now,
    });
  }

  function fireBurst(count) {
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      const u = sampleU();
      let tagged = false;
      let slit = state.slits;
      if (state.slits === "both" && Math.random() < state.coupling) {
        tagged = true;
        slit = Math.random() < 0.5 ? "A" : "B";
        if (slit === "A") state.sensorClicksA += 1;
        else state.sensorClicksB += 1;
      }
      recordHit(u, tagged, slit, now);
    }
  }

  function clearScreen() {
    state.hits = 0;
    state.sensorClicksA = 0;
    state.sensorClicksB = 0;
    state.bins.fill(0);
    state.dots = [];
    state.particles = [];
    state.flashes = [];
    hitsOut.textContent = "0";
  }

  function updateReadouts() {
    const { D, V } = getDuality();
    const pct = Math.round(state.coupling * 100);
    sensorDisplay.textContent =
      pct === 0 ? "0% (Off)" : pct === 100 ? "100% (Full)" : pct + "% (Partial)";
    sensorSlider.setAttribute("aria-valuenow", String(pct));

    distOut.textContent = D.toFixed(2);
    visOut.textContent = V.toFixed(2);
    dualOut.textContent = (V * V + D * D).toFixed(2);
  }

  function setSensorCoupling(pct, resetDots) {
    state.coupling = Math.max(0, Math.min(1, pct / 100));
    sensorSlider.value = String(Math.round(pct));

    document.querySelectorAll("[data-sensor]").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.sensor) === Math.round(pct));
    });

    rebuildDistributions();
    updateReadouts();
    if (resetDots) clearScreen();
  }

  function setObserver(mode) {
    state.observer = mode;
    document.querySelectorAll("[data-observer]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.observer === mode);
    });

    const labels = {
      human: "Human watching live",
      computer: "Computer logging silently (unread)",
      nobody: "Empty room (nobody watching)",
    };

    mythBanner.innerHTML =
      "<strong>Observer check:</strong> " +
      labels[mode] +
      " &mdash; <em>zero change to D, V, or the pattern.</em> Only the physical slit sensor affects the physics.";
    mythBanner.classList.remove("is-flash");
    void mythBanner.offsetWidth;
    mythBanner.classList.add("is-flash");
    setTimeout(() => mythBanner.classList.remove("is-flash"), 900);
  }

  function setSlits(mode) {
    state.slits = mode;
    document.querySelectorAll("[data-slits]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.slits === mode);
    });
    rebuildDistributions();
    updateReadouts();
    clearScreen();
  }

  function setRate(rate) {
    state.rate = rate;
    document.querySelectorAll("[data-rate]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.rate === rate);
    });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = rect.width;
    state.height = rect.height;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    const dt = Math.min(0.05, (now - (state.lastTime || now)) / 1000);
    state.lastTime = now;
    state.wavePhase += dt * 4.2;

    // Emit particles based on rate
    if (state.rate === "stream") {
      state.emitAccum += dt * 11;
    } else if (state.rate === "fast") {
      state.emitAccum += dt * 42;
    }
    while (state.emitAccum >= 1) {
      state.emitAccum -= 1;
      spawnQuantum(now);
    }

    const W = state.width;
    const H = state.height;
    const mobile = W < 620;
    const padTop = 38;
    const padBot = 24;
    const cy = padTop + (H - padTop - padBot) * 0.5;
    const screenSpan = (H - padTop - padBot) * 0.88;
    const slitSep = screenSpan * 0.24;
    const slitAY = cy - slitSep * 0.5;
    const slitBY = cy + slitSep * 0.5;
    const slitHalfGap = Math.max(6, screenSpan * 0.032);

    const emitterX = W * 0.08;
    const barrierX = W * 0.34;
    const sensorX = barrierX + 16;
    const screenX = W * 0.72;
    const screenW = mobile ? 14 : 20;
    const histX = screenX + screenW + 12;
    const histW = W - histX - 16;

    // Background
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#051019");
    bg.addColorStop(1, "#081824");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Top status bar
    ctx.fillStyle = "rgba(6, 16, 24, 0.72)";
    ctx.fillRect(0, 0, W, 30);
    ctx.font = (mobile ? 11 : 12.5) + 'px "Sofia Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillStyle = "#8aa3b5";
    const { V } = getDuality();
    const physicsStatus =
      state.slits !== "both"
        ? "Single slit open — diffraction envelope only"
        : state.coupling === 0
        ? "No slit sensor — coherent wave interference (V = 1.00)"
        : state.coupling >= 0.99
        ? "Full slit sensor — which-path recorded, interference gone (V = 0.00)"
        : "Partial slit sensor — partial decoherence (V = " + V.toFixed(2) + ")";
    ctx.fillText(physicsStatus, 12, 19);

    ctx.textAlign = "right";
    ctx.fillStyle = "#3ecfbe";
    const obsShort =
      state.observer === "human"
        ? "Watching: Human eyes"
        : state.observer === "computer"
        ? "Watching: Computer log"
        : "Watching: Empty room";
    ctx.fillText(obsShort, W - 12, 19);

    // Subtle coherent interference wave ripples between barrier and screen
    if (state.slits === "both" && V > 0.03) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(barrierX + 3, padTop, screenX - barrierX - 3, H - padTop - padBot);
      ctx.clip();

      const maxR = screenX - barrierX + 40;
      const wavelength = mobile ? 22 : 28;
      const offset = (state.wavePhase * 6) % wavelength;

      ctx.lineWidth = 1.1;
      for (let r = offset; r < maxR; r += wavelength) {
        const alpha = Math.max(0, (1 - r / maxR) * 0.24 * V);
        ctx.strokeStyle = "rgba(62, 207, 190, " + alpha.toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(barrierX, slitAY, r, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(barrierX, slitBY, r, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Emitter
    const emGlow = ctx.createRadialGradient(emitterX, cy, 2, emitterX, cy, 22);
    emGlow.addColorStop(0, "rgba(62, 207, 190, 0.9)");
    emGlow.addColorStop(1, "rgba(62, 207, 190, 0)");
    ctx.fillStyle = emGlow;
    ctx.beginPath();
    ctx.arc(emitterX, cy, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#122a3a";
    ctx.strokeStyle = "#3ecfbe";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(emitterX - 18, cy - 11, 24, 22, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#8aa3b5";
    ctx.font = (mobile ? 10.5 : 12) + 'px "Sofia Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Emitter", emitterX - 6, cy + 28);

    // Double-slit barrier wall
    ctx.fillStyle = "#2d4c61";
    const wallTop = padTop + 8;
    const wallBot = H - padBot - 8;
    const wallW = 6;

    const openA = state.slits === "both" || state.slits === "A";
    const openB = state.slits === "both" || state.slits === "B";

    // Draw segments around slits
    ctx.fillRect(barrierX - wallW / 2, wallTop, wallW, slitAY - slitHalfGap - wallTop);
    ctx.fillRect(barrierX - wallW / 2, slitAY + slitHalfGap, wallW, slitBY - slitHalfGap - (slitAY + slitHalfGap));
    ctx.fillRect(barrierX - wallW / 2, slitBY + slitHalfGap, wallW, wallBot - (slitBY + slitHalfGap));

    // Shutter bars for closed slits
    ctx.fillStyle = "#e57a73";
    if (!openA) {
      ctx.fillRect(barrierX - wallW / 2 - 1, slitAY - slitHalfGap, wallW + 2, slitHalfGap * 2);
    }
    if (!openB) {
      ctx.fillRect(barrierX - wallW / 2 - 1, slitBY - slitHalfGap, wallW + 2, slitHalfGap * 2);
    }

    // Slit labels
    ctx.fillStyle = "#8aa3b5";
    ctx.textAlign = "right";
    ctx.font = (mobile ? 10 : 11.5) + 'px "Sofia Sans", sans-serif';
    ctx.fillText("Slit A", barrierX - 9, slitAY + 4);
    ctx.fillText("Slit B", barrierX - 9, slitBY + 4);

    // Physical Which-Path Sensor visual behind slits
    if (state.slits === "both") {
      const c = state.coupling;
      if (c > 0.01) {
        // Active sensor field glow
        [slitAY, slitBY].forEach((sy) => {
          const sg = ctx.createRadialGradient(sensorX, sy, 1, sensorX, sy, 18);
          sg.addColorStop(0, "rgba(232, 163, 92, " + (0.65 * c).toFixed(3) + ")");
          sg.addColorStop(1, "rgba(232, 163, 92, 0)");
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(sensorX, sy, 18, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#e8a35c";
          ctx.beginPath();
          ctx.arc(sensorX, sy, 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = "#e8a35c";
        ctx.textAlign = "left";
        ctx.font = (mobile ? 10 : 11.5) + 'px "Sofia Sans", sans-serif';
        ctx.fillText("Sensor " + Math.round(c * 100) + "%", sensorX + 7, slitAY - 14);
      } else {
        ctx.strokeStyle = "rgba(138, 163, 181, 0.35)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(sensorX, slitAY, 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sensorX, slitBY, 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(138, 163, 181, 0.65)";
        ctx.textAlign = "left";
        ctx.font = (mobile ? 10 : 11) + 'px "Sofia Sans", sans-serif';
        ctx.fillText("Sensor OFF", sensorX + 7, slitAY - 14);
      }
    }

    // Update & draw active traveling quanta
    const splitT = (barrierX - emitterX) / (screenX - emitterX);
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.progress += dt * p.speed;

      if (p.progress >= 1) {
        recordHit(p.targetU, p.tagged, p.slit, now);
        state.particles.splice(i, 1);
        continue;
      }

      const targetY = cy + p.targetU * (screenSpan * 0.5);

      if (p.progress < splitT) {
        const f = p.progress / splitT;
        const x = emitterX + f * (barrierX - emitterX);
        const y = cy;
        ctx.fillStyle = "rgba(62, 207, 190, 0.85)";
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Passed barrier
        if (p.tagged && !p.flashed) {
          p.flashed = true;
          if (p.slit === "A") state.sensorClicksA += 1;
          else state.sensorClicksB += 1;
          state.flashes.push({
            x: sensorX,
            y: p.slit === "A" ? slitAY : slitBY,
            bornAt: now,
          });
        }

        const f = (p.progress - splitT) / (1 - splitT);
        const x = barrierX + f * (screenX - barrierX);

        if (p.slit === "both") {
          // Coherent wave-packet visualization: soft dual paths converging
          const yA = slitAY + f * (targetY - slitAY);
          const yB = slitBY + f * (targetY - slitBY);
          ctx.fillStyle = "rgba(62, 207, 190, 0.5)";
          ctx.beginPath();
          ctx.arc(x, yA, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(x, yB, 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const startY = p.slit === "A" ? slitAY : slitBY;
          const y = startY + f * (targetY - startY);
          ctx.fillStyle = p.tagged ? "rgba(232, 163, 92, 0.92)" : "rgba(106, 155, 232, 0.9)";
          ctx.beginPath();
          ctx.arc(x, y, 3.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Draw sensor interaction flashes
    for (let i = state.flashes.length - 1; i >= 0; i--) {
      const fl = state.flashes[i];
      const age = (now - fl.bornAt) / 360;
      if (age >= 1) {
        state.flashes.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = "rgba(232, 163, 92, " + (1 - age).toFixed(3) + ")";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, 4 + age * 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Back detection screen plate
    const screenTop = cy - screenSpan * 0.5;
    ctx.fillStyle = "#0b1e2c";
    ctx.strokeStyle = "rgba(125, 168, 190, 0.4)";
    ctx.lineWidth = 1;
    ctx.fillRect(screenX, screenTop, screenW, screenSpan);
    ctx.strokeRect(screenX, screenTop, screenW, screenSpan);

    // Accumulated hits on the back screen
    for (let i = 0; i < state.dots.length; i++) {
      const d = state.dots[i];
      const dx = screenX + screenW * 0.5 + d.xJitter * (screenW * 0.45);
      const dy = cy + d.u * (screenSpan * 0.5);
      const fresh = Math.max(0, 1 - (now - d.bornAt) / 450);
      if (d.tagged) {
        ctx.fillStyle = fresh > 0 ? "#ffd9a8" : "rgba(232, 163, 92, 0.72)";
      } else {
        ctx.fillStyle = fresh > 0 ? "#ffffff" : "rgba(62, 207, 190, 0.72)";
      }
      ctx.beginPath();
      ctx.arc(dx, dy, fresh > 0 ? 2.4 : 1.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Histogram & theoretical curve panel
    let maxBin = 0;
    let maxPdf = 0;
    for (let i = 0; i < BINS; i++) {
      if (state.bins[i] > maxBin) maxBin = state.bins[i];
      if (state.pdf[i] > maxPdf) maxPdf = state.pdf[i];
      if (state.pdfRef[i] > maxPdf) maxPdf = state.pdfRef[i];
    }

    const binH = screenSpan / BINS;

    // Measured histogram bars
    if (maxBin > 0) {
      ctx.fillStyle = state.coupling > 0.5 && state.slits === "both"
        ? "rgba(232, 163, 92, 0.36)"
        : "rgba(62, 207, 190, 0.36)";
      for (let i = 0; i < BINS; i++) {
        const v = state.bins[i] / maxBin;
        if (v <= 0) continue;
        const y = screenTop + i * binH;
        ctx.fillRect(histX, y, v * histW * 0.92, Math.max(1, binH + 0.3));
      }
    }

    // Faint reference curve (pure V=1 interference) when sensor is active
    if (state.slits === "both" && state.coupling > 0.05) {
      ctx.strokeStyle = "rgba(62, 207, 190, 0.28)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (let i = 0; i < BINS; i++) {
        const x = histX + (state.pdfRef[i] / (maxPdf || 1)) * histW * 0.92;
        const y = screenTop + (i + 0.5) * binH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Active theoretical quantum probability curve P(y)
    ctx.strokeStyle = state.coupling > 0.5 && state.slits === "both" ? "#e8a35c" : "#3ecfbe";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < BINS; i++) {
      const x = histX + (state.pdf[i] / (maxPdf || 1)) * histW * 0.92;
      const y = screenTop + (i + 0.5) * binH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Axis labels under screen & histogram
    ctx.fillStyle = "#8aa3b5";
    ctx.font = (mobile ? 10 : 11.5) + 'px "Sofia Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Screen", screenX + screenW * 0.5, H - 7);
    ctx.textAlign = "left";
    ctx.fillText("Probability P(y)", histX, H - 7);

    requestAnimationFrame(draw);
  }

  // Event listeners
  sensorSlider.addEventListener("input", () => {
    setSensorCoupling(Number(sensorSlider.value), false);
  });

  sensorSlider.addEventListener("change", () => {
    clearScreen();
  });

  document.querySelectorAll("[data-sensor]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setSensorCoupling(Number(btn.dataset.sensor), true);
    });
  });

  document.querySelectorAll("[data-observer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setObserver(btn.dataset.observer);
    });
  });

  document.querySelectorAll("[data-slits]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setSlits(btn.dataset.slits);
    });
  });

  document.querySelectorAll("[data-rate]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setRate(btn.dataset.rate);
    });
  });

  document.getElementById("btn-fire-one").addEventListener("click", () => {
    spawnQuantum(performance.now());
  });

  document.getElementById("btn-burst").addEventListener("click", () => {
    fireBurst(500);
  });

  document.getElementById("btn-clear").addEventListener("click", () => {
    clearScreen();
  });

  window.addEventListener("resize", resize);

  // Initialize
  resize();
  rebuildDistributions();
  updateReadouts();
  requestAnimationFrame(draw);
})();
