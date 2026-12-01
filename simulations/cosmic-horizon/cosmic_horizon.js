/* Why Some Light Can Never Reach Earth
   Clean 1D Space Treadmill + Big Bang Stretching Ruler (Flat Lambda-CDM Friedmann ODE)
   H(a) = H0 * sqrt(Omega_r * a^-4 + Omega_m * a^-3 + Omega_L), H0 = 67.4 km/s/Mpc.
*/

(function () {
  "use strict";

  const canvas = document.getElementById("ch-canvas");
  const ctx = canvas.getContext("2d");

  const distSlider = document.getElementById("dist-slider");
  const distOut = document.getElementById("dist-out");
  const lambdaSlider = document.getElementById("lambda-slider");
  const lambdaOut = document.getElementById("lambda-out");
  const narrator = document.getElementById("ch-narrator");
  const panelTreadmill = document.getElementById("panel-treadmill");
  const panelBigbang = document.getElementById("panel-bigbang");

  const statAge = document.getElementById("stat-age");
  const statObs = document.getElementById("stat-obs");
  const statEvent = document.getElementById("stat-event");

  const H0_KM_S_MPC = 67.4;
  const H0_GYR = H0_KM_S_MPC / 977.8;
  const OMEGA_R = 9.2e-5;

  const state = {
    mode: "treadmill", // 'treadmill' | 'bigbang'
    omegaL: 0.685,
    galaxyDist: 15.5,
    ageGyr: 13.8,
    obsGly: 46.3,
    eventGly: 16.5,
    // Tab 1 photon
    photon: null,
    // Tab 2 Big Bang replay
    bbT: 0, // 0 .. ageGyr
    bbRunning: true,
    bbTable: [], // precomputed { t, a, photonD, galaxyD }
    width: 900,
    height: 360,
    lastTime: 0,
  };

  function H_of_a(a) {
    const omegaM = Math.max(0.02, 1 - state.omegaL - OMEGA_R);
    return H0_GYR * Math.sqrt(OMEGA_R / (a * a * a * a) + omegaM / (a * a * a) + state.omegaL);
  }

  function computeCosmology() {
    const N = 1200;
    const aMin = 1e-3;
    let age = 0;
    let obs = 0;
    const table = [];

    for (let i = 0; i < N; i++) {
      const a0 = aMin * Math.pow(1 / aMin, i / N);
      const a1 = aMin * Math.pow(1 / aMin, (i + 1) / N);
      const da = a1 - a0;
      const am = 0.5 * (a0 + a1);
      const H = H_of_a(am);
      age += da / (am * H);
      obs += da / (am * am * H);
      table.push({ t: age, a: a1, chiTravelled: obs });
    }

    // For Tab 2: photon starts at comoving chi = obs at t=0 and arrives at chi=0 at t=age!
    state.bbTable = table.map((row) => ({
      t: row.t,
      a: row.a,
      photonD: Math.max(0, row.a * (obs - row.chiTravelled)),
      galaxyD: row.a * obs,
    }));

    let eventH = Infinity;
    if (state.omegaL > 0.005) {
      let ev = 0;
      const M = 800;
      for (let i = 0; i < M; i++) {
        const w = (i + 0.5) / M;
        ev += (1 / M) / H_of_a(1 / w);
      }
      eventH = ev;
    }

    state.ageGyr = age;
    state.obsGly = obs;
    state.eventGly = eventH;

    statAge.textContent = age.toFixed(1) + " Gyr";
    statObs.textContent = obs.toFixed(1) + " Gly";
    statEvent.textContent = isFinite(eventH) ? eventH.toFixed(1) + " Gly" : "None (Infinite)";
  }

  function launchPhoton() {
    state.photon = {
      a: 1.0,
      chi: state.galaxyDist,
      D: state.galaxyDist,
      startD: state.galaxyDist,
      maxD: state.galaxyDist,
      vStretch: H_of_a(1.0) * state.galaxyDist,
      tElapsed: 0,
      status: "flying",
    };
    updateNarrator();
  }

  function updateNarrator() {
    if (state.mode === "bigbang") {
      narrator.innerHTML =
        "<strong>Big Bang Replay:</strong> The oldest light left its galaxy right after the Big Bang when that galaxy was very close to us. While the photon traveled for <strong>" +
        state.ageGyr.toFixed(1) +
        " billion years</strong>, expanding space stretched that starting galaxy all the way out to <strong>" +
        state.obsGly.toFixed(1) +
        " billion light-years</strong>!";
      return;
    }

    const p = state.photon;
    if (p && p.status === "arrived") {
      const dragged = p.maxD > p.startD + 0.15;
      narrator.innerHTML =
        "<strong>It reached Earth!</strong> Starting from " +
        p.startD.toFixed(1) +
        " Gly, the photon arrived after " +
        p.tElapsed.toFixed(1) +
        " billion years. " +
        (dragged
          ? "Notice that at first the treadmill dragged it backward to " +
            p.maxD.toFixed(1) +
            " Gly before expansion slowed enough for it to turn around!"
          : "Space was stretching slower than light could swim.");
      return;
    }

    if (p && p.status === "escaped") {
      narrator.innerHTML =
        "<strong>Swept away forever!</strong> Starting at " +
        p.startD.toFixed(1) +
        " Gly (past the " +
        state.eventGly.toFixed(1) +
        " Gly Point of No Return), the space treadmill stretches faster than 1.0 c and keeps accelerating. This photon can NEVER reach Earth.";
      return;
    }

    if (!isFinite(state.eventGly)) {
      narrator.innerHTML =
        "<strong>Dark Energy is OFF:</strong> Without Dark Energy, the space treadmill keeps slowing down forever. Light from <em>any</em> distance will eventually reach Earth!";
    } else if (state.galaxyDist < state.eventGly) {
      narrator.innerHTML =
        "<strong>Inside the Point of No Return (" +
        state.eventGly.toFixed(1) +
        " Gly):</strong> Click <em>Launch Photon</em> to watch it swim against the expanding treadmill and reach Earth.";
    } else {
      narrator.innerHTML =
        "<strong>Past the Point of No Return (" +
        state.eventGly.toFixed(1) +
        " Gly):</strong> Click <em>Launch Photon</em> to see the stretching space treadmill carry the photon backward away from Earth forever!";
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

  function drawTreadmill(W, H, dt) {
    // Advance photon ODE
    if (state.photon && state.photon.status === "flying") {
      const p = state.photon;
      const steps = 12;
      const h = (dt * 5.2) / steps;
      for (let s = 0; s < steps; s++) {
        const Hnow = H_of_a(p.a);
        p.a += h * p.a * Hnow;
        p.chi -= h / p.a;
        p.tElapsed += h;
        p.D = p.a * Math.max(0, p.chi);
        p.vStretch = Hnow * p.D; // speed in units of c
        if (p.D > p.maxD) p.maxD = p.D;

        if (p.chi <= 0) {
          p.chi = 0;
          p.D = 0;
          p.status = "arrived";
          updateNarrator();
          break;
        }
        if (p.D > 35 && p.vStretch > 1.05) {
          p.status = "escaped";
          updateNarrator();
          break;
        }
      }
    }

    const padL = 62;
    const padR = 36;
    const trackW = W - padL - padR;
    const maxGly = 36;
    const toX = (gly) => padL + Math.min(1.04, gly / maxGly) * trackW;
    const trackY = H * 0.56;

    // Subtle treadmill belt band
    ctx.fillStyle = "rgba(13, 30, 44, 0.85)";
    ctx.strokeStyle = "rgba(132, 174, 198, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(padL - 8, trackY - 34, trackW + 16, 68, 12);
    ctx.fill();
    ctx.stroke();

    // Stretching space tick marks (move rightward as a grows!)
    const aScale = state.photon ? state.photon.a : 1.0;
    ctx.strokeStyle = "rgba(132, 174, 198, 0.22)";
    ctx.fillStyle = "#93aab9";
    ctx.font = '11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    for (let g = 0; g <= 36; g += 5) {
      const gx = toX(g);
      ctx.beginPath();
      ctx.moveTo(gx, trackY - 34);
      ctx.lineTo(gx, trackY + 34);
      ctx.stroke();
      ctx.fillText(g + " Gly", gx, trackY + 52);
    }

    // Subtle moving chevrons on the treadmill showing space stretching rightward
    ctx.strokeStyle = "rgba(232, 163, 92, 0.22)";
    ctx.lineWidth = 1.6;
    const shift = ((aScale - 1) * 140) % 44;
    for (let x = padL + 24 + shift; x < padL + trackW - 12; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x - 5, trackY - 7);
      ctx.lineTo(x + 2, trackY);
      ctx.lineTo(x - 5, trackY + 7);
      ctx.stroke();
    }

    // Point of No Return (Event Horizon) amber vertical wall
    if (isFinite(state.eventGly) && state.eventGly < maxGly) {
      const ex = toX(state.eventGly);
      ctx.fillStyle = "rgba(229, 122, 115, 0.08)";
      ctx.fillRect(ex, trackY - 34, padL + trackW + 8 - ex, 68);

      ctx.strokeStyle = "#e8a35c";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(ex, trackY - 58);
      ctx.lineTo(ex, trackY + 38);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#e8a35c";
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Point of No Return (" + state.eventGly.toFixed(1) + " Gly)", ex, trackY - 66);
    }

    // Earth on the left
    ctx.fillStyle = "#6a9be8";
    ctx.beginPath();
    ctx.arc(padL, trackY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ecf3f8";
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Earth", padL, trackY - 18);

    // Starting Galaxy
    const galD = state.photon ? state.photon.startD * state.photon.a : state.galaxyDist;
    if (galD <= maxGly + 1) {
      const gx = toX(galD);
      ctx.fillStyle = "#e8a35c";
      ctx.beginPath();
      ctx.arc(gx, trackY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e8a35c";
      ctx.font = '600 11.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("Galaxy", gx, trackY + 25);
    }

    // Active Photon + Clear Tug-of-War Speed Arrows!
    if (state.photon) {
      const p = state.photon;
      const px = toX(p.D);

      const glow = ctx.createRadialGradient(px, trackY, 2, px, trackY, 18);
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(0.45, p.status === "escaped" ? "#e57a73" : "#3ecfbe");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, trackY, 18, 0, Math.PI * 2);
      ctx.fill();

      // Tug-of-war readout at top of canvas
      const netSpeed = 1.0 - p.vStretch;
      ctx.textAlign = "left";
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = "#3ecfbe";
      ctx.fillText("← Photon swimming left: 1.00 c", 22, 32);

      ctx.fillStyle = p.vStretch > 1 ? "#e57a73" : "#e8a35c";
      ctx.fillText("→ Space treadmill pulling right: " + p.vStretch.toFixed(2) + " c", 22, 54);

      ctx.textAlign = "right";
      ctx.fillStyle = netSpeed > 0 ? "#3ecfbe" : "#e57a73";
      ctx.fillText(
        p.status === "arrived"
          ? "ARRIVED AT EARTH!"
          : p.status === "escaped"
          ? "SWEPT AWAY FOREVER"
          : netSpeed > 0
          ? "Net motion: Closer to Earth (+" + netSpeed.toFixed(2) + " c)"
          : "Net motion: Dragged backward (" + netSpeed.toFixed(2) + " c)",
        W - 22,
        38
      );
    } else {
      ctx.textAlign = "center";
      ctx.fillStyle = "#93aab9";
      ctx.font = '13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("Click 'Launch Photon Toward Earth' to watch the tug-of-war on the stretching space treadmill", W / 2, 36);
    }
  }

  function drawBigBang(W, H, dt) {
    if (state.bbRunning && state.bbTable.length > 0) {
      state.bbT += dt * 2.4;
      if (state.bbT >= state.ageGyr) {
        state.bbT = state.ageGyr;
        state.bbRunning = false;
      }
    }

    // Find current row in bbTable
    let row = state.bbTable[state.bbTable.length - 1] || { t: 13.8, a: 1, photonD: 0, galaxyD: 46.3 };
    for (let i = 0; i < state.bbTable.length; i++) {
      if (state.bbTable[i].t >= state.bbT) {
        row = state.bbTable[i];
        break;
      }
    }

    const padL = 62;
    const padR = 46;
    const trackW = W - padL - padR;
    const maxGly = Math.max(50, state.obsGly * 1.08);
    const toX = (gly) => padL + Math.min(1, gly / maxGly) * trackW;
    const trackY = H * 0.56;

    // Header clock
    ctx.textAlign = "left";
    ctx.fillStyle = "#ecf3f8";
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Time since Big Bang: " + row.t.toFixed(1) + " / " + state.ageGyr.toFixed(1) + " billion years", 24, 36);

    ctx.textAlign = "right";
    ctx.fillStyle = "#e8a35c";
    ctx.fillText("Starting galaxy is now: " + row.galaxyD.toFixed(1) + " Gly away", W - 24, 36);

    // Track
    ctx.fillStyle = "rgba(13, 30, 44, 0.85)";
    ctx.strokeStyle = "rgba(132, 174, 198, 0.25)";
    ctx.beginPath();
    ctx.roundRect(padL - 8, trackY - 30, trackW + 16, 60, 12);
    ctx.fill();
    ctx.stroke();

    // Scale ticks
    ctx.fillStyle = "#93aab9";
    ctx.font = '11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    for (let g = 0; g <= 50; g += 10) {
      const gx = toX(g);
      ctx.fillText(g + " Gly", gx, trackY + 48);
    }

    // Highlight stretched distance behind photon
    const galX = toX(row.galaxyD);
    const phoX = toX(row.photonD);

    ctx.strokeStyle = "rgba(232, 163, 92, 0.45)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(phoX, trackY);
    ctx.lineTo(galX, trackY);
    ctx.stroke();

    // Earth
    ctx.fillStyle = "#6a9be8";
    ctx.beginPath();
    ctx.arc(padL, trackY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ecf3f8";
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Earth", padL, trackY - 18);

    // Starting Galaxy being stretched away
    ctx.fillStyle = "#e8a35c";
    ctx.beginPath();
    ctx.arc(galX, trackY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText("Starting Galaxy", galX, trackY - 18);

    // Oldest Photon arriving at Earth
    ctx.fillStyle = "#3ecfbe";
    ctx.beginPath();
    ctx.arc(phoX, trackY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText("Oldest Light", phoX, trackY + 24);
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

    if (state.mode === "treadmill") {
      drawTreadmill(W, H, dt);
    } else {
      drawBigBang(W, H, dt);
    }

    requestAnimationFrame(draw);
  }

  function syncUI() {
    distOut.textContent = state.galaxyDist.toFixed(1) + " Gly";
    lambdaOut.textContent =
      state.omegaL.toFixed(3) +
      (Math.abs(state.omegaL - 0.685) < 0.02 ? " (Real Universe)" : state.omegaL < 0.01 ? " (Off)" : "");
    computeCosmology();
    updateNarrator();
  }

  // Tab switch
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      document.querySelectorAll(".mode-btn").forEach((b) => {
        const active = b.dataset.mode === state.mode;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      panelTreadmill.classList.toggle("is-hidden", state.mode !== "treadmill");
      panelBigbang.classList.toggle("is-hidden", state.mode !== "bigbang");
      if (state.mode === "bigbang") {
        state.bbT = 0;
        state.bbRunning = true;
      }
      updateNarrator();
    });
  });

  distSlider.addEventListener("input", () => {
    state.galaxyDist = Number(distSlider.value);
    state.photon = null;
    document.querySelectorAll("[data-dist]").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.dist) === state.galaxyDist);
    });
    syncUI();
  });

  lambdaSlider.addEventListener("input", () => {
    state.omegaL = Number(lambdaSlider.value) / 100;
    state.photon = null;
    document.querySelectorAll("[data-lambda]").forEach((b) => {
      b.classList.toggle("is-active", Math.abs(Number(b.dataset.lambda) - state.omegaL * 100) < 1);
    });
    syncUI();
  });

  document.querySelectorAll("[data-dist]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.galaxyDist = Number(btn.dataset.dist);
      distSlider.value = String(state.galaxyDist);
      document.querySelectorAll("[data-dist]").forEach((b) => b.classList.toggle("is-active", b === btn));
      syncUI();
      launchPhoton();
    });
  });

  document.querySelectorAll("[data-lambda]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const v = Number(btn.dataset.lambda);
      state.omegaL = v / 100;
      lambdaSlider.value = String(v);
      state.photon = null;
      document.querySelectorAll("[data-lambda]").forEach((b) => b.classList.toggle("is-active", b === btn));
      syncUI();
    });
  });

  document.getElementById("btn-launch-photon").addEventListener("click", launchPhoton);
  document.getElementById("btn-replay-bb").addEventListener("click", () => {
    state.bbT = 0;
    state.bbRunning = true;
  });

  window.addEventListener("resize", resize);
  resize();
  syncUI();
  launchPhoton();
  requestAnimationFrame(draw);
})();
