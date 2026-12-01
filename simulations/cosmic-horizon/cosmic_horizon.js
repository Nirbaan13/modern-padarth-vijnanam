/* Expanding Universe & Cosmic Horizons
   Flat Lambda-CDM Friedmann solver:
   H(a) = H0 * sqrt(Omega_r * a^-4 + Omega_m * a^-3 + Omega_L)
   with Omega_m = 1 - Omega_L - Omega_r, Omega_r = 9.2e-5.
   Units: time in Gyr, distance in Gly (so c = 1 Gly/Gyr).
   H0 in Gyr^-1 = H0_km_s_Mpc / 977.8.
*/

(function () {
  "use strict";

  const canvas = document.getElementById("ch-canvas");
  const ctx = canvas.getContext("2d");

  const h0Slider = document.getElementById("h0-slider");
  const h0Out = document.getElementById("h0-out");
  const lambdaSlider = document.getElementById("lambda-slider");
  const lambdaOut = document.getElementById("lambda-out");
  const distSlider = document.getElementById("dist-slider");
  const distOut = document.getElementById("dist-out");
  const narrator = document.getElementById("ch-narrator");

  const statAge = document.getElementById("stat-age");
  const statObs = document.getElementById("stat-obs");
  const statHubble = document.getElementById("stat-hubble");
  const statEvent = document.getElementById("stat-event");

  const OMEGA_R = 9.2e-5;

  const state = {
    H0: 67.4,        // km/s/Mpc
    omegaL: 0.685,   // Dark energy fraction
    galaxyDist: 15.5, // Gly today (comoving distance at a=1)
    // Computed cosmology
    ageGyr: 13.8,
    obsRadiusGly: 46.3,
    hubbleGly: 14.5,
    eventGly: 16.5,
    // Big Bang expansion replay
    bbMode: false,
    bbScale: 1.0,
    // Active photon journey emitted at a=1 (today) from galaxyDist toward Earth
    photon: null,    // { a, chi, D, startD, status: 'flying'|'arrived'|'escaped', trail: [], tElapsed: 0, maxD: 0 }
    galaxies: [],
    width: 900,
    height: 430,
    lastTime: 0,
  };

  // Seed background galaxies on polar coordinates (comoving radius in Gly, angle)
  for (let i = 0; i < 65; i++) {
    const r = 4 + ((i * 7.3) % 52);
    const theta = (i * 2.39996) % (Math.PI * 2);
    state.galaxies.push({ r, theta, size: 1.5 + (i % 3) * 0.7 });
  }

  function H_of_a(a) {
    const H0_Gyr = state.H0 / 977.8;
    const omegaM = Math.max(0.02, 1 - state.omegaL - OMEGA_R);
    return H0_Gyr * Math.sqrt(OMEGA_R / (a * a * a * a) + omegaM / (a * a * a) + state.omegaL);
  }

  function computeCosmology() {
    // Numerical integration via midpoint rule for Age (0 -> 1) and Particle Horizon (0 -> 1)
    const N = 1600;
    const aMin = 1e-4;
    let age = 0;
    let obs = 0;
    for (let i = 0; i < N; i++) {
      // Log-spaced grid for accuracy near Big Bang a -> 0
      const u0 = (i / N);
      const u1 = ((i + 1) / N);
      const a0 = aMin * Math.pow(1 / aMin, u0);
      const a1 = aMin * Math.pow(1 / aMin, u1);
      const da = a1 - a0;
      const am = 0.5 * (a0 + a1);
      const H = H_of_a(am);
      age += da / (am * H);
      obs += da / (am * am * H);
    }

    const hubble = 1 / H_of_a(1);

    // Event horizon: integral from a = 1 to infinity of da / (a^2 * H(a))
    // Substitute w = 1/a in (0, 1] -> integral_0^1 dw / H(1/w)
    let eventH = Infinity;
    if (state.omegaL > 0.005) {
      let ev = 0;
      const M = 1000;
      for (let i = 0; i < M; i++) {
        const w = (i + 0.5) / M;
        const a = 1 / w;
        ev += (1 / M) / H_of_a(a);
      }
      eventH = ev;
    }

    state.ageGyr = age;
    state.obsRadiusGly = obs;
    state.hubbleGly = hubble;
    state.eventGly = eventH;

    statAge.textContent = age.toFixed(1) + " Gyr";
    statObs.textContent = obs.toFixed(1) + " Gly";
    statHubble.textContent = hubble.toFixed(1) + " Gly";
    statEvent.textContent = isFinite(eventH) ? eventH.toFixed(1) + " Gly" : "Infinite (None!)";
  }

  function launchPhoton() {
    state.bbMode = false;
    state.bbScale = 1.0;
    state.photon = {
      a: 1.0,
      chi: state.galaxyDist, // comoving distance in Gly
      D: state.galaxyDist,   // proper distance = a * chi
      startD: state.galaxyDist,
      maxD: state.galaxyDist,
      tElapsed: 0,
      status: "flying",
      trail: [{ D: state.galaxyDist, a: 1.0 }],
    };
    updateNarrator();
  }

  function replayBigBang() {
    state.photon = null;
    state.bbMode = true;
    state.bbScale = 0.03;
    narrator.innerHTML =
      "<strong>Replaying from the Big Bang (t = 0):</strong> Notice how space expands everywhere at once with no center wall. The teal ring grows to <strong>" +
      state.obsRadiusGly.toFixed(1) +
      " Gly</strong> today because space stretched behind the light!";
  }

  function updateNarrator() {
    const d = state.galaxyDist;
    const dH = state.hubbleGly;
    const dE = state.eventGly;

    if (state.photon) {
      const p = state.photon;
      if (p.status === "arrived") {
        const sweptBack = p.maxD > p.startD + 0.15;
        narrator.innerHTML =
          "<strong>Photon REACHED Earth!</strong> Launched from " +
          p.startD.toFixed(1) +
          " Gly (took " +
          p.tElapsed.toFixed(1) +
          " billion years). " +
          (sweptBack
            ? "Even though it started beyond the Hubble Sphere and was dragged backward to " +
              p.maxD.toFixed(1) +
              " Gly at first, expansion slowed enough for it to turn around and make it home!"
            : "It stayed inside the Cosmic Event Horizon the whole way.");
        return;
      }
      if (p.status === "escaped") {
        narrator.innerHTML =
          "<strong>Photon CAN NEVER reach Earth!</strong> Launched from " +
          p.startD.toFixed(1) +
          " Gly, outside the Cosmic Event Horizon (" +
          dE.toFixed(1) +
          " Gly). Dark Energy stretches space faster than light can ever close the gap.";
        return;
      }
    }

    if (!isFinite(dE)) {
      narrator.innerHTML =
        "<strong>No Dark Energy (&Omega;<sub>&Lambda;</sub> = 0):</strong> Gravity keeps slowing expansion forever, so there is NO Event Horizon. Light launched from <strong>" +
        d.toFixed(1) +
        " Gly</strong> will always reach Earth eventually!";
    } else if (d < dH) {
      narrator.innerHTML =
        "<strong>" + d.toFixed(1) + " Gly (Inside Hubble Sphere):</strong> This galaxy recedes slower than light. Click <em>Launch Photon Toward Earth</em> to watch it head straight home.";
    } else if (d < dE) {
      narrator.innerHTML =
        "<strong>" + d.toFixed(1) + " Gly (The Cool Zone!):</strong> This galaxy recedes <em>faster than light</em> (beyond " +
        dH.toFixed(1) +
        " Gly), yet it is STILL inside the Event Horizon (" +
        dE.toFixed(1) +
        " Gly). Launch a photon to watch it get dragged backward first, then turn around and reach Earth!";
    } else {
      narrator.innerHTML =
        "<strong>" + d.toFixed(1) + " Gly (Past the Point of No Return):</strong> Outside the Cosmic Event Horizon (" +
        dE.toFixed(1) +
        " Gly). Launch a photon to see expanding space sweep it away from Earth forever!";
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

  function draw(now) {
    const dt = Math.min(0.05, (now - (state.lastTime || now)) / 1000);
    state.lastTime = now;

    // Advance Big Bang replay
    if (state.bbMode) {
      state.bbScale += dt * 0.28;
      if (state.bbScale >= 1.0) {
        state.bbScale = 1.0;
        state.bbMode = false;
      }
    }

    // Advance photon ODE: da/dt = a * H(a), dchi/dt = -1 / a (since c = 1 Gly/Gyr)
    if (state.photon && state.photon.status === "flying") {
      const p = state.photon;
      const steps = 14;
      const dtCosmo = dt * 6.5; // 6.5 Gyr per real second
      const h = dtCosmo / steps;
      for (let s = 0; s < steps; s++) {
        const H = H_of_a(p.a);
        p.a += h * p.a * H;
        p.chi -= h / p.a;
        p.tElapsed += h;
        p.D = p.a * Math.max(0, p.chi);
        if (p.D > p.maxD) p.maxD = p.D;

        if (p.chi <= 0) {
          p.chi = 0;
          p.D = 0;
          p.status = "arrived";
          updateNarrator();
          break;
        }
        // Check if photon is hopelessly swept away (proper distance > 58 Gly and moving outward)
        if (p.D > 56 && p.a * H * p.chi > 1.05) {
          p.status = "escaped";
          updateNarrator();
          break;
        }
      }
      p.trail.push({ D: p.D, a: p.a });
      if (p.trail.length > 90) p.trail.shift();
    }

    const W = state.width;
    const H = state.height;
    const mobile = W < 620;
    const cx = W * 0.38;
    const cy = H * 0.52;
    const maxRadiusPx = Math.min(W * 0.34, H * 0.43);
    const maxGlyView = 52; // 52 Gly maps to maxRadiusPx
    const scalePx = maxRadiusPx / maxGlyView;

    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#040d15");
    bg.addColorStop(1, "#081724");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Expanding background galaxies
    const aVis = state.bbMode ? state.bbScale : state.photon ? Math.min(2.2, state.photon.a) : 1.0;
    for (let i = 0; i < state.galaxies.length; i++) {
      const g = state.galaxies[i];
      const rPx = g.r * aVis * scalePx;
      if (rPx > maxRadiusPx * 1.45) continue;
      const gx = cx + Math.cos(g.theta) * rPx;
      const gy = cy + Math.sin(g.theta) * rPx;
      ctx.fillStyle = "rgba(180, 210, 232, 0.35)";
      ctx.beginPath();
      ctx.arc(gx, gy, g.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 1. Observable Universe Ring (Particle Horizon)
    const obsPx = Math.min(maxRadiusPx * 1.05, state.obsRadiusGly * (state.bbMode ? state.bbScale : 1) * scalePx);
    ctx.strokeStyle = "rgba(62, 207, 190, 0.55)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, obsPx, 0, Math.PI * 2);
    ctx.stroke();

    // 2. Cosmic Event Horizon Ring (Point of No Return)
    if (isFinite(state.eventGly) && state.eventGly * scalePx < maxRadiusPx * 1.1) {
      const evPx = state.eventGly * (state.bbMode ? state.bbScale : 1) * scalePx;
      ctx.strokeStyle = "rgba(232, 163, 92, 0.85)";
      ctx.fillStyle = "rgba(232, 163, 92, 0.05)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, evPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Hubble Sphere Ring (v = c)
    const hubPx = Math.min(maxRadiusPx, state.hubbleGly * (state.bbMode ? state.bbScale : 1) * scalePx);
    ctx.strokeStyle = "rgba(106, 155, 232, 0.7)";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, hubPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Earth at center
    ctx.fillStyle = "#6a9be8";
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ecf3f8";
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Earth", cx, cy + 18);

    // Target Galaxy marker on horizontal axis to the right of Earth
    const galD = state.photon ? state.photon.startD * state.photon.a : state.galaxyDist * (state.bbMode ? state.bbScale : 1);
    const galX = cx + Math.min(maxGlyView * 1.1, galD) * scalePx;
    ctx.fillStyle = "#e8a35c";
    ctx.beginPath();
    ctx.arc(galX, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e8a35c";
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Galaxy (" + galD.toFixed(1) + " Gly)", galX, cy - 12);

    // Active Photon & trail
    if (state.photon) {
      const p = state.photon;
      const px = cx + Math.min(maxGlyView * 1.15, p.D) * scalePx;

      // Trail
      if (p.trail.length > 1) {
        ctx.strokeStyle = p.status === "escaped" ? "#e57a73" : "#3ecfbe";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i < p.trail.length; i++) {
          const tx = cx + Math.min(maxGlyView * 1.15, p.trail[i].D) * scalePx;
          if (i === 0) ctx.moveTo(tx, cy);
          else ctx.lineTo(tx, cy);
        }
        ctx.stroke();
      }

      // Glowing photon dot
      const pg = ctx.createRadialGradient(px, cy, 1, px, cy, 14);
      pg.addColorStop(0, "#ffffff");
      pg.addColorStop(0.4, p.status === "escaped" ? "#e57a73" : "#3ecfbe");
      pg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, cy, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Photon", px, cy + 20);
    }

    // Right-side Legend & Live Status Card
    const legX = W * 0.72;
    const legW = W * 0.255;
    if (!mobile) {
      ctx.fillStyle = "rgba(10, 24, 36, 0.86)";
      ctx.strokeStyle = "rgba(132, 174, 198, 0.26)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(legX, 24, legW, H - 48, 12);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#ecf3f8";
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("Three Cosmic Rings", legX + 16, 52);

      const items = [
        { col: "#3ecfbe", title: "Observable Universe", sub: state.obsRadiusGly.toFixed(1) + " Gly radius today", desc: "Oldest light since Big Bang" },
        { col: "#e8a35c", title: "Event Horizon", sub: isFinite(state.eventGly) ? state.eventGly.toFixed(1) + " Gly (No Return)" : "None (Omega_L = 0)", desc: "Light outside never arrives" },
        { col: "#6a9be8", title: "Hubble Sphere", sub: state.hubbleGly.toFixed(1) + " Gly (v = c)", desc: "Recession speed equals c" },
      ];

      items.forEach((it, idx) => {
        const y = 84 + idx * 74;
        ctx.fillStyle = it.col;
        ctx.beginPath();
        ctx.arc(legX + 22, y - 4, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ecf3f8";
        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(it.title, legX + 34, y);
        ctx.fillStyle = it.col;
        ctx.font = '600 11.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(it.sub, legX + 34, y + 17);
        ctx.fillStyle = "#93aab9";
        ctx.font = '11px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(it.desc, legX + 34, y + 33);
      });

      if (state.photon) {
        const p = state.photon;
        const py = H - 86;
        ctx.fillStyle = p.status === "arrived" ? "#3ecfbe" : p.status === "escaped" ? "#e57a73" : "#e8a35c";
        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(
          p.status === "arrived"
            ? "Arrived at Earth!"
            : p.status === "escaped"
            ? "Swept away forever"
            : "Photon in flight...",
          legX + 16,
          py
        );
        ctx.fillStyle = "#93aab9";
        ctx.font = '11px "Plus Jakarta Sans", sans-serif';
        ctx.fillText("Distance: " + p.D.toFixed(1) + " Gly", legX + 16, py + 18);
        ctx.fillText("Elapsed: +" + p.tElapsed.toFixed(1) + " Gyr", legX + 16, py + 34);
      }
    }

    requestAnimationFrame(draw);
  }

  // Event listeners
  function syncSliders() {
    h0Out.textContent = state.H0.toFixed(1) + " km/s/Mpc";
    lambdaOut.textContent =
      state.omegaL.toFixed(3) +
      (Math.abs(state.omegaL - 0.685) < 0.02 ? " (Real Universe)" : state.omegaL < 0.01 ? " (No Dark Energy)" : "");
    distOut.textContent = state.galaxyDist.toFixed(1) + " Gly";
    computeCosmology();
    updateNarrator();
  }

  h0Slider.addEventListener("input", () => {
    state.H0 = Number(h0Slider.value);
    state.photon = null;
    syncSliders();
  });

  lambdaSlider.addEventListener("input", () => {
    state.omegaL = Number(lambdaSlider.value) / 100;
    state.photon = null;
    syncSliders();
  });

  distSlider.addEventListener("input", () => {
    state.galaxyDist = Number(distSlider.value);
    state.photon = null;
    document.querySelectorAll("[data-dist]").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.dist) === state.galaxyDist);
    });
    syncSliders();
  });

  document.querySelectorAll("[data-cosmo]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const c = btn.dataset.cosmo;
      if (c === "real") {
        state.H0 = 67.4;
        state.omegaL = 0.685;
      } else if (c === "matter") {
        state.H0 = 67.4;
        state.omegaL = 0;
      } else {
        state.H0 = 85;
        state.omegaL = 0.9;
      }
      h0Slider.value = String(state.H0);
      lambdaSlider.value = String(Math.round(state.omegaL * 100));
      state.photon = null;
      document.querySelectorAll("[data-cosmo]").forEach((b) => b.classList.toggle("is-active", b === btn));
      syncSliders();
    });
  });

  document.querySelectorAll("[data-dist]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.galaxyDist = Number(btn.dataset.dist);
      distSlider.value = String(state.galaxyDist);
      document.querySelectorAll("[data-dist]").forEach((b) => b.classList.toggle("is-active", b === btn));
      syncSliders();
      launchPhoton();
    });
  });

  document.getElementById("btn-launch-photon").addEventListener("click", launchPhoton);
  document.getElementById("btn-big-bang").addEventListener("click", replayBigBang);

  window.addEventListener("resize", resize);
  resize();
  syncSliders();
  requestAnimationFrame(draw);
})();
