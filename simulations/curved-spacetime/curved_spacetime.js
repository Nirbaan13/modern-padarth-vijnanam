/* Gravity Without the Rubber Sheet (Clean, Uncluttered Visuals)
   Tab 1: Two large readable clocks (High vs Low) + one flying bar/axle curving toward slower time
   Tab 2: 1919 Solar Eclipse: Real star position vs Apparent shifted star position as seen from Earth
*/

(function () {
  "use strict";

  const canvas = document.getElementById("gr-canvas");
  const ctx = canvas.getContext("2d");

  const massSlider = document.getElementById("mass-slider");
  const massOut = document.getElementById("mass-out");
  const narrator = document.getElementById("gr-narrator");
  const highRateOut = document.getElementById("gr-high-rate");
  const lowRateOut = document.getElementById("gr-low-rate");
  const shiftOut = document.getElementById("gr-shift");

  const state = {
    mode: "clocks", // 'clocks' | 'eclipse'
    massPct: 65,    // 0 .. 100
    highPhase: 0,
    lowPhase: 0,
    probeT: 0,      // 0 .. 1
    photonT: 0,     // 0 .. 1
    width: 900,
    height: 380,
    lastTime: 0,
  };

  function getLowClockRate() {
    // Schwarzschild-style slowdown: sqrt(1 - 0.65 * (massPct/100))
    const m = state.massPct / 100;
    return Math.sqrt(Math.max(0.15, 1 - 0.68 * m));
  }

  function updateUI() {
    const m = state.massPct;
    const lowRate = getLowClockRate();
    const shiftDeg = (m / 100) * 22;

    massOut.textContent =
      m === 0 ? "0% (Empty Space)" : m < 45 ? m + "% (Light Mass)" : m + "% (Heavy Star)";
    highRateOut.textContent = "100.0%";
    lowRateOut.textContent = (lowRate * 100).toFixed(1) + "%";
    shiftOut.textContent = shiftDeg.toFixed(1) + "° (scaled)";

    if (state.mode === "clocks") {
      if (m === 0) {
        narrator.innerHTML =
          "<strong>Zero Mass (Empty Space):</strong> Both clocks tick at <strong>100%</strong> speed. Because time flows evenly everywhere, the moving bar travels in a dead-straight line.";
      } else {
        narrator.innerHTML =
          "<strong>Mass = " + m + "%:</strong> The lower clock near the star slows down to <strong>" +
          (lowRate * 100).toFixed(0) +
          "%</strong> speed. Because the top edge advances faster than the bottom edge, the bar naturally tilts and curves downward toward the star!";
      }
    } else {
      if (m === 0) {
        narrator.innerHTML =
          "<strong>Zero Mass:</strong> Without the Sun's mass, starlight travels straight to Earth. The star appears right where it actually is.";
      } else {
        narrator.innerHTML =
          "<strong>1919 Eclipse Effect:</strong> The Sun's gravity bends the starlight inward. When astronomers on Earth look straight back along the incoming ray, the star appears shifted outward by <strong>" +
          shiftDeg.toFixed(1) +
          "&deg;</strong> (exaggerated here so you can see it clearly).";
      }
    }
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

  function drawBigClock(cx, cy, r, phase, color, title, pctText) {
    ctx.save();
    ctx.fillStyle = "rgba(10, 24, 36, 0.9)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 12 tick marks
    ctx.strokeStyle = "rgba(236, 243, 248, 0.25)";
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * (r - 6), cy - Math.cos(a) * (r - 6));
      ctx.lineTo(cx + Math.sin(a) * (r - 2), cy - Math.cos(a) * (r - 2));
      ctx.stroke();
    }

    // Moving clock hand
    const hx = cx + Math.sin(phase) * (r - 9);
    const hy = cy - Math.cos(phase) * (r - 9);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(hx, hy);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();

    // Label to the right
    ctx.textAlign = "left";
    ctx.fillStyle = "#ecf3f8";
    ctx.font = '600 12.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(title, cx + r + 12, cy - 3);
    ctx.fillStyle = color;
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(pctText, cx + r + 12, cy + 14);
    ctx.restore();
  }

  function drawClocksMode(W, H, dt) {
    const m = state.massPct / 100;
    const lowRate = getLowClockRate();
    state.highPhase += dt * 3.8;
    state.lowPhase += dt * 3.8 * lowRate;

    state.probeT += dt * 0.28;
    if (state.probeT > 1) state.probeT = 0;

    // Gentle time-dilation gradient glow rising from the massive surface at bottom
    if (m > 0.01) {
      const grad = ctx.createLinearGradient(0, H, 0, H * 0.18);
      grad.addColorStop(0, "rgba(232, 163, 92, " + (0.28 * m).toFixed(3) + ")");
      grad.addColorStop(1, "rgba(232, 163, 92, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Planet / Star curved horizon at bottom
    const horizonY = H - 36;
    ctx.fillStyle = m > 0.01 ? "#b5692c" : "#182b3a";
    ctx.beginPath();
    ctx.ellipse(W * 0.5, H + 110, W * 0.72, 148, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ecf3f8";
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(
      m > 0.01 ? "Massive Planet / Star Surface (Slower Time Zone)" : "Empty Space (No Mass)",
      W * 0.5,
      H - 12
    );

    // TWO BIG CLEAR CLOCKS on the left
    const clockX = 54;
    drawBigClock(clockX, 82, 24, state.highPhase, "#3ecfbe", "High Clock", "100% speed (fast)");
    drawBigClock(
      clockX,
      H - 102,
      24,
      state.lowPhase,
      m > 0.01 ? "#e8a35c" : "#3ecfbe",
      "Low Clock",
      (lowRate * 100).toFixed(0) + "% speed" + (m > 0.01 ? " (slower!)" : "")
    );

    // Flying spacecraft/axle path on the right 65% of canvas
    const startX = W * 0.34;
    const endX = W - 44;
    const startY = 86;
    const drop = m * (H - 178); // bends smoothly downward as mass increases!

    // Straight dashed reference line (zero gravity)
    ctx.strokeStyle = "rgba(147, 170, 185, 0.25)";
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, startY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#93aab9";
    ctx.font = '11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "right";
    ctx.fillText("Straight path (if no mass)", endX, startY - 10);

    // Curved geodesic trajectory
    ctx.strokeStyle = "#3ecfbe";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const f = i / 60;
      const x = startX + f * (endX - startX);
      const y = startY + drop * f * f;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Draw the moving "axle" perpendicular to the curve so you literally see top moving faster than bottom!
    const f = state.probeT;
    const px = startX + f * (endX - startX);
    const py = startY + drop * f * f;
    const dx = endX - startX;
    const dy = 2 * drop * f;
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);

    // Connecting axle bar
    ctx.strokeStyle = "#ecf3f8";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 18);
    ctx.stroke();

    // Top wheel (fast time = teal)
    ctx.fillStyle = "#3ecfbe";
    ctx.beginPath();
    ctx.arc(0, -18, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Bottom wheel (slow time = amber)
    ctx.fillStyle = m > 0.01 ? "#e8a35c" : "#3ecfbe";
    ctx.beginPath();
    ctx.arc(0, 18, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawEclipseMode(W, H, dt) {
    const m = state.massPct / 100;
    state.photonT += dt * 0.42;
    if (state.photonT > 1) state.photonT = 0;

    const sunX = W * 0.5;
    const sunY = H * 0.56;
    const earthX = W - 78;
    const earthY = H * 0.56;
    const starX = 76;
    const bendOffset = m * 88; // how much starlight curves around the Sun
    const starRealY = sunY - 52 + bendOffset * 0.45;
    const apexY = sunY - 62 - m * 16;

    // Sun in center
    if (m > 0.01) {
      const aura = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 70);
      aura.addColorStop(0, "rgba(232, 163, 92, 0.4)");
      aura.addColorStop(1, "rgba(232, 163, 92, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 70, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = m > 0.01 ? "#e8a35c" : "rgba(147, 170, 185, 0.25)";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ecf3f8";
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(m > 0.01 ? "Sun" : "No Mass", sunX, sunY + 42);

    // Earth on right
    ctx.fillStyle = "#6a9be8";
    ctx.beginPath();
    ctx.arc(earthX, earthY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ecf3f8";
    ctx.fillText("Earth", earthX, earthY + 28);

    // Quadratic Bezier curve for bent starlight: Star -> Control(sunX, apexY) -> Earth
    const cpX = sunX;
    const cpY = m > 0.01 ? apexY - m * 46 : (starRealY + earthY) * 0.5;

    ctx.strokeStyle = "#3ecfbe";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(starX, starRealY);
    ctx.quadraticCurveTo(cpX, cpY, earthX, earthY);
    ctx.stroke();

    // Tangent line from Earth straight back to Apparent Star Position!
    // At t=1 on quadratic bezier, tangent direction is (earthX - cpX, earthY - cpY)
    const tx = earthX - cpX;
    const ty = earthY - cpY;
    const scaleBack = (earthX - starX) / (tx || 1);
    const apparentY = earthY - ty * scaleBack;

    if (m > 0.02) {
      ctx.strokeStyle = "rgba(232, 163, 92, 0.65)";
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(earthX, earthY);
      ctx.lineTo(starX, apparentY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Apparent star ghost
      ctx.strokeStyle = "#e8a35c";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(starX, apparentY, 7, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#e8a35c";
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "left";
      ctx.fillText("Where Earth SEES the star", starX + 14, apparentY + 4);
    }

    // Real Star
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(starX, starRealY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3ecfbe";
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("Real Star", starX + 14, starRealY + 4);

    // Animated photon riding the curved ray
    const t = state.photonT;
    const mt = 1 - t;
    const px = mt * mt * starX + 2 * mt * t * cpX + t * t * earthX;
    const py = mt * mt * starRealY + 2 * mt * t * cpY + t * t * earthY;

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw(now) {
    const dt = Math.min(0.05, (now - (state.lastTime || now)) / 1000);
    state.lastTime = now;

    const W = state.width;
    const H = state.height;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#040d15");
    bg.addColorStop(1, "#081724");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (state.mode === "clocks") {
      drawClocksMode(W, H, dt);
    } else {
      drawEclipseMode(W, H, dt);
    }

    requestAnimationFrame(draw);
  }

  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      document.querySelectorAll(".mode-btn").forEach((b) => {
        const active = b.dataset.mode === state.mode;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      state.probeT = 0;
      state.photonT = 0;
      updateUI();
    });
  });

  massSlider.addEventListener("input", () => {
    state.massPct = Number(massSlider.value);
    document.querySelectorAll("[data-mass]").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.mass) === state.massPct);
    });
    updateUI();
  });

  document.querySelectorAll("[data-mass]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.massPct = Number(btn.dataset.mass);
      massSlider.value = String(state.massPct);
      document.querySelectorAll("[data-mass]").forEach((b) => b.classList.toggle("is-active", b === btn));
      updateUI();
    });
  });

  document.getElementById("btn-replay-gr").addEventListener("click", () => {
    state.probeT = 0;
    state.photonT = 0;
  });

  window.addEventListener("resize", resize);
  resize();
  updateUI();
  requestAnimationFrame(draw);
})();
