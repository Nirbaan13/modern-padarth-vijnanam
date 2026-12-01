/* Gravity Without the Rubber Sheet (General Relativity)
   Schwarzschild time dilation rate: dtau/dt = sqrt(1 - rs / r)
   Mode 1: Live ticking clock grid + probe curving toward slower time
   Mode 2: Starlight wavefronts tilting and bending by Einstein's deflection 4GM/(c^2 b)
*/

(function () {
  "use strict";

  const canvas = document.getElementById("gr-canvas");
  const ctx = canvas.getContext("2d");

  const massSlider = document.getElementById("mass-slider");
  const massOut = document.getElementById("mass-out");
  const impactSlider = document.getElementById("impact-slider");
  const impactOut = document.getElementById("impact-out");
  const btnToggleClocks = document.getElementById("btn-toggle-clocks");
  const narrator = document.getElementById("gr-narrator");

  const clockRateOut = document.getElementById("gr-clock-rate");
  const rsOut = document.getElementById("gr-rs");
  const deflectOut = document.getElementById("gr-deflect");

  const state = {
    mode: "clocks", // 'clocks' | 'lensing'
    mass: 1.0,      // scaled 0.15 .. 2.60
    impact: 95,     // impact parameter b in px
    showClocks: true,
    t: 0,
    clocks: [],
    probe: null,
    wavefronts: [],
    waveAccum: 0,
    width: 900,
    height: 420,
    lastTime: 0,
  };

  function getRs() {
    // Visual Schwarzschild radius in px
    return 10 + state.mass * 16;
  }

  function clockRateAt(r) {
    const rs = getRs();
    if (r <= rs * 1.04) return 0.15;
    return Math.sqrt(Math.max(0.02, 1 - rs / r));
  }

  function buildClockGrid() {
    state.clocks = [];
    const W = state.width;
    const H = state.height;
    const cx = W * 0.5;
    const cy = H * 0.54;
    const cols = W < 620 ? 7 : 11;
    const rows = 5;
    const padX = 56;
    const padY = 46;
    const dx = (W - padX * 2) / (cols - 1);
    const dy = (H - padY * 2) / (rows - 1);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = padX + c * dx;
        const y = padY + r * dy;
        const dist = Math.hypot(x - cx, y - cy);
        if (dist < 46) continue;
        state.clocks.push({ x, y, phase: 0 });
      }
    }
  }

  function launchProbe() {
    const W = state.width;
    const H = state.height;
    const cy = H * 0.54;
    state.probe = {
      x: 34,
      y: cy - state.impact,
      vx: 165,
      vy: 0,
      trail: [],
      done: false,
    };
  }

  function updateReadouts() {
    const rs = getRs();
    const rate = clockRateAt(Math.max(rs * 1.12, state.impact));
    // Einstein deflection in radians: 2 * rs / b (since rs = 2GM/c^2 -> 4GM/c^2b = 2*rs/b)
    const deflRad = (2 * rs) / Math.max(rs * 1.2, state.impact);
    const deflDeg = (deflRad * 180) / Math.PI;

    massOut.textContent = state.mass.toFixed(2) + "x Compact Star";
    impactOut.textContent = state.impact + " px";
    clockRateOut.textContent = (rate * 100).toFixed(1) + "% of deep space";
    rsOut.textContent = rs.toFixed(0) + " px (scaled)";
    deflectOut.textContent = deflDeg.toFixed(1) + "°";

    if (state.mode === "clocks") {
      narrator.innerHTML =
        "<strong>No rubber sheet needed:</strong> Look at the warm amber clocks near the star ticking at <strong>" +
        (rate * 100).toFixed(0) +
        "%</strong> speed compared to outer teal clocks. The probe curves inward purely because its straightest spacetime path bends toward slower time.";
    } else {
      narrator.innerHTML =
        "<strong>Bending starlight (Eddington 1919):</strong> Watch the bottom edge of each light wavefront slow down near the star while the top edge moves faster. That tilts the wave inward by <strong>" +
        deflDeg.toFixed(1) +
        "&deg;</strong>!";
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
    buildClockGrid();
    launchProbe();
  }

  function drawStar(cx, cy) {
    const rs = getRs();
    // Time-dilation amber aura
    const aura = ctx.createRadialGradient(cx, cy, rs * 0.6, cx, cy, rs * 5.2);
    aura.addColorStop(0, "rgba(232, 163, 92, 0.34)");
    aura.addColorStop(0.5, "rgba(232, 163, 92, 0.1)");
    aura.addColorStop(1, "rgba(232, 163, 92, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, rs * 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Central star/mass body
    const bodyR = Math.max(18, rs * 0.85);
    const sg = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, bodyR);
    sg.addColorStop(0, "#fff2d6");
    sg.addColorStop(0.6, "#e8a35c");
    sg.addColorStop(1, "#9c5620");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(cx, cy, bodyR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ecf3f8";
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Mass M", cx, cy + bodyR + 16);
  }

  function drawClocks(cx, cy, dt) {
    if (!state.showClocks) return;
    for (let i = 0; i < state.clocks.length; i++) {
      const cl = state.clocks[i];
      const dist = Math.hypot(cl.x - cx, cl.y - cy);
      const rate = clockRateAt(dist);
      cl.phase += dt * 3.4 * rate;

      // Color shifts smoothly from amber (slow near mass) to teal (fast far away)
      const slow = Math.max(0, Math.min(1, (1 - rate) * 3.2));
      const col = slow > 0.35 ? "rgba(232, 163, 92, 0.78)" : "rgba(62, 207, 190, 0.55)";

      ctx.strokeStyle = col;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cl.x, cl.y, 10, 0, Math.PI * 2);
      ctx.stroke();

      // Ticking hand
      const hx = cl.x + Math.sin(cl.phase) * 7.5;
      const hy = cl.y - Math.cos(cl.phase) * 7.5;
      ctx.beginPath();
      ctx.moveTo(cl.x, cl.y);
      ctx.lineTo(hx, hy);
      ctx.stroke();
    }
  }

  function stepAndDrawProbe(cx, cy, dt) {
    const p = state.probe;
    if (!p) return;

    const W = state.width;
    const H = state.height;
    const rs = getRs();
    const gm = rs * 19500; // gravitational strength scaled to visual rs

    if (!p.done) {
      const steps = 6;
      const h = dt / steps;
      for (let s = 0; s < steps; s++) {
        const dx = cx - p.x;
        const dy = cy - p.y;
        const r2 = dx * dx + dy * dy;
        const r = Math.sqrt(r2);
        if (r < Math.max(20, rs * 0.9)) {
          p.done = true;
          break;
        }
        const a = gm / (r2 * r);
        p.vx += dx * a * h;
        p.vy += dy * a * h;
        p.x += p.vx * h;
        p.y += p.vy * h;
      }
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 260) p.trail.shift();
      if (p.x > W + 30 || p.x < -30 || p.y > H + 30 || p.y < -30) {
        launchProbe();
      }
    }

    // Draw dashed "straight line if no mass" reference
    ctx.strokeStyle = "rgba(147, 170, 185, 0.24)";
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(34, cy - state.impact);
    ctx.lineTo(W - 24, cy - state.impact);
    ctx.stroke();
    ctx.setLineDash([]);

    // Probe curved geodesic trail
    if (p.trail.length > 1) {
      ctx.strokeStyle = "#3ecfbe";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < p.trail.length; i++) {
        if (i === 0) ctx.moveTo(p.trail[i].x, p.trail[i].y);
        else ctx.lineTo(p.trail[i].x, p.trail[i].y);
      }
      ctx.stroke();
    }

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function stepAndDrawLensing(cx, cy, dt) {
    const W = state.width;
    const rs = getRs();

    // Emit starlight wavefronts periodically
    state.waveAccum += dt * 1.45;
    while (state.waveAccum >= 1) {
      state.waveAccum -= 1;
      const pts = [];
      const halfSpan = 38;
      const segs = 14;
      for (let i = 0; i <= segs; i++) {
        const offset = -halfSpan + (2 * halfSpan * i) / segs;
        pts.push({
          x: 28,
          y: cy - state.impact + offset,
          vx: 190,
          vy: 0,
        });
      }
      state.wavefronts.push({ pts });
    }

    // Straight reference line
    ctx.strokeStyle = "rgba(147, 170, 185, 0.25)";
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(28, cy - state.impact);
    ctx.lineTo(W - 20, cy - state.impact);
    ctx.stroke();
    ctx.setLineDash([]);

    // Update wavefront points: coordinate speed of light slows near mass by (1 - rs/r) -> bends wavefront!
    const gmLight = rs * 22000;
    for (let i = state.wavefronts.length - 1; i >= 0; i--) {
      const wf = state.wavefronts[i];
      let offscreen = true;

      for (let j = 0; j < wf.pts.length; j++) {
        const pt = wf.pts[j];
        const dx = cx - pt.x;
        const dy = cy - pt.y;
        const r2 = Math.max(600, dx * dx + dy * dy);
        const r = Math.sqrt(r2);
        // Coordinate slowdown & GR deflection
        const rate = Math.max(0.35, 1 - rs / (r * 1.1));
        const a = gmLight / (r2 * r);
        pt.vx += dx * a * dt;
        pt.vy += dy * a * dt;
        const spd = Math.hypot(pt.vx, pt.vy) || 190;
        pt.vx = (pt.vx / spd) * 190 * rate;
        pt.vy = (pt.vy / spd) * 190 * rate;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.x < W + 40 && pt.y < state.height + 40 && pt.y > -40) offscreen = false;
      }

      if (offscreen) {
        state.wavefronts.splice(i, 1);
        continue;
      }

      // Draw tilted wavefront bar
      ctx.strokeStyle = "#3ecfbe";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let j = 0; j < wf.pts.length; j++) {
        if (j === 0) ctx.moveTo(wf.pts[j].x, wf.pts[j].y);
        else ctx.lineTo(wf.pts[j].x, wf.pts[j].y);
      }
      ctx.stroke();
    }
  }

  function draw(now) {
    const dt = Math.min(0.04, (now - (state.lastTime || now)) / 1000);
    state.lastTime = now;
    state.t += dt;

    const W = state.width;
    const H = state.height;
    const cx = W * 0.5;
    const cy = H * 0.54;

    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#040d15");
    bg.addColorStop(1, "#081724");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    drawClocks(cx, cy, dt);
    drawStar(cx, cy);

    if (state.mode === "clocks") {
      stepAndDrawProbe(cx, cy, dt);
    } else {
      stepAndDrawLensing(cx, cy, dt);
    }

    // Top label
    ctx.fillStyle = "#93aab9";
    ctx.font = '12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(
      state.mode === "clocks"
        ? "Amber clocks tick slower near mass -> path curves toward slower time"
        : "Bottom of light wavefront slows down near mass -> wave tilts inward",
      14,
      22
    );

    requestAnimationFrame(draw);
  }

  // Event listeners
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      document.querySelectorAll(".mode-btn").forEach((b) => {
        const active = b.dataset.mode === state.mode;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      state.wavefronts = [];
      launchProbe();
      updateReadouts();
    });
  });

  massSlider.addEventListener("input", () => {
    state.mass = Number(massSlider.value) / 100;
    updateReadouts();
  });

  impactSlider.addEventListener("input", () => {
    state.impact = Number(impactSlider.value);
    updateReadouts();
    launchProbe();
  });

  document.getElementById("btn-launch-gr").addEventListener("click", () => {
    state.wavefronts = [];
    launchProbe();
  });

  btnToggleClocks.addEventListener("click", () => {
    state.showClocks = !state.showClocks;
    btnToggleClocks.textContent = "Clock Grid: " + (state.showClocks ? "ON" : "OFF");
    btnToggleClocks.classList.toggle("is-active", state.showClocks);
  });

  window.addEventListener("resize", resize);
  resize();
  updateReadouts();
  requestAnimationFrame(draw);
})();
