/* Quantum Entanglement, No-Communication Theorem, CHSH Bell Test & Ekert E91 QKD
   Singlet state |Psi-> = (|ud> - |du>) / sqrt(2)
   Joint probabilities for detector angles a, b:
     P(+,+) = P(-,-) = sin^2((a - b)/2) / 2
     P(+,-) = P(-,+) = cos^2((a - b)/2) / 2
   Exact correlation: E(a, b) = -cos(a - b)
   Exact marginal for Bob: P(B = +1) = 1/2 (independent of Alice's angle or local flip)
*/

(function () {
  "use strict";

  const canvas = document.getElementById("ent-canvas");
  const ctx = canvas.getContext("2d");

  const narrator = document.getElementById("ent-narrator");
  const controlsFtl = document.getElementById("controls-ftl");
  const controlsBell = document.getElementById("controls-bell");
  const controlsQkd = document.getElementById("controls-qkd");

  const aliceSlider = document.getElementById("alice-angle");
  const aliceOut = document.getElementById("alice-angle-out");
  const bobSlider = document.getElementById("bob-angle");
  const bobOut = document.getElementById("bob-angle-out");
  const btnAliceFlip = document.getElementById("btn-alice-flip");
  const btnAliceToggle = document.getElementById("btn-alice-toggle");
  const btnStream = document.getElementById("btn-stream");
  const btnCompare = document.getElementById("btn-compare");

  const statPairs = document.getElementById("stat-pairs");
  const statBobUp = document.getElementById("stat-bob-up");
  const statBobDown = document.getElementById("stat-bob-down");
  const statCorr = document.getElementById("stat-corr");

  const bellTrialsOut = document.getElementById("bell-trials");
  const bellSOut = document.getElementById("bell-s");
  const bellVerdictOut = document.getElementById("bell-verdict");

  const qkdSOut = document.getElementById("qkd-s");
  const qkdKeyOut = document.getElementById("qkd-key");
  const qkdStatusOut = document.getElementById("qkd-status");

  const state = {
    mode: "ftl", // 'ftl' | 'bell' | 'qkd'
    aliceAngle: 0,
    bobAngle: 0,
    aliceFlipped: false,
    aliceMeasuring: true,
    compareLogs: false,
    radioAnim: -1,
    stream: true,
    pairs: 0,
    bobUp: 0,
    bobDown: 0,
    oppositeCount: 0,
    measuredBothCount: 0,
    productSum: 0,
    recentPairs: [],
    flying: [],
    emitAccum: 0,
    bellModel: "quantum",
    bellCounts: [0, 0, 0, 0],
    bellSums: [0, 0, 0, 0],
    // Mode 3: Ekert E91 QKD
    eveActive: false,
    qkdS: 2.83,
    qkdKey: "101100101001",
    qkdPulses: [],
    qkdAccum: 0,
    width: 900,
    height: 430,
    lastTime: 0,
  };

  function sampleQuantumPair(aDeg, bDeg, flipAlice) {
    const rad = ((aDeg - bDeg) * Math.PI) / 180;
    const aliceRaw = Math.random() < 0.5 ? 1 : -1;
    const pSame = Math.pow(Math.sin(rad / 2), 2);
    const bob = Math.random() < pSame ? aliceRaw : -aliceRaw;
    // Physically flipping Alice's particle flips Alice's spin ONLY, never Bob's!
    const alice = flipAlice ? -aliceRaw : aliceRaw;
    return { alice, bob };
  }

  function sampleClassicalPair(aDeg, bDeg) {
    const lam = Math.random() * 2 * Math.PI;
    const aRad = (aDeg * Math.PI) / 180;
    const bRad = (bDeg * Math.PI) / 180;
    const alice = Math.cos(aRad - lam) >= 0 ? 1 : -1;
    const bob = Math.cos(bRad - lam) >= 0 ? -1 : 1;
    return { alice, bob };
  }

  // Intercept-resend eavesdropper (Eve measures Bob's particle at random basis e, then resends)
  function sampleInterceptResendPair(aDeg, bDeg) {
    const eveBases = [0, 45, 90, 135];
    const eDeg = eveBases[Math.floor(Math.random() * 4)];
    // Alice & Eve share the singlet
    const ae = sampleQuantumPair(aDeg, eDeg, false);
    // Eve resends a fresh particle prepared in her measured state at angle eDeg
    const radEB = ((bDeg - eDeg) * Math.PI) / 180;
    const pBobMatchesEve = Math.pow(Math.cos(radEB / 2), 2);
    const bob = Math.random() < pBobMatchesEve ? ae.bob : -ae.bob;
    return { alice: ae.alice, bob };
  }

  function recordFtlOutcome(aliceVal, bobVal, aliceWasOn) {
    state.pairs += 1;
    if (bobVal === 1) state.bobUp += 1;
    else state.bobDown += 1;

    if (aliceWasOn) {
      state.measuredBothCount += 1;
      state.productSum += aliceVal * bobVal;
      if (aliceVal !== bobVal) state.oppositeCount += 1;
      state.recentPairs.push({ alice: aliceVal, bob: bobVal });
    } else {
      state.recentPairs.push({ alice: null, bob: bobVal });
    }

    if (state.recentPairs.length > 10) {
      state.recentPairs.shift();
    }
    updateFtlStats();
  }

  function firePair(instant) {
    const { alice, bob } = sampleQuantumPair(state.aliceAngle, state.bobAngle, state.aliceFlipped);
    if (instant) {
      recordFtlOutcome(alice, bob, state.aliceMeasuring);
    } else {
      state.flying.push({
        progress: 0,
        alice,
        bob,
        aliceActive: state.aliceMeasuring,
      });
    }
  }

  function formatAliceLabel() {
    if (!state.aliceMeasuring) return "OFF";
    const flipTag = state.aliceFlipped ? " [FLIPPED]" : "";
    if (state.aliceAngle === 0) return '0° ("YES")' + flipTag;
    if (state.aliceAngle === 90) return '90° ("NO")' + flipTag;
    return state.aliceAngle + "°" + flipTag;
  }

  function updateFtlStats() {
    statPairs.textContent = state.pairs.toLocaleString();
    const upPct = state.pairs > 0 ? (state.bobUp / state.pairs) * 100 : 50;
    const downPct = state.pairs > 0 ? (state.bobDown / state.pairs) * 100 : 50;
    statBobUp.textContent = upPct.toFixed(1) + "%";
    statBobDown.textContent = downPct.toFixed(1) + "%";

    if (!state.compareLogs) {
      statCorr.textContent = "Locked (send radio log)";
      statCorr.style.color = "#93aab9";
    } else if (state.measuredBothCount === 0) {
      statCorr.textContent = "Alice didn't measure";
      statCorr.style.color = "#93aab9";
    } else {
      const emp = state.productSum / state.measuredBothCount;
      const oppPct = (state.oppositeCount / state.measuredBothCount) * 100;
      statCorr.textContent = oppPct.toFixed(0) + "% opposite (E = " + emp.toFixed(2) + ")";
      statCorr.style.color = "#3ecfbe";
    }
  }

  function updateNarrator() {
    if (state.mode === "ftl") {
      if (state.radioAnim >= 0 && state.radioAnim < 1) {
        narrator.innerHTML =
          "<strong>Sending Alice's notebook by radio:</strong> Even though the entangled particles arrived immediately, Alice's log still has to travel at light speed (12 minutes to Mars).";
      } else if (!state.compareLogs) {
        if (state.aliceFlipped) {
          narrator.innerHTML =
            "<strong>You physically flipped Alice's particle!</strong> Look at Bob's Mars bar: it did NOT flip. It is still pure 50/50 random noise. Flipping Particle A never flips Particle B!";
        } else {
          narrator.innerHTML =
            "<strong>Bob's view on Mars:</strong> Alice is set to <strong>" +
            formatAliceLabel() +
            "</strong>, yet Bob's meter stays glued near 50% Up / 50% Down. Try changing Alice's setting or flipping her particle: Bob still sees pure coin flips!";
        }
      } else {
        const diff = Math.abs(state.aliceAngle - state.bobAngle);
        let oppTheory = Math.pow(Math.cos((diff * Math.PI) / 360), 2) * 100;
        if (state.aliceFlipped) oppTheory = 100 - oppTheory;
        narrator.innerHTML =
          "<strong>Radio log arrived!</strong> Now you can compare Alice and Bob side by side. With &Delta;&theta; = " +
          diff +
          "&deg;" +
          (state.aliceFlipped ? " and Alice's particle flipped" : "") +
          ", their spins come out opposite <strong>" +
          oppTheory.toFixed(0) +
          "%</strong> of the time. The link was real all along, you just needed a normal light-speed signal to see it.";
      }
    } else if (state.mode === "bell") {
      const total = state.bellCounts.reduce((a, b) => a + b, 0);
      const S = computeBellS();
      if (total === 0) {
        narrator.innerHTML =
          "<strong>CHSH Bell Test:</strong> Pick Real Quantum Singlet or Classical Pre-Packed Instructions, then click <em>Run +2,000 Trials</em>. Classical hidden recipes can never beat 2.00.";
      } else if (state.bellModel === "quantum") {
        narrator.innerHTML =
          "<strong>Real Quantum Singlet:</strong> Score <strong>S = " +
          S.toFixed(3) +
          "</strong>, breaking right past the classical ceiling of 2.00 (quantum limit 2&radic;2 &approx; 2.828). This matches real lab tests by Aspect (1982) and Hensen et al. (2015).";
      } else {
        narrator.innerHTML =
          "<strong>Classical Pre-Packed Instructions:</strong> Score <strong>S = " +
          S.toFixed(3) +
          "</strong>. No matter how clever the hidden recipe is, any local pre-set instruction list stays trapped at or below 2.00.";
      }
    } else {
      if (!state.eveActive) {
        narrator.innerHTML =
          "<strong>Hacker (Eve) is OFF:</strong> Entangled pairs arrive untouched. Alice and Bob compare a sample over normal radio and get <strong>S = " +
          state.qkdS.toFixed(2) +
          " &gt; 2.00</strong>. The laws of physics prove nobody tapped the line, so their secret key is safe!";
      } else {
        narrator.innerHTML =
          "<strong>SPY CAUGHT!</strong> Eve secretly measured particles on the line to steal the key. Her physical measurement broke the entanglement (just like the slit sensor in the Double-Slit lab!), crashing the Bell score to <strong>S = " +
          state.qkdS.toFixed(2) +
          " &le; 2.00</strong>. Alice and Bob immediately throw the compromised key away!";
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
        state.bellModel === "quantum" ? sampleQuantumPair(a, b, false) : sampleClassicalPair(a, b);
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
      bellVerdictOut.textContent = "Click Run Trials";
      bellVerdictOut.style.color = "#93aab9";
    } else if (S > 2.05) {
      bellVerdictOut.textContent = "Beats Bell Limit (Quantum!)";
      bellVerdictOut.style.color = "#3ecfbe";
    } else {
      bellVerdictOut.textContent = "Stuck at S ≤ 2 (Classical)";
      bellVerdictOut.style.color = "#e8a35c";
    }
    updateNarrator();
  }

  function runQkdCheck() {
    // Run 1,600 CHSH sample trials with or without Eve intercept-resend
    const pairs = [
      [0, 45],
      [0, 135],
      [90, 45],
      [90, 135],
    ];
    const counts = [0, 0, 0, 0];
    const sums = [0, 0, 0, 0];
    for (let i = 0; i < 1600; i++) {
      const idx = i & 3;
      const [a, b] = pairs[idx];
      const res = state.eveActive
        ? sampleInterceptResendPair(a, b)
        : sampleQuantumPair(a, b, false);
      counts[idx] += 1;
      sums[idx] += res.alice * res.bob;
    }
    const E = sums.map((s, i) => s / counts[i]);
    state.qkdS = Math.abs(E[0] - E[1] + E[2] + E[3]);

    // Generate 12-bit key preview
    let bits = "";
    for (let i = 0; i < 12; i++) {
      bits += Math.random() < 0.5 ? "1" : "0";
    }
    state.qkdKey = bits;

    qkdSOut.textContent = state.qkdS.toFixed(2);
    if (state.qkdS > 2.05) {
      qkdKeyOut.textContent = state.qkdKey;
      qkdKeyOut.style.color = "#3ecfbe";
      qkdStatusOut.textContent = "SECURE (Key Accepted)";
      qkdStatusOut.style.color = "#3ecfbe";
    } else {
      qkdKeyOut.textContent = "DISCARDED";
      qkdKeyOut.style.color = "#e57a73";
      qkdStatusOut.textContent = "SPY CAUGHT! (S ≤ 2)";
      qkdStatusOut.style.color = "#e57a73";
    }
    updateNarrator();
  }

  function resetFtl() {
    state.pairs = 0;
    state.bobUp = 0;
    state.bobDown = 0;
    state.oppositeCount = 0;
    state.measuredBothCount = 0;
    state.productSum = 0;
    state.recentPairs = [];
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

  function drawDial(cx, cy, r, angleDeg, color, active) {
    ctx.save();
    ctx.fillStyle = "rgba(8, 20, 30, 0.9)";
    ctx.strokeStyle = active ? color : "rgba(147, 170, 185, 0.35)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (active) {
      const rad = (angleDeg * Math.PI) / 180;
      const dx = Math.sin(rad) * (r * 0.68);
      const dy = -Math.cos(rad) * (r * 0.68);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - dx, cy - dy);
      ctx.lineTo(cx + dx, cy + dy);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#93aab9";
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("OFF", cx, cy + 3.5);
    }
    ctx.restore();
  }

  function drawFtlCanvas(W, H, dt) {
    const mobile = W < 640;
    const topY = 18;
    const labH = 198;
    const cy = topY + labH * 0.5;
    const cardW = mobile ? W * 0.32 : W * 0.28;
    const aliceBoxX = 16;
    const bobBoxX = W - cardW - 16;
    const srcX = W * 0.5;

    if (state.stream) {
      state.emitAccum += dt * 3.8;
      while (state.emitAccum >= 1) {
        state.emitAccum -= 1;
        firePair(false);
      }
    }

    if (state.radioAnim >= 0 && state.radioAnim < 1) {
      state.radioAnim += dt * 0.95;
      if (state.radioAnim >= 1) {
        state.radioAnim = 1;
        state.compareLogs = true;
        btnCompare.textContent = "Hide Alice's Log (Back to Mars-Only View)";
        updateFtlStats();
        updateNarrator();
      }
    }

    // Alice Lab Card (Earth)
    ctx.fillStyle = "rgba(13, 29, 43, 0.85)";
    ctx.strokeStyle = state.aliceFlipped ? "rgba(232, 163, 92, 0.65)" : "rgba(62, 207, 190, 0.32)";
    ctx.lineWidth = state.aliceFlipped ? 1.6 : 1;
    ctx.beginPath();
    ctx.roundRect(aliceBoxX, topY, cardW, labH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#3ecfbe";
    ctx.font = (mobile ? "600 11px" : "600 12.5px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("ALICE (EARTH)", aliceBoxX + cardW / 2, topY + 24);

    drawDial(aliceBoxX + cardW / 2, topY + 78, mobile ? 22 : 28, state.aliceAngle, "#3ecfbe", state.aliceMeasuring);

    ctx.fillStyle = "#ecf3f8";
    ctx.font = (mobile ? "600 10.5px" : "600 12px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.fillText(formatAliceLabel(), aliceBoxX + cardW / 2, topY + 128);

    ctx.fillStyle = state.aliceFlipped ? "#e8a35c" : "#93aab9";
    ctx.font = (mobile ? "10px" : "11px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      state.aliceFlipped
        ? "Magnet flipping Alice's spin!"
        : state.aliceMeasuring
        ? "Trying to signal Mars"
        : "Not measuring pairs",
      aliceBoxX + cardW / 2,
      topY + 148
    );

    // Bob Lab Card (Mars)
    ctx.fillStyle = "rgba(13, 29, 43, 0.85)";
    ctx.strokeStyle = "rgba(232, 163, 92, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bobBoxX, topY, cardW, labH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e8a35c";
    ctx.font = (mobile ? "600 11px" : "600 12.5px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("BOB (MARS)", bobBoxX + cardW / 2, topY + 24);

    drawDial(bobBoxX + cardW / 2, topY + 74, mobile ? 20 : 25, state.bobAngle, "#e8a35c", true);

    const barPad = 14;
    const barX = bobBoxX + barPad;
    const barW = cardW - barPad * 2;
    const barY = topY + 122;
    const barH = 14;
    const upFrac = state.pairs > 0 ? state.bobUp / state.pairs : 0.5;

    ctx.fillStyle = "#162d3d";
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 5);
    ctx.fill();

    ctx.fillStyle = "#3ecfbe";
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(4, barW * upFrac), barH, [5, 0, 0, 5]);
    ctx.fill();

    ctx.fillStyle = "#e8a35c";
    ctx.beginPath();
    ctx.roundRect(barX + barW * upFrac, barY, Math.max(4, barW * (1 - upFrac)), barH, [0, 5, 5, 0]);
    ctx.fill();

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(barX + barW * 0.5, barY - 2);
    ctx.lineTo(barX + barW * 0.5, barY + barH + 2);
    ctx.stroke();

    ctx.font = (mobile ? "600 10px" : "600 11px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillStyle = "#3ecfbe";
    ctx.fillText("↑ " + (upFrac * 100).toFixed(0) + "%", barX, barY + 29);
    ctx.textAlign = "right";
    ctx.fillStyle = "#e8a35c";
    ctx.fillText("↓ " + ((1 - upFrac) * 100).toFixed(0) + "%", barX + barW, barY + 29);

    ctx.textAlign = "center";
    ctx.fillStyle = "#93aab9";
    ctx.font = (mobile ? "10px" : "11px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Always ~50/50 random noise", bobBoxX + cardW / 2, topY + 178);

    // Track between Alice and Bob
    const trackL = aliceBoxX + cardW;
    const trackR = bobBoxX;
    ctx.strokeStyle = "rgba(147, 170, 185, 0.22)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(trackL, cy);
    ctx.lineTo(trackR, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    const glow = ctx.createRadialGradient(srcX, cy, 2, srcX, cy, 24);
    glow.addColorStop(0, "rgba(62, 207, 190, 0.85)");
    glow.addColorStop(1, "rgba(62, 207, 190, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(srcX, cy, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#081c28";
    ctx.strokeStyle = "#3ecfbe";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(srcX, cy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#93aab9";
    ctx.font = (mobile ? "10px" : "11.5px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Entangled Pair Source", srcX, cy - 22);
    ctx.fillText("12 light-min apart", srcX, cy + 28);

    for (let i = state.flying.length - 1; i >= 0; i--) {
      const f = state.flying[i];
      f.progress += dt * 1.2;
      if (f.progress >= 1) {
        recordFtlOutcome(f.alice, f.bob, f.aliceActive);
        state.flying.splice(i, 1);
        continue;
      }
      const ax = srcX - f.progress * (srcX - trackL);
      const bx = srcX + f.progress * (trackR - srcX);

      ctx.strokeStyle = "rgba(62, 207, 190, " + ((1 - f.progress) * 0.3).toFixed(3) + ")";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ax, cy);
      ctx.lineTo(bx, cy);
      ctx.stroke();

      ctx.fillStyle = "#3ecfbe";
      ctx.beginPath();
      ctx.arc(ax, cy, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e8a35c";
      ctx.beginPath();
      ctx.arc(bx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (state.radioAnim >= 0 && state.radioAnim < 1) {
      const rx = trackL + state.radioAnim * (trackR - trackL);
      const ry = topY + 34;
      ctx.strokeStyle = "#e8a35c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(trackL, ry);
      ctx.lineTo(rx, ry);
      ctx.stroke();

      ctx.fillStyle = "#e8a35c";
      ctx.beginPath();
      ctx.arc(rx, ry, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Radio log (speed c)", rx, ry - 10);
    }

    // Bottom Comparison Table
    const tableY = topY + labH + 18;
    const tableH = H - tableY - 16;
    const tableW = W - 32;

    ctx.fillStyle = "rgba(10, 24, 36, 0.88)";
    ctx.strokeStyle = "rgba(132, 174, 198, 0.24)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, tableY, tableW, tableH, 12);
    ctx.fill();
    ctx.stroke();

    const labelColW = mobile ? 112 : 165;
    const colStart = 16 + labelColW;
    const colStep = (tableW - labelColW - 18) / 10;

    ctx.textAlign = "left";
    ctx.font = (mobile ? "600 10.5px" : "600 12px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#e8a35c";
    ctx.fillText("Bob's Mars Log:", 28, tableY + 36);

    ctx.fillStyle = state.compareLogs ? "#3ecfbe" : "#93aab9";
    ctx.fillText(state.compareLogs ? "Alice's Earth Log:" : "Alice's Log:", 28, tableY + 72);

    ctx.fillStyle = "#93aab9";
    ctx.fillText("Comparison:", 28, tableY + 108);

    if (!state.compareLogs) {
      for (let i = 0; i < state.recentPairs.length; i++) {
        const cx = colStart + (i + 0.5) * colStep;
        const b = state.recentPairs[i].bob;
        ctx.fillStyle = b === 1 ? "#3ecfbe" : "#e8a35c";
        ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = "center";
        ctx.fillText(b === 1 ? "↑" : "↓", cx, tableY + 37);
      }

      ctx.fillStyle = "rgba(22, 45, 61, 0.72)";
      ctx.beginPath();
      ctx.roundRect(colStart, tableY + 54, tableW - labelColW - 18, 66, 8);
      ctx.fill();

      ctx.fillStyle = "#93aab9";
      ctx.font = (mobile ? "11px" : "12.5px") + ' "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(
        "Hidden on Earth (12 light-min away). Click 'Send Alice's Log by Radio' to compare!",
        colStart + (tableW - labelColW - 18) / 2,
        tableY + 91
      );
    } else {
      for (let i = 0; i < state.recentPairs.length; i++) {
        const cx = colStart + (i + 0.5) * colStep;
        const p = state.recentPairs[i];

        ctx.fillStyle = p.bob === 1 ? "#3ecfbe" : "#e8a35c";
        ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = "center";
        ctx.fillText(p.bob === 1 ? "↑" : "↓", cx, tableY + 37);

        if (p.alice === null) {
          ctx.fillStyle = "#93aab9";
          ctx.fillText("off", cx, tableY + 73);
          ctx.font = '11px "Plus Jakarta Sans", sans-serif';
          ctx.fillText("-", cx, tableY + 108);
        } else {
          ctx.fillStyle = p.alice === 1 ? "#3ecfbe" : "#e8a35c";
          ctx.fillText(p.alice === 1 ? "↑" : "↓", cx, tableY + 73);

          const opp = p.alice !== p.bob;
          ctx.fillStyle = opp ? "#3ecfbe" : "#e8a35c";
          ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(opp ? "OPP" : "SAME", cx, tableY + 108);
        }
      }
    }
  }

  function drawBellCanvas(W, H) {
    const mobile = W < 620;
    const padL = 52;
    const padT = 44;
    const padB = 46;
    const plotW = W * 0.56 - padL;
    const plotH = H - padT - padB;

    ctx.strokeStyle = "rgba(132, 174, 198, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

    const zeroY = padT + plotH * 0.5;
    ctx.strokeStyle = "rgba(132, 174, 198, 0.2)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, zeroY);
    ctx.lineTo(padL + plotW, zeroY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = "#e8a35c";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT);
    ctx.stroke();
    ctx.setLineDash([]);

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

    [45, 135].forEach((deg) => {
      const x = padL + (deg / 180) * plotW;
      const eq = -Math.cos((deg * Math.PI) / 180);
      const yq = zeroY - eq * (plotH * 0.5);
      ctx.fillStyle = "#3ecfbe";
      ctx.beginPath();
      ctx.arc(x, yq, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "#ecf3f8";
    ctx.font = (mobile ? "600 11px" : "600 13px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("Correlation E(Δθ): Quantum vs. Classical", padL, 26);

    ctx.fillStyle = "#93aab9";
    ctx.font = '11px "Plus Jakarta Sans", sans-serif';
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

    ctx.textAlign = "left";
    ctx.fillStyle = "#3ecfbe";
    ctx.fillText("Solid: Quantum −cos(Δθ)", padL + 10, padT + 18);
    ctx.fillStyle = "#e8a35c";
    ctx.fillText("Dashed: Classical hidden recipe", padL + 10, padT + 35);

    const gx = W * 0.63;
    const gw = W * 0.32;
    const gy = padT;
    const gh = plotH;

    ctx.fillStyle = "rgba(10, 24, 36, 0.85)";
    ctx.strokeStyle = "rgba(132, 174, 198, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(gx, gy, gw, gh, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ecf3f8";
    ctx.textAlign = "center";
    ctx.font = (mobile ? "600 11.5px" : "600 13px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Live CHSH Score S", gx + gw / 2, 26);

    const S = computeBellS();
    const maxS = 3.0;
    const barW = Math.min(72, gw * 0.38);
    const barX = gx + gw * 0.5 - barW * 0.5;
    const barBot = gy + gh - 24;
    const barMaxH = gh - 50;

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
    ctx.font = '11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "right";
    ctx.fillText("Classical Limit S = 2.00", gx + gw - 12, bellY - 6);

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

    const barH = Math.min(barMaxH, (S / maxS) * barMaxH);
    ctx.fillStyle = S > 2.02 ? "#3ecfbe" : "#e8a35c";
    ctx.beginPath();
    ctx.roundRect(barX, barBot - barH, barW, barH, [6, 6, 0, 0]);
    ctx.fill();

    ctx.fillStyle = "#ecf3f8";
    ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("S = " + S.toFixed(2), gx + gw / 2, barBot + 16);
  }

  function drawQkdCanvas(W, H, dt) {
    const mobile = W < 620;
    const cy = H * 0.36;
    const aliceX = W * 0.13;
    const srcX = W * 0.42;
    const eveX = W * 0.65;
    const bobX = W * 0.87;

    // Emit QKD particle pulses
    state.qkdAccum += dt * 2.4;
    while (state.qkdAccum >= 1) {
      state.qkdAccum -= 1;
      state.qkdPulses.push({ progress: 0, disturbed: false });
    }

    // Channel line
    ctx.strokeStyle = state.eveActive ? "rgba(229, 122, 115, 0.35)" : "rgba(62, 207, 190, 0.28)";
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(aliceX + 34, cy);
    ctx.lineTo(bobX - 34, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Update & draw pulses
    for (let i = state.qkdPulses.length - 1; i >= 0; i--) {
      const p = state.qkdPulses[i];
      p.progress += dt * 0.85;
      if (p.progress >= 1) {
        state.qkdPulses.splice(i, 1);
        continue;
      }
      const ax = srcX - p.progress * (srcX - aliceX - 34);
      const bx = srcX + p.progress * (bobX - 34 - srcX);
      if (state.eveActive && bx >= eveX) p.disturbed = true;

      ctx.fillStyle = "#3ecfbe";
      ctx.beginPath();
      ctx.arc(ax, cy, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.disturbed ? "#e57a73" : "#3ecfbe";
      ctx.beginPath();
      ctx.arc(bx, cy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Alice & Bob nodes
    drawNode(aliceX, cy, "#3ecfbe", "ALICE", "Earth");
    drawNode(bobX, cy, "#3ecfbe", "BOB", "Mars");

    // Entangled Source
    ctx.fillStyle = "#081c28";
    ctx.strokeStyle = "#3ecfbe";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(srcX, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#93aab9";
    ctx.font = '11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Entangled Source", srcX, cy - 22);

    // Hacker (Eve) box on Bob's line
    ctx.fillStyle = state.eveActive ? "rgba(229, 122, 115, 0.16)" : "rgba(13, 29, 43, 0.5)";
    ctx.strokeStyle = state.eveActive ? "#e57a73" : "rgba(147, 170, 185, 0.25)";
    ctx.lineWidth = state.eveActive ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(eveX - 38, cy - 30, 76, 60, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = state.eveActive ? "#e57a73" : "#93aab9";
    ctx.font = '600 11.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("EVE (SPY)", eveX, cy - 4);
    ctx.font = '10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(state.eveActive ? "TAPPING LINE" : "Off", eveX, cy + 14);

    // Bottom Security Meter Card
    const boxY = H * 0.56;
    const boxH = H - boxY - 20;
    const boxW = W - 36;

    ctx.fillStyle = "rgba(10, 24, 36, 0.88)";
    ctx.strokeStyle = state.qkdS > 2.05 ? "rgba(62, 207, 190, 0.45)" : "rgba(229, 122, 115, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(18, boxY, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();

    const padX = 36;
    const barW = boxW - 36;
    const barY = boxY + 56;
    const barH = 22;

    ctx.fillStyle = "#ecf3f8";
    ctx.textAlign = "left";
    ctx.font = (mobile ? "600 12px" : "600 13.5px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      "Step 2: Alice & Bob compare a sample over normal radio (speed c) to check Bell Score S",
      padX,
      boxY + 32
    );

    // Horizontal gauge 0 -> 3.0 with threshold at 2.0
    ctx.fillStyle = "#162d3d";
    ctx.beginPath();
    ctx.roundRect(padX, barY, barW, barH, 6);
    ctx.fill();

    const fillW = Math.min(barW, (state.qkdS / 3.0) * barW);
    ctx.fillStyle = state.qkdS > 2.05 ? "#3ecfbe" : "#e57a73";
    ctx.beginPath();
    ctx.roundRect(padX, barY, fillW, barH, 6);
    ctx.fill();

    // Threshold marker at S = 2.00
    const threshX = padX + (2.0 / 3.0) * barW;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(threshX, barY - 6);
    ctx.lineTo(threshX, barY + barH + 6);
    ctx.stroke();

    ctx.fillStyle = "#ecf3f8";
    ctx.font = '600 11.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("Spy Alarm Threshold (S = 2.00)", threshX, barY + barH + 22);

    ctx.textAlign = "left";
    ctx.fillStyle = state.qkdS > 2.05 ? "#3ecfbe" : "#e57a73";
    ctx.font = (mobile ? "600 12px" : "600 14px") + ' "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      state.qkdS > 2.05
        ? "S = " + state.qkdS.toFixed(2) + " > 2.00 : Entanglement intact! No spy tapped the line. Secret key accepted."
        : "S = " + state.qkdS.toFixed(2) + " ≤ 2.00 : ALARM! Eve's measurement broke entanglement. Secret key discarded!",
      padX,
      boxY + boxH - 22
    );
  }

  function drawNode(cx, cy, color, title, sub) {
    ctx.fillStyle = "rgba(13, 29, 43, 0.9)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(title, cx, cy + 2);
    ctx.fillStyle = "#93aab9";
    ctx.font = '10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sub, cx, cy + 17);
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
    } else if (state.mode === "bell") {
      drawBellCanvas(W, H);
    } else {
      drawQkdCanvas(W, H, dt);
    }

    requestAnimationFrame(draw);
  }

  // Mode switcher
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
      controlsQkd.classList.toggle("is-hidden", state.mode !== "qkd");
      if (state.mode === "qkd") runQkdCheck();
      else updateNarrator();
    });
  });

  // Mode 1 listeners
  aliceSlider.addEventListener("input", () => {
    state.aliceAngle = Number(aliceSlider.value);
    aliceOut.textContent = formatAliceLabel();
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
      aliceOut.textContent = formatAliceLabel();
      document.querySelectorAll("[data-alice-preset]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      updateFtlStats();
      updateNarrator();
    });
  });

  btnAliceFlip.addEventListener("click", () => {
    state.aliceFlipped = !state.aliceFlipped;
    btnAliceFlip.textContent = "Flip Alice's Particle: " + (state.aliceFlipped ? "ON" : "OFF");
    btnAliceFlip.classList.toggle("is-active", state.aliceFlipped);
    aliceOut.textContent = formatAliceLabel();
    updateFtlStats();
    updateNarrator();
  });

  btnAliceToggle.addEventListener("click", () => {
    state.aliceMeasuring = !state.aliceMeasuring;
    btnAliceToggle.textContent = "Alice Measuring: " + (state.aliceMeasuring ? "ON" : "OFF");
    btnAliceToggle.classList.toggle("is-active", state.aliceMeasuring);
    aliceOut.textContent = formatAliceLabel();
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
    if (state.compareLogs) {
      state.compareLogs = false;
      state.radioAnim = -1;
      btnCompare.textContent = "Send Alice's Log by Radio (Light Speed)";
      updateFtlStats();
      updateNarrator();
    } else if (state.radioAnim < 0) {
      state.radioAnim = 0;
      btnCompare.textContent = "Sending radio signal to Mars...";
      updateNarrator();
    }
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

  // Mode 3 (QKD) listeners
  document.querySelectorAll("[data-eve]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.eveActive = btn.dataset.eve === "on";
      document.querySelectorAll("[data-eve]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      runQkdCheck();
    });
  });

  document.getElementById("btn-run-qkd").addEventListener("click", runQkdCheck);

  window.addEventListener("resize", resize);

  resize();
  updateFtlStats();
  updateNarrator();
  requestAnimationFrame(draw);
})();
