/* How a Quantum Sensor Interferes
   Mode 1: Probe Photon Microscope (Feynman scattering) — lambda_probe / d
   Mode 2: Orthogonal State / Polarization Tagging (Durr-Nonn-Rempe) — angle theta
*/

(function () {
  "use strict";

  const canvas = document.getElementById("si-canvas");
  const ctx = canvas.getContext("2d");

  const lambdaSlider = document.getElementById("lambda-slider");
  const lambdaDisplay = document.getElementById("lambda-display");
  const angleSlider = document.getElementById("angle-slider");
  const angleDisplay = document.getElementById("angle-display");
  const panelMicroscope = document.getElementById("panel-microscope");
  const panelTagging = document.getElementById("panel-tagging");
  const narrator = document.getElementById("live-narrator");

  const distOut = document.getElementById("si-dist");
  const visOut = document.getElementById("si-vis");
  const thirdLabel = document.getElementById("si-third-label");
  const thirdOut = document.getElementById("si-third");
  const dualOut = document.getElementById("si-dual");

  const state = {
    mode: "microscope", // 'microscope' | 'tagging'
    lambdaRatio: 0.35,  // lambda_probe / d in [0.20, 2.60]
    tagAngleDeg: 90,    // 0..90 deg
    t: 0,
    width: 900,
    height: 410,
    lastTime: 0,
    events: [],         // animated scattering events in microscope mode
    nextEventAt: 0,
  };

  function sinc(x) {
    if (Math.abs(x) < 1e-6) return 1;
    return Math.sin(x) / x;
  }

  function getPhysics() {
    if (state.mode === "microscope") {
      // Optical resolution drops smoothly as lambda_probe grows past slit spacing d
      // D = exp(-(lambda / (1.05 * d))^2), V = sqrt(1 - D^2)
      const r = state.lambdaRatio;
      const D = Math.exp(-Math.pow(r / 1.05, 2));
      const V = Math.sqrt(Math.max(0, 1 - D * D));
      return { D, V };
    } else {
      const rad = (state.tagAngleDeg * Math.PI) / 180;
      const D = Math.sin(rad);
      const V = Math.cos(rad);
      return { D, V };
    }
  }

  function wavelengthColor(ratio) {
    // Map ratio 0.20 (UV/blue) -> 1.1 (green/teal) -> 2.6 (red/orange)
    const f = Math.max(0, Math.min(1, (ratio - 0.2) / 2.4));
    const hue = 220 - f * 215; // 220 (blue) -> 5 (red)
    return "hsl(" + Math.round(hue) + ", 85%, 64%)";
  }

  function updateUI() {
    const { D, V } = getPhysics();
    distOut.textContent = D.toFixed(2);
    visOut.textContent = V.toFixed(2);
    dualOut.textContent = (V * V + D * D).toFixed(2);

    if (state.mode === "microscope") {
      const r = state.lambdaRatio;
      const tag =
        r < 0.65 ? "Short (Sharp kick)" : r < 1.35 ? "Medium (Partial)" : "Long (Blurry, gentle)";
      lambdaDisplay.textContent = r.toFixed(2) + " d · " + tag;
      thirdLabel.textContent = "Photon momentum kick (h/λ)";
      thirdOut.textContent = r < 0.65 ? "Strong" : r < 1.35 ? "Moderate" : "Weak";

      if (r < 0.65) {
        narrator.innerHTML =
          "<strong>Short wavelength (λ = " + r.toFixed(2) + " d):</strong> High-energy blue probe photons pinpoint which slit the electron used — but each collision kicks the electron's phase randomly, washing out the interference stripes.";
      } else if (r < 1.35) {
        narrator.innerHTML =
          "<strong>Medium wavelength (λ = " + r.toFixed(2) + " d):</strong> The probe flash partially blurs across both slits. You only get partial which-path knowledge (D = " + D.toFixed(2) + "), so faint interference fringes survive (V = " + V.toFixed(2) + ").";
      } else {
        narrator.innerHTML =
          "<strong>Long wavelength (λ = " + r.toFixed(2) + " d):</strong> Gentle red photons barely disturb the electron — <em>but their wave is wider than both slits!</em> The detector sees one blurry glow and cannot tell Slit A from Slit B, so crisp interference stripes return.";
      }
    } else {
      const deg = state.tagAngleDeg;
      const tag =
        deg < 10 ? "Identical (No tag)" : deg > 80 ? "Perpendicular (Full tag)" : "Partial tilt";
      angleDisplay.textContent = deg + "° · " + tag;
      thirdLabel.textContent = "Wave overlap (cos θ)";
      thirdOut.textContent = Math.cos((deg * Math.PI) / 180).toFixed(2);

      if (deg < 10) {
        narrator.innerHTML =
          "<strong>Angle θ = " + deg + "° (No tag):</strong> Waves from Slit A and Slit B oscillate in the exact same direction, so crests and troughs cancel cleanly to form bright and dark stripes.";
      } else if (deg < 80) {
        narrator.innerHTML =
          "<strong>Angle θ = " + deg + "° (Partial tag):</strong> The two waves are partially tilted relative to each other. Only their aligned component (cos θ = " + V.toFixed(2) + ") can interfere, reducing stripe contrast.";
      } else {
        narrator.innerHTML =
          "<strong>Angle θ = " + deg + "° (Orthogonal tags, ZERO kick):</strong> Slit A is tagged horizontal (↔) and Slit B vertical (↕). Two perpendicular waves <em>cannot cancel each other</em> — interference vanishes completely with zero mechanical kick!";
      }
    }
  }

  function setMode(mode) {
    state.mode = mode;
    document.querySelectorAll(".mode-btn").forEach((b) => {
      const active = b.dataset.mode === mode;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", String(active));
    });
    panelMicroscope.classList.toggle("is-hidden", mode !== "microscope");
    panelTagging.classList.toggle("is-hidden", mode !== "tagging");
    updateUI();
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

  function drawResultPattern(x0, yTop, w, h, V) {
    // Draw the resulting interference intensity curve on the right side
    ctx.fillStyle = "rgba(10, 24, 36, 0.85)";
    ctx.strokeStyle = "rgba(125, 168, 190, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x0, yTop, w, h, 8);
    ctx.fill();
    ctx.stroke();

    const samples = 140;
    const padY = 18;
    const spanY = h - padY * 2;
    const baseX = x0 + 14;
    const maxAmp = w - 28;

    // Faint V=1 reference
    ctx.strokeStyle = "rgba(62, 207, 190, 0.22)";
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const u = -1 + (2 * i) / samples;
      const eA = Math.pow(sinc(Math.PI * 1.55 * (u + 0.11)), 2);
      const eB = Math.pow(sinc(Math.PI * 1.55 * (u - 0.11)), 2);
      const val = (eA + eB + 2 * Math.sqrt(eA * eB) * Math.cos(6 * Math.PI * u)) / 4;
      const px = baseX + val * maxAmp;
      const py = yTop + padY + (i / samples) * spanY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Active intensity curve
    ctx.strokeStyle = V > 0.5 ? "#3ecfbe" : "#e8a35c";
    ctx.fillStyle = V > 0.5 ? "rgba(62, 207, 190, 0.18)" : "rgba(232, 163, 92, 0.18)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(baseX, yTop + padY);
    for (let i = 0; i <= samples; i++) {
      const u = -1 + (2 * i) / samples;
      const eA = Math.pow(sinc(Math.PI * 1.55 * (u + 0.11)), 2);
      const eB = Math.pow(sinc(Math.PI * 1.55 * (u - 0.11)), 2);
      const val = (eA + eB + 2 * V * Math.sqrt(eA * eB) * Math.cos(6 * Math.PI * u)) / 4;
      const px = baseX + val * maxAmp;
      const py = yTop + padY + (i / samples) * spanY;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(baseX, yTop + padY + spanY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#8aa3b5";
    ctx.font = '11.5px "Sofia Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Screen Pattern", x0 + w / 2, yTop + h - 5);
  }

  function drawMicroscope(W, H, now) {
    const { D, V } = getPhysics();
    const mobile = W < 620;
    const cy = H * 0.5;
    const slitSep = Math.min(130, H * 0.34);
    const slitAY = cy - slitSep / 2;
    const slitBY = cy + slitSep / 2;
    const barrierX = W * 0.24;
    const lampX = W * 0.44;
    const lampY = H - 36;
    const patternX = W * 0.74;
    const patternW = W * 0.23;
    const probeCol = wavelengthColor(state.lambdaRatio);

    // Spawn a periodic electron + probe photon scattering event
    if (now > state.nextEventAt) {
      state.nextEventAt = now + 1350;
      const which = Math.random() < 0.5 ? "A" : "B";
      state.events.push({
        start: now,
        slit: which,
        kickAngle: (Math.random() - 0.5) * 0.85 * D,
      });
    }

    // Incoming electron plane waves (left of barrier)
    ctx.strokeStyle = "rgba(62, 207, 190, 0.32)";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const x = ((state.t * 55 + i * 32) % (barrierX - 24)) + 16;
      ctx.beginPath();
      ctx.moveTo(x, cy - slitSep * 0.9);
      ctx.lineTo(x, cy + slitSep * 0.9);
      ctx.stroke();
    }
    ctx.fillStyle = "#8aa3b5";
    ctx.font = (mobile ? 10.5 : 12) + 'px "Sofia Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Incoming electrons", barrierX * 0.5, cy - slitSep * 0.9 - 10);

    // Barrier with two slits
    ctx.fillStyle = "#2f4e63";
    const gap = 12;
    ctx.fillRect(barrierX - 4, 24, 8, slitAY - gap - 24);
    ctx.fillRect(barrierX - 4, slitAY + gap, 8, slitBY - gap - (slitAY + gap));
    ctx.fillRect(barrierX - 4, slitBY + gap, 8, H - 24 - (slitBY + gap));

    ctx.fillStyle = "#e7f0f6";
    ctx.textAlign = "right";
    ctx.fillText("Slit A", barrierX - 10, slitAY + 4);
    ctx.fillText("Slit B", barrierX - 10, slitBY + 4);

    // Probe lamp at bottom
    ctx.fillStyle = "#162d3d";
    ctx.strokeStyle = probeCol;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(lampX - 32, lampY - 12, 64, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = probeCol;
    ctx.textAlign = "center";
    ctx.font = '11.5px "Sofia Sans", sans-serif';
    ctx.fillText("Probe Lamp", lampX, lampY + 4);

    // Coherent ripples after barrier (scaled by V)
    if (V > 0.05) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(barrierX + 4, 24, patternX - barrierX - 16, H - 48);
      ctx.clip();
      const wl = 28;
      const off = (state.t * 36) % wl;
      for (let r = off; r < patternX - barrierX; r += wl) {
        const a = Math.max(0, (1 - r / (patternX - barrierX)) * 0.28 * V);
        ctx.strokeStyle = "rgba(62, 207, 190, " + a.toFixed(3) + ")";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(barrierX, slitAY, r, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(barrierX, slitBY, r, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Active scattering events
    for (let i = state.events.length - 1; i >= 0; i--) {
      const ev = state.events[i];
      const age = (now - ev.start) / 1300;
      if (age >= 1) {
        state.events.splice(i, 1);
        continue;
      }

      const sy = ev.slit === "A" ? slitAY : slitBY;
      const hitX = barrierX + 42;

      // Probe photon flying up from lamp to slit
      if (age < 0.35) {
        const f = age / 0.35;
        const px = lampX + (hitX - lampX) * f;
        const py = lampY - 12 + (sy - (lampY - 12)) * f;
        // Draw oscillating photon wave packet
        ctx.strokeStyle = probeCol;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const waveLenPx = Math.max(6, state.lambdaRatio * 14);
        for (let k = -12; k <= 12; k += 2) {
          const ox = px + k * 0.4;
          const oy = py + k * 0.8 + Math.sin(k * (6 / waveLenPx)) * 4;
          if (k === -12) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
        ctx.stroke();
      } else {
        // Collision halo (size = optical blur = lambda_probe!)
        const f2 = (age - 0.35) / 0.65;
        const blurRadius = Math.max(12, state.lambdaRatio * slitSep * 0.52);
        const haloAlpha = Math.max(0, (1 - f2) * 0.55);

        const hg = ctx.createRadialGradient(hitX, sy, 2, hitX, sy, blurRadius);
        hg.addColorStop(0, probeCol);
        hg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.save();
        ctx.globalAlpha = haloAlpha;
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(hitX, sy, blurRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Dashed optical resolution circle
        ctx.strokeStyle = probeCol;
        ctx.globalAlpha = Math.max(0, (1 - f2) * 0.75);
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(hitX, sy, blurRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        // Electron continuing with momentum kick
        const ex = hitX + f2 * (patternX - hitX - 18);
        const ey = sy + Math.tan(ev.kickAngle) * (ex - hitX);
        ctx.fillStyle = D > 0.5 ? "#ffd9a8" : "#3ecfbe";
        ctx.beginPath();
        ctx.arc(ex, ey, 4, 0, Math.PI * 2);
        ctx.fill();

        // Kick arrow if strong
        if (D > 0.35 && f2 < 0.45) {
          ctx.strokeStyle = "#e8a35c";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(hitX, sy);
          ctx.lineTo(hitX + 26, sy + Math.tan(ev.kickAngle) * 26);
          ctx.stroke();
        }
      }
    }

    // Resolution callout text
    ctx.fillStyle = probeCol;
    ctx.textAlign = "left";
    ctx.font = (mobile ? 10.5 : 12) + 'px "Sofia Sans", sans-serif';
    const blurMsg =
      state.lambdaRatio < 0.7
        ? "Flash size < slit gap → Slit A vs B resolved!"
        : state.lambdaRatio < 1.35
        ? "Flash size ≈ slit gap → Partially blurred"
        : "Flash size > slit gap → Blurs across BOTH slits!";
    ctx.fillText(blurMsg, barrierX + 14, 34);

    drawResultPattern(patternX, 24, patternW, H - 48, V);
  }

  function drawTagging(W, H) {
    const { V } = getPhysics();
    const mobile = W < 620;
    const rad = (state.tagAngleDeg * Math.PI) / 180;
    const cy = H * 0.5;
    const slitSep = Math.min(130, H * 0.34);
    const slitAY = cy - slitSep / 2;
    const slitBY = cy + slitSep / 2;
    const barrierX = W * 0.22;
    const patternX = W * 0.74;
    const patternW = W * 0.23;

    // Barrier
    ctx.fillStyle = "#2f4e63";
    const gap = 12;
    ctx.fillRect(barrierX - 4, 24, 8, slitAY - gap - 24);
    ctx.fillRect(barrierX - 4, slitAY + gap, 8, slitBY - gap - (slitAY + gap));
    ctx.fillRect(barrierX - 4, slitBY + gap, 8, H - 24 - (slitBY + gap));

    // Tagging plates at Slit A (0 deg) and Slit B (theta deg)
    const tagX = barrierX + 18;
    // Slit A tagger (horizontal <->)
    ctx.fillStyle = "rgba(62, 207, 190, 0.16)";
    ctx.strokeStyle = "#3ecfbe";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(tagX - 8, slitAY - 16, 16, 32, 4);
    ctx.fill();
    ctx.stroke();

    // Slit B tagger (rotated by theta)
    ctx.fillStyle = "rgba(232, 163, 92, 0.16)";
    ctx.strokeStyle = "#e8a35c";
    ctx.beginPath();
    ctx.roundRect(tagX - 8, slitBY - 16, 16, 32, 4);
    ctx.fill();
    ctx.stroke();

    // Polarization orientation icons left of barrier
    drawPolDial(barrierX - 48, slitAY, 0, "#3ecfbe", "Slit A (0°)");
    drawPolDial(barrierX - 48, slitBY, rad, "#e8a35c", "Slit B (" + state.tagAngleDeg + "°)");

    // Animated waves emerging from Slit A and Slit B showing 3D tilt projection
    const startX = tagX + 12;
    const endX = patternX - 18;
    const len = endX - startX;

    // Wave A (purely in-plane vertical ribbon, 0 deg)
    ctx.strokeStyle = "#3ecfbe";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let x = 0; x <= len; x += 3) {
      const phase = x * 0.075 - state.t * 5.2;
      const amp = Math.sin(phase) * 18;
      const px = startX + x;
      const py = slitAY + (cy - slitAY) * (x / len) * 0.55 + amp;
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Wave B (tilted out of plane by theta: y-component scales by cos(theta), depth skew scales by sin(theta))
    ctx.strokeStyle = "#e8a35c";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let x = 0; x <= len; x += 3) {
      const phase = x * 0.075 - state.t * 5.2 + Math.PI; // out of phase to test cancellation!
      const s = Math.sin(phase) * 18;
      const dy = s * Math.cos(rad);
      const dxSkew = s * Math.sin(rad) * 0.55;
      const px = startX + x + dxSkew;
      const py = slitBY + (cy - slitBY) * (x / len) * 0.55 + dy;
      if (x === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Explanatory label at top
    ctx.fillStyle = "#e7f0f6";
    ctx.font = (mobile ? 10.5 : 12.5) + 'px "Sofia Sans", sans-serif';
    ctx.textAlign = "left";
    const msg =
      state.tagAngleDeg < 10
        ? "Aligned waves (0°) → Crest & trough CANCEL (dark fringes!)"
        : state.tagAngleDeg > 80
        ? "Perpendicular waves (90°) → Cannot cancel (NO dark fringes!)"
        : "Tilted by " + state.tagAngleDeg + "° → Partial overlap cos θ = " + V.toFixed(2);
    ctx.fillText(msg, barrierX + 12, 34);

    drawResultPattern(patternX, 24, patternW, H - 48, V);
  }

  function drawPolDial(cx, cy, rad, color, label) {
    ctx.save();
    ctx.strokeStyle = "rgba(125, 168, 190, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Double-headed arrow at angle rad
    const dx = Math.sin(rad) * 13;
    const dy = -Math.cos(rad) * 13;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - dx, cy - dy);
    ctx.lineTo(cx + dx, cy + dy);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = '11px "Sofia Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(label, cx, cy + 32);
    ctx.restore();
  }

  function draw(now) {
    const dt = Math.min(0.05, (now - (state.lastTime || now)) / 1000);
    state.lastTime = now;
    state.t += dt;

    const W = state.width;
    const H = state.height;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#051019");
    bg.addColorStop(1, "#081824");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (state.mode === "microscope") {
      drawMicroscope(W, H, now);
    } else {
      drawTagging(W, H);
    }

    requestAnimationFrame(draw);
  }

  // Event bindings
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => setMode(btn.dataset.mode));
  });

  lambdaSlider.addEventListener("input", () => {
    state.lambdaRatio = Number(lambdaSlider.value) / 100;
    document.querySelectorAll("[data-lambda]").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.lambda) === Number(lambdaSlider.value));
    });
    updateUI();
  });

  document.querySelectorAll("[data-lambda]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const v = Number(btn.dataset.lambda);
      lambdaSlider.value = String(v);
      state.lambdaRatio = v / 100;
      document.querySelectorAll("[data-lambda]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      updateUI();
    });
  });

  angleSlider.addEventListener("input", () => {
    state.tagAngleDeg = Number(angleSlider.value);
    document.querySelectorAll("[data-angle]").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.angle) === state.tagAngleDeg);
    });
    updateUI();
  });

  document.querySelectorAll("[data-angle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const v = Number(btn.dataset.angle);
      angleSlider.value = String(v);
      state.tagAngleDeg = v;
      document.querySelectorAll("[data-angle]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      updateUI();
    });
  });

  window.addEventListener("resize", resize);

  resize();
  updateUI();
  requestAnimationFrame(draw);
})();
