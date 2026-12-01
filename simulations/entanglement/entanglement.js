/* Quantum Entanglement & No-Communication Theorem + CHSH Bell Test
   Singlet state |Psi-> = (|ud> - |du>) / sqrt(2)
   Exact quantum joint probabilities for detector angles a, b:
     P(+,+) = P(-,-) = sin^2((a - b)/2) / 2
     P(+,-) = P(-,+) = cos^2((a - b)/2) / 2
   Exact correlation: E(a, b) = -cos(a - b)
   Exact marginal for Bob: P(B = +1) = P(+,+) + P(-,+) = 1/2 (independent of a!)
*/

(function () {
  "use strict";

  const canvas = document.getElementById("ent-canvas");
  const ctx = canvas.getContext("2d");

  const narrator = document.getElementById("ent-narrator");
  const controlsFtl = document.getElementById("controls-ftl");
  const controlsBell = document.getElementById("controls-bell");

  // Mode 1 elements
  const aliceSlider = document.getElementById("alice-angle");
  const aliceOut = document.getElementById("alice-angle-out");
  const bobSlider = document.getElementById("bob-angle");
  const bobOut = document.getElementById("bob-angle-out");
  const btnAliceToggle = document.getElementById("btn-alice-toggle");
  const btnStream = document.getElementById("btn-stream");
  const btnCompare = document.getElementById("btn-compare");

  const statPairs = document.getElementById("stat-pairs");
  const statBobUp = document.getElementById("stat-bob-up");
  const statBobDown = document.getElementById("stat-bob-down");
  const statCorr = document.getElementById("stat-corr");

  // Mode 2 elements
  const bellTrialsOut = document.getElementById("bell-trials");
  const bellSOut = document.getElementById("bell-s");
  const bellVerdictOut = document.getElementById("bell-verdict");

  const state = {
    mode: "ftl",          // 'ftl' | 'bell'
    aliceAngle: 0,        // degrees 0..180
    bobAngle: 0,          // degrees 0..180
    aliceMeasuring: true,
    compareLogs: false,
    stream: true,
    // Mode 1 stats
    pairs: 0,
    bobUp: 0,
    bobDown: 0,
    productSum: 0,
    recentBob: [],        // last 16 outcomes for Bob (+1/-1)
    recentAlice: [],      // last 16 outcomes for Alice (+1/-1 or null)
    flying: [],           // active entangled pairs
    emitAccum: 0,
    // Mode 2 (CHSH Bell test)
    bellModel: "quantum", // 'quantum' | 'classical'
    bellCounts: [0, 0, 0, 0],     // for (a1,b1), (a1,b2), (a2,b1), (a2,b2)
    bellSums: [0, 0, 0, 0],
    width: 900,
    height: 410,
    lastTime: 0,
  };

  // Sample exact quantum singlet measurement for angles aDeg, bDeg
  function sampleQuantumPair(aDeg, bDeg) {
    const rad = ((aDeg - bDeg) * Math.PI) / 180;
    const alice = Math.random() < 0.5 ? 1 : -1;
    // P(same | alice) = sin^2(rad / 2), P(opposite | alice) = cos^2(rad / 2)
    const pSame = Math.pow(Math.sin(rad / 2), 2);
    const bob = Math.random() < pSame ? alice : -alice;
    return { alice, bob };
  }

  // Optimal local hidden-variable strategy (unit vector lambda on circle)
  // A(a, lambda) = sign(cos(a - lambda)), B(b, lambda) = -sign(cos(b - lambda))
  // Gives exact linear sawtooth correlation E_cl(d) = -1 + 2|d|/pi -> CHSH S = 2.00!
  function sampleClassicalPair(aDeg, bDeg) {
    const lam = Math.random() * 2 * Math.PI;
    const aRad = (aDeg * Math.PI) / 180;
    const bRad = (bDeg * Math.PI) / 180;
    const alice = Math.cos(aRad - lam) >= 0 ? 1 : -1;
    const bob = Math.cos(bRad - lam) >= 0 ? -1 : 1;
    return { alice, bob };
  }

  function recordFtlOutcome(aliceVal, bobVal) {
    state.pairs += 1;
    if (bobVal === 1) state.bobUp += 1;
    else state.bobDown += 1;

    if (state.aliceMeasuring) {
      state.productSum += aliceVal * bobVal;
      state.recentAlice.push(aliceVal);
    } else {
      state.recentAlice.push(null);
    }
    state.recentBob.push(bobVal);

    if (state.recentBob.length > 14) {
      state.recentBob.shift();
      state.recentAlice.shift();
    }
    updateFtlStats();
  }

  function firePair(instant) {
    const { alice, bob } = sampleQuantumPair(state.aliceAngle, state.bobAngle);
    if (instant) {
      recordFtlOutcome(alice, bob);
    } else {
      state.flying.push({
        progress: 0,
        alice,
        bob,
        aliceActive: state.aliceMeasuring,
      });
    }
  }

  function updateFtlStats() {
    statPairs.textContent = state.pairs.toLocaleString();
    const upPct = state.pairs > 0 ? (state.bobUp / state.pairs) * 100 : 50;
    const downPct = state.pairs > 0 ? (state.bobDown / state.pairs) * 100 : 50;
    statBobUp.textContent = upPct.toFixed(1) + "%";
    statBobDown.textContent = downPct.toFixed(1) + "%";

    if (!state.compareLogs) {
      statCorr.textContent = "Hidden (compare logs)";
      statCorr.style.color = "#8aa3b5";
    } else if (!state.aliceMeasuring) {
      statCorr.textContent = "Alice didn't measure";
      statCorr.style.color = "#8aa3b5";
    } else {
      const emp = state.pairs > 0 ? state.productSum / state.pairs : 0;
      const theory = -Math.cos(((state.aliceAngle - state.bobAngle) * Math.PI) / 180);
      statCorr.textContent = emp.toFixed(2) + " (theory " + theory.toFixed(2) + ")";
      statCorr.style.color = "#3ecfbe";
    }
  }

  function updateNarrator() {
    if (state.mode === "ftl") {
      if (!state.compareLogs) {
        narrator.innerHTML =
          "<strong>Bob's view on Mars (No-Communication Theorem):</strong> Alice's detector is at " +
          (state.aliceMeasuring ? state.aliceAngle + "&deg;" : "OFF") +
          ", yet Bob's local stream stays ~50% &uarr; / ~50% &darr; random noise. No faster-than-light message gets through!";
      } else {
        const diff = Math.abs(state.aliceAngle - state.bobAngle);
        const theory = -Math.cos((diff * Math.PI) / 180);
        narrator.innerHTML =
          "<strong>Logs compared (12 min later at light speed):</strong> Now the hidden quantum correlation appears! At &Delta;&theta; = " +
          diff + "&deg;, E(a,b) = &minus;cos(" + diff + "&deg;) = " + theory.toFixed(2) +
          ". Instant correlation, zero faster-than-light signaling.";
      }
    } else {
      const total = state.bellCounts.reduce((a, b) => a + b, 0);
      const S = computeBellS();
      if (total === 0) {
        narrator.innerHTML =
          "<strong>CHSH Bell Test:</strong> Click <em>Run +2,000 Trials</em> to test whether the correlations stay inside the classical local hidden-variable bound (S &le; 2.00) or beat it!";
      } else if (state.bellModel === "quantum") {
        narrator.innerHTML =
          "<strong>Quantum Singlet |&Psi;&minus;&rang;:</strong> Measured CHSH value <strong>S = " +
          S.toFixed(3) +
          "</strong> &mdash; clearly violating Bell's classical limit S &le; 2.00 (theoretical max 2&radic;2 &approx; 2.828), just like Aspect (1982) and Hensen et al. (2015)!";
      } else {
        narrator.innerHTML =
          "<strong>Classical Hidden Variables (pre-packed instructions):</strong> Measured <strong>S = " +
          S.toFixed(3) +
          "</strong> &mdash; trapped at or below Bell's classical ceiling S &le; 2.00. No local pre-set instructions can reproduce quantum entanglement!";
      }
    }
  }

  function computeBellS() {
    const E = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      E[i] = state.bellCounts[i] > 0 ? state.bellSums[i] / state.bellCounts[i] : 0;
    }
    return Math.abs(E[0] - E[1] + E[2] + E[3]);
  }

  function runBellTrials(n) {
    // CHSH optimal angles: a1=0, a2=90, b1=45, b2=135
    const pairs = [
      [0, 45],
      [0, 135],
      [90, 45],
      [90, 135],
    ];
    for (let i = 0; i < n; i++) {
      const idx = i & 3;
      const [a, b] = pairs[idx];
      const res =
        state.bellModel === "quantum" ? sampleQuantumPair(a, b) : sampleClassicalPair(a, b);
      state.bellCounts[idx] += 1;
      state.bellSums[idx] += res.alice * res.bob;
    }
    updateBellUI();
  }

  function updateBellUI() {
    const total = state.bellCounts.reduce((a, b) => a + b, 0);
    const S = computeBellS();
    bellTrialsOut.textContent = total.toLocaleString();
    bellSOut.textContent = total > 0 ? S.toFixed(3) : "0.000";

    if (total === 0) {
      bellVerdictOut.textContent = "Run trials";
      bellVerdictOut.style.color = "#8aa3b5";
    } else if (S > 2.05) {
      bellVerdictOut.textContent = "Violates Bell (Quantum!)";
      bellVerdictOut.style.color = "#3ecfbe";
    } else {
      bellVerdictOut.textContent = "Obeys S ≤ 2 (Classical)";
      bellVerdictOut.style.color = "#e8a35c";
    }
    updateNarrator();
  }

  function resetFtl() {
    state.pairs = 0;
    state.bobUp = 0;
    state.bobDown = 0;
    state.productSum = 0;
    state.recentBob = [];
    state.recentAlice = [];
    state.flying = [];
    updateFtlStats();
  }

  function resetBell() {
    state.bellCounts = [0, 0, 0, 0];
    state.bellSums = [0, 0, 0, 0];
    updateBellUI();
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

  function drawDetector(cx, cy, angleDeg, color, title, active) {
    ctx.save();
    ctx.fillStyle = "rgba(12, 28, 40, 0.88)";
    ctx.strokeStyle = active ? color : "rgba(138, 163, 181, 0.35)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (active) {
      const rad = (angleDeg * Math.PI) / 180;
      const dx = Math.sin(rad) * 24;
      const dy = -Math.cos(rad) * 24;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx - dx, cy - dy);
      ctx.lineTo(cx + dx, cy + dy);
      ctx.stroke();

      // Arrowhead
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#8aa3b5";
      ctx.font = '11px "Sofia Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("OFF", cx, cy + 4);
    }

    ctx.fillStyle = "#e7f0f6";
    ctx.font = '13px "Sofia Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(title, cx, cy - 44);
    ctx.fillStyle = active ? color : "#8aa3b5";
    ctx.font = '11.5px "Sofia Sans", sans-serif';
    ctx.fillText(active ? angleDeg + "°" : "Not measuring", cx, cy + 52);
    ctx.restore();
  }

  function drawFtlCanvas(W, H, dt) {
    const mobile = W < 620;
    const cy = H * 0.44;
    const srcX = W * 0.5;
    const aliceX = W * 0.16;
    const bobX = W * 0.84;

    if (state.stream) {
      state.emitAccum += dt * 4.2;
      while (state.emitAccum >= 1) {
        state.emitAccum -= 1;
        firePair(false);
      }
    }

    // Track line between Alice, Source, Bob
    ctx.strokeStyle = "rgba(125, 168, 190, 0.22)";
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(aliceX + 36, cy);
    ctx.lineTo(bobX - 36, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Entangled source in center
    const glow = ctx.createRadialGradient(srcX, cy, 2, srcX, cy, 28);
    glow.addColorStop(0, "rgba(62, 207, 190, 0.85)");
    glow.addColorStop(1, "rgba(62, 207, 190, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(srcX, cy, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0b2230";
    ctx.strokeStyle = "#3ecfbe";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(srcX, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#8aa3b5";
    ctx.font = (mobile ? 10.5 : 12) + 'px "Sofia Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Entangled Source |Ψ⁻⟩", srcX, cy - 28);
    ctx.fillText("12 light-minutes apart", srcX, cy + 32);

    // Update & draw flying pairs
    for (let i = state.flying.length - 1; i >= 0; i--) {
      const f = state.flying[i];
      f.progress += dt * 1.15;
      if (f.progress >= 1) {
        recordFtlOutcome(f.alice, f.bob);
        state.flying.splice(i, 1);
        continue;
      }
      const ax = srcX - f.progress * (srcX - aliceX - 34);
      const bx = srcX + f.progress * (bobX - 34 - srcX);

      // Subtle entanglement link line
      ctx.strokeStyle = "rgba(62, 207, 190, " + ((1 - f.progress) * 0.32).toFixed(3) + ")";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ax, cy);
      ctx.lineTo(bx, cy);
      ctx.stroke();

      ctx.fillStyle = "#3ecfbe";
      ctx.beginPath();
      ctx.arc(ax, cy, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e8a35c";
      ctx.beginPath();
      ctx.arc(bx, cy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    drawDetector(aliceX, cy, state.aliceAngle, "#3ecfbe", "Alice (Earth)", state.aliceMeasuring);
    drawDetector(bobX, cy, state.bobAngle, "#e8a35c", "Bob (Mars)", true);

    // Bottom readout strip: Bob's local stream vs Alice's stream (when compared)
    const stripY = H - 96;
    const boxW = W - 36;
    ctx.fillStyle = "rgba(10, 24, 36, 0.84)";
    ctx.strokeStyle = "rgba(125, 168, 190, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(18, stripY, boxW, 80, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = (mobile ? 11 : 12.5) + 'px "Sofia Sans", sans-serif';
    ctx.fillStyle = "#e8a35c";
    ctx.fillText("Bob's local screen (Mars):", 30, stripY + 28);

    // Draw Bob's recent symbols
    const startSymX = mobile ? 175 : 210;
    const stepX = Math.min(28, (W - startSymX - 36) / 14);
    for (let i = 0; i < state.recentBob.length; i++) {
      const v = state.recentBob[i];
      ctx.fillStyle = v === 1 ? "#3ecfbe" : "#e8a35c";
      ctx.font = 'bold 14px "Sofia Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(v === 1 ? "↑" : "↓", startSymX + i * stepX, stripY + 29);
    }

    ctx.textAlign = "left";
    ctx.font = (mobile ? 11 : 12.5) + 'px "Sofia Sans", sans-serif';
    if (state.compareLogs) {
      ctx.fillStyle = "#3ecfbe";
      ctx.fillText("Alice's log (compared):", 30, stripY + 58);
      for (let i = 0; i < state.recentAlice.length; i++) {
        const a = state.recentAlice[i];
        ctx.fillStyle = a === null ? "#8aa3b5" : a === 1 ? "#3ecfbe" : "#e8a35c";
        ctx.font = 'bold 14px "Sofia Sans", sans-serif';
        ctx.textAlign = "center";
        ctx.fillText(a === null ? "·" : a === 1 ? "↑" : "↓", startSymX + i * stepX, stripY + 59);
      }
    } else {
      ctx.fillStyle = "#8aa3b5";
      ctx.fillText(
        "Alice's log is 12 light-minutes away — Bob ONLY sees the 50/50 random stream above.",
        30,
        stripY + 58
      );
    }
  }

  function drawBellCanvas(W, H) {
    const mobile = W < 620;
    // Left half: Correlation curve E(Δθ) — Quantum -cos(Δθ) vs Classical linear bound
    const padL = 52;
    const padT = 44;
    const padB = 46;
    const plotW = W * 0.56 - padL;
    const plotH = H - padT - padB;

    // Axes
    ctx.strokeStyle = "rgba(125, 168, 190, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

    // Zero line
    const zeroY = padT + plotH * 0.5;
    ctx.strokeStyle = "rgba(125, 168, 190, 0.2)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, zeroY);
    ctx.lineTo(padL + plotW, zeroY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Classical linear correlation E_cl(d) = -1 + 2*(d/180)
    ctx.strokeStyle = "#e8a35c";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT);
    ctx.stroke();
    ctx.setLineDash([]);

    // Quantum correlation E_q(d) = -cos(d)
    ctx.strokeStyle = "#3ecfbe";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let deg = 0; deg <= 180; deg += 2) {
      const x = padL + (deg / 180) * plotW;
      const e = -Math.cos((deg * Math.PI) / 180);
      const y = zeroY - e * (plotH * 0.5);
      if (deg === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Highlight CHSH angles 45° and 135° where quantum beats classical!
    [45, 135].forEach((deg) => {
      const x = padL + (deg / 180) * plotW;
      const eq = -Math.cos((deg * Math.PI) / 180);
      const yq = zeroY - eq * (plotH * 0.5);
      ctx.fillStyle = "#3ecfbe";
      ctx.beginPath();
      ctx.arc(x, yq, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Plot labels
    ctx.fillStyle = "#e7f0f6";
    ctx.font = (mobile ? 11 : 13) + 'px "Sofia Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("Correlation E(Δθ): Quantum vs. Classical", padL, 26);

    ctx.fillStyle = "#8aa3b5";
    ctx.font = '11px "Sofia Sans", sans-serif';
    ctx.textAlign = "right";
    ctx.fillText("+1", padL - 8, padT + 4);
    ctx.fillText("0", padL - 8, zeroY + 4);
    ctx.fillText("-1", padL - 8, padT + plotH + 4);

    ctx.textAlign = "center";
    ctx.fillText("0°", padL, padT + plotH + 18);
    ctx.fillText("45°", padL + plotW * 0.25, padT + plotH + 18);
    ctx.fillText("90°", padL + plotW * 0.5, padT + plotH + 18);
    ctx.fillText("135°", padL + plotW * 0.75, padT + plotH + 18);
    ctx.fillText("180°", padL + plotW, padT + plotH + 18);

    // Legend
    ctx.textAlign = "left";
    ctx.fillStyle = "#3ecfbe";
    ctx.fillText("— Quantum: −cos(Δθ)", padL + 10, padT + 18);
    ctx.fillStyle = "#e8a35c";
    ctx.fillText("--- Classical hidden variables", padL + 10, padT + 35);

    // Right half: Live CHSH Gauge Bar (0 -> 3.0) with Bell wall at 2.00
    const gx = W * 0.63;
    const gw = W * 0.32;
    const gy = padT;
    const gh = plotH;

    ctx.fillStyle = "rgba(10, 24, 36, 0.85)";
    ctx.strokeStyle = "rgba(125, 168, 190, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(gx, gy, gw, gh, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e7f0f6";
    ctx.textAlign = "center";
    ctx.font = (mobile ? 11.5 : 13) + 'px "Sofia Sans", sans-serif';
    ctx.fillText("Live CHSH Score S", gx + gw / 2, 26);

    const S = computeBellS();
    const maxS = 3.0;
    const barW = Math.min(72, gw * 0.38);
    const barX = gx + gw * 0.5 - barW * 0.5;
    const barBot = gy + gh - 24;
    const barMaxH = gh - 50;

    // Classical Bell Limit line at S = 2.0
    const bellY = barBot - (2.0 / maxS) * barMaxH;
    ctx.strokeStyle = "#e57a73";
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(gx + 12, bellY);
    ctx.lineTo(gx + gw - 12, bellY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#e57a73";
    ctx.font = '11px "Sofia Sans", sans-serif';
    ctx.textAlign = "right";
    ctx.fillText("Bell Limit S = 2.00", gx + gw - 12, bellY - 6);

    // Quantum Tsirelson bound line at 2*sqrt(2) = 2.828
    const qY = barBot - (2.8284 / maxS) * barMaxH;
    ctx.strokeStyle = "rgba(62, 207, 190, 0.4)";
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(gx + 12, qY);
    ctx.lineTo(gx + gw - 12, qY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#3ecfbe";
    ctx.fillText("Quantum 2√2 ≈ 2.83", gx + gw - 12, qY - 5);

    // Measured S bar
    const barH = Math.min(barMaxH, (S / maxS) * barMaxH);
    ctx.fillStyle = S > 2.02 ? "#3ecfbe" : "#e8a35c";
    ctx.beginPath();
    ctx.roundRect(barX, barBot - barH, barW, barH, [6, 6, 0, 0]);
    ctx.fill();

    ctx.fillStyle = "#e7f0f6";
    ctx.font = 'bold 15px "Sofia Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("S = " + S.toFixed(2), gx + gw / 2, barBot + 16);
  }

  function draw(now) {
    const dt = Math.min(0.05, (now - (state.lastTime || now)) / 1000);
    state.lastTime = now;

    const W = state.width;
    const H = state.height;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#051019");
    bg.addColorStop(1, "#081824");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (state.mode === "ftl") {
      drawFtlCanvas(W, H, dt);
    } else {
      drawBellCanvas(W, H);
    }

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
      controlsFtl.classList.toggle("is-hidden", state.mode !== "ftl");
      controlsBell.classList.toggle("is-hidden", state.mode !== "bell");
      updateNarrator();
    });
  });

  aliceSlider.addEventListener("input", () => {
    state.aliceAngle = Number(aliceSlider.value);
    aliceOut.textContent = state.aliceAngle + "°";
    document.querySelectorAll("[data-alice-preset]").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.alicePreset) === state.aliceAngle);
    });
    updateFtlStats();
    updateNarrator();
  });

  document.querySelectorAll("[data-alice-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.aliceAngle = Number(btn.dataset.alicePreset);
      aliceSlider.value = String(state.aliceAngle);
      aliceOut.textContent = state.aliceAngle + "°";
      document.querySelectorAll("[data-alice-preset]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      updateFtlStats();
      updateNarrator();
    });
  });

  btnAliceToggle.addEventListener("click", () => {
    state.aliceMeasuring = !state.aliceMeasuring;
    btnAliceToggle.textContent = "Alice Measuring: " + (state.aliceMeasuring ? "ON" : "OFF");
    btnAliceToggle.classList.toggle("is-active", state.aliceMeasuring);
    updateFtlStats();
    updateNarrator();
  });

  bobSlider.addEventListener("input", () => {
    state.bobAngle = Number(bobSlider.value);
    bobOut.textContent = state.bobAngle + "°";
    document.querySelectorAll("[data-bob-preset]").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.bobPreset) === state.bobAngle);
    });
    updateFtlStats();
    updateNarrator();
  });

  document.querySelectorAll("[data-bob-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.bobAngle = Number(btn.dataset.bobPreset);
      bobSlider.value = String(state.bobAngle);
      bobOut.textContent = state.bobAngle + "°";
      document.querySelectorAll("[data-bob-preset]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      updateFtlStats();
      updateNarrator();
    });
  });

  document.getElementById("btn-fire-pair").addEventListener("click", () => firePair(false));
  document.getElementById("btn-fire-200").addEventListener("click", () => {
    for (let i = 0; i < 200; i++) firePair(true);
  });

  btnStream.addEventListener("click", () => {
    state.stream = !state.stream;
    btnStream.textContent = "Stream: " + (state.stream ? "ON" : "OFF");
  });

  document.getElementById("btn-reset-ftl").addEventListener("click", resetFtl);

  btnCompare.addEventListener("click", () => {
    state.compareLogs = !state.compareLogs;
    btnCompare.textContent =
      "Compare Logs (after 12-min light signal): " + (state.compareLogs ? "ON" : "OFF");
    updateFtlStats();
    updateNarrator();
  });

  // Mode 2 listeners
  document.querySelectorAll("[data-bell-model]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.bellModel = btn.dataset.bellModel;
      document.querySelectorAll("[data-bell-model]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      resetBell();
      runBellTrials(2000);
    });
  });

  document.getElementById("btn-run-bell").addEventListener("click", () => runBellTrials(2000));
  document.getElementById("btn-reset-bell").addEventListener("click", resetBell);

  window.addEventListener("resize", resize);

  resize();
  updateFtlStats();
  updateNarrator();
  requestAnimationFrame(draw);
})();
