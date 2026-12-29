(() => {
  const canvas = document.getElementById("game");
  const context = canvas.getContext("2d");
  const scoreElement = document.getElementById("score");
  const scoreHud = document.querySelector(".score-hud");
  const comboCounter = document.getElementById("combo-counter");
  const timerElement = document.getElementById("timer");
  const timerCard = document.querySelector(".timer-card");
  const timerExtension = document.getElementById("timer-extension");
  const levelElement = document.getElementById("level");
  const rigSpeedElement = document.getElementById("rig-speed");
  const rigReadout = document.getElementById("rig-readout");
  const meterFill = document.getElementById("meter-fill");
  const rigNeedle = document.getElementById("rig-needle");
  const rigMeter = document.querySelector(".rig-meter");
  const flywheels = [
    {
      ratio: 0.84,
      safeMinRpm: 500,
      safeMaxRpm: 4200,
      redline: 4800,
      response: 6,
      direction: 1,
      phase: 0,
      rpm: 612,
      name: "WHEEL A",
      rotor: document.getElementById("flywheel-a-rotor"),
      value: document.getElementById("flywheel-a-rpm"),
      meter: document.getElementById("flywheel-a"),
      bar: document.getElementById("flywheel-a-bar")
    },
    {
      ratio: 0.75,
      safeMinRpm: 450,
      safeMaxRpm: 3650,
      redline: 4200,
      response: 7,
      direction: -1,
      phase: 0,
      rpm: 518.5,
      name: "WHEEL B",
      rotor: document.getElementById("flywheel-b-rotor"),
      value: document.getElementById("flywheel-b-rpm"),
      meter: document.getElementById("flywheel-b"),
      bar: document.getElementById("flywheel-b-bar")
    }
  ];
  const overlay = document.getElementById("overlay");
  const overlayEyebrow = document.getElementById("overlay-eyebrow");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayCopy = document.getElementById("overlay-copy");
  const startButton = document.getElementById("start-button");
  const flywheelPanel = document.querySelector(".flywheel-panel");
  const flywheelState = document.getElementById("flywheel-state");
  const flywheelAlert = document.getElementById("flywheel-alert");
  const flywheelAlertText = document.getElementById("flywheel-alert-text");
  const cleanPassToast = document.getElementById("clean-pass-toast");

  if (!context) {
    throw new Error("This browser does not support the canvas game.");
  }

  const width = canvas.width;
  const height = canvas.height;
  const roundDuration = 60;
  const maxShaftRpm = 6000;
  const alignmentMinRpm = 2800;
  const alignmentMaxRpm = 3600;
  const cleanPassBonus = 100;
  const cleanPassDistance = 52;
  const cleanPassTimeExtension = 2;
  const maxComboMultiplier = 5;
  const redlineGracePeriod = 0.65;
  const channelInset = width * 0.285;
  const keys = new Set();
  const controlKeys = new Set(["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "w", "s"]);
  const snowflakes = Array.from({ length: 115 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    size: Math.random() * 2 + 0.6,
    alpha: Math.random() * 0.55 + 0.2,
    drift: Math.random() * 18 + 7,
    sway: Math.random() * 16 + 5,
    phase: Math.random() * Math.PI * 2
  }));
  const rig = {
    x: width / 2,
    y: height - 67,
    radius: 21,
    velocityX: 0,
    maxSpeed: 390,
    acceleration: 1120,
    friction: 7,
    shaftRpm: 850,
    targetShaftRpm: 850
  };
  let asteroids = [];
  let particles = [];
  let active = false;
  let score = 0;
  let elapsed = 0;
  let timeRemaining = roundDuration;
  let displayedTime = null;
  let cleanPassPoints = 0;
  let comboCount = 0;
  let cleanPassToastRemaining = 0;
  let timeExtensionRemaining = 0;
  let spawnTimer = 0;
  let lastTime = null;
  let pointerTargetX = null;
  let dialDragging = false;
  let redlineDuration = 0;

  function clamp(value, min, max) {
    return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min;
  }

  function setTargetShaftRpm(value) {
    if (!Number.isFinite(value)) return;
    rig.targetShaftRpm = clamp(value, 0, maxShaftRpm);
  }

  function drawMountain(points, color, highlight) {
    context.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.lineTo(width, height * 0.62);
    context.lineTo(0, height * 0.62);
    context.closePath();
    context.fillStyle = color;
    context.fill();

    context.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.strokeStyle = highlight;
    context.lineWidth = 1.5;
    context.stroke();
  }

  function drawIceberg(x, y, scale, shade) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = shade;
    context.beginPath();
    context.moveTo(-44, 13);
    context.lineTo(-25, -5);
    context.lineTo(-9, -3);
    context.lineTo(3, -29);
    context.lineTo(14, -8);
    context.lineTo(31, -15);
    context.lineTo(48, 13);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(186, 230, 245, .48)";
    context.lineWidth = 1;
    context.stroke();
    context.beginPath();
    context.moveTo(-25, -5);
    context.lineTo(-9, -3);
    context.lineTo(3, -29);
    context.lineTo(14, -8);
    context.lineTo(31, -15);
    context.strokeStyle = "rgba(226, 247, 255, .48)";
    context.stroke();
    context.restore();
  }

  function updateEnvironment(delta) {
    for (const flake of snowflakes) {
      flake.y += flake.drift * delta;
      flake.x += Math.sin(flake.phase + flake.y * 0.018) * flake.sway * delta;
      if (flake.y > height) {
        flake.y = -flake.size;
        flake.x = Math.random() * width;
      }
      if (flake.x < 0) flake.x = width;
      if (flake.x > width) flake.x = 0;
    }
  }

  function drawBackground() {
    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#111b2b");
    sky.addColorStop(0.52, "#14283a");
    sky.addColorStop(1, "#0b1c2b");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    const glow = context.createRadialGradient(width / 2, height * 0.35, 8, width / 2, height * 0.35, width * 0.58);
    glow.addColorStop(0, "rgba(116, 190, 213, .13)");
    glow.addColorStop(1, "rgba(12, 24, 39, 0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    drawMountain(
      [[0, 229], [86, 102], [143, 168], [242, 69], [322, 190], [407, 132], [483, 207], [575, 116], [660, 190], [751, 81], [829, 172], [907, 110], [960, 194]],
      "#24374a",
      "rgba(180, 218, 234, .28)"
    );
    drawMountain(
      [[0, 256], [75, 182], [137, 222], [221, 130], [294, 239], [359, 190], [438, 268], [516, 205], [591, 252], [674, 163], [743, 244], [823, 183], [896, 249], [960, 185]],
      "#1a2c40",
      "rgba(143, 192, 213, .24)"
    );

    const fjord = context.createLinearGradient(0, height * 0.32, 0, height);
    fjord.addColorStop(0, "rgba(44, 85, 106, .42)");
    fjord.addColorStop(0.55, "rgba(14, 43, 61, .8)");
    fjord.addColorStop(1, "rgba(7, 24, 39, .96)");
    context.fillStyle = fjord;
    context.fillRect(0, height * 0.31, width, height * 0.69);

    context.strokeStyle = "rgba(150, 210, 230, .11)";
    context.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      const y = 266 + i * 31;
      const span = 50 + i * 15;
      context.beginPath();
      context.moveTo(width / 2 - span, y);
      context.quadraticCurveTo(width / 2, y + 7, width / 2 + span, y);
      context.stroke();
    }

    const leftBank = context.createLinearGradient(0, 230, 270, height);
    leftBank.addColorStop(0, "#a9c5d2");
    leftBank.addColorStop(0.22, "#6c8ba0");
    leftBank.addColorStop(1, "#263e53");
    context.fillStyle = leftBank;
    context.beginPath();
    context.moveTo(0, 202);
    context.lineTo(64, 224);
    context.lineTo(111, 213);
    context.lineTo(158, 247);
    context.lineTo(188, 283);
    context.lineTo(209, 328);
    context.lineTo(245, 385);
    context.lineTo(270, height);
    context.lineTo(0, height);
    context.closePath();
    context.fill();

    const rightBank = context.createLinearGradient(width, 230, width - 270, height);
    rightBank.addColorStop(0, "#a9c5d2");
    rightBank.addColorStop(0.22, "#6c8ba0");
    rightBank.addColorStop(1, "#263e53");
    context.fillStyle = rightBank;
    context.beginPath();
    context.moveTo(width, 202);
    context.lineTo(width - 64, 224);
    context.lineTo(width - 111, 213);
    context.lineTo(width - 158, 247);
    context.lineTo(width - 188, 283);
    context.lineTo(width - 209, 328);
    context.lineTo(width - 245, 385);
    context.lineTo(width - 270, height);
    context.lineTo(width, height);
    context.closePath();
    context.fill();

    context.strokeStyle = "rgba(211, 240, 249, .68)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, 202);
    context.lineTo(64, 224);
    context.lineTo(111, 213);
    context.lineTo(158, 247);
    context.lineTo(188, 283);
    context.lineTo(209, 328);
    context.lineTo(245, 385);
    context.moveTo(width, 202);
    context.lineTo(width - 64, 224);
    context.lineTo(width - 111, 213);
    context.lineTo(width - 158, 247);
    context.lineTo(width - 188, 283);
    context.lineTo(width - 209, 328);
    context.lineTo(width - 245, 385);
    context.stroke();

    drawIceberg(95, 347, 1.25, "#52758a");
    drawIceberg(178, 458, 0.76, "#3d6078");
    drawIceberg(width - 99, 368, 1.12, "#52758a");
    drawIceberg(width - 176, 487, 0.7, "#3d6078");

    for (const flake of snowflakes) {
      context.globalAlpha = flake.alpha;
      context.fillStyle = "#dff4ff";
      context.beginPath();
      context.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function renderTachometer() {
    const rpm = Math.round(rig.shaftRpm);
    const fraction = rpm / maxShaftRpm;
    rigSpeedElement.textContent = String(rpm).padStart(4, "0");
    rigReadout.setAttribute("aria-valuenow", String(rpm));
    rigReadout.setAttribute("aria-valuetext", `${rpm} RPM`);
    meterFill.style.strokeDasharray = `${fraction * 100} 100`;
    rigNeedle.style.transform = `rotate(${-90 + fraction * 180}deg)`;
  }

  function renderCountdown() {
    const secondsRemaining = Math.ceil(Math.max(0, timeRemaining));
    if (secondsRemaining === displayedTime) return;
    displayedTime = secondsRemaining;
    const minutes = Math.floor(secondsRemaining / 60);
    const seconds = secondsRemaining % 60;
    timerElement.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  function showTimeExtension(seconds) {
    timeRemaining += seconds;
    renderCountdown();
    timerExtension.textContent = `+${seconds}s`;
    timerExtension.hidden = false;
    timerExtension.classList.remove("is-visible");
    timerCard.classList.remove("is-extended");
    void timerExtension.offsetWidth;
    timerExtension.classList.add("is-visible");
    timerCard.classList.add("is-extended");
    timeExtensionRemaining = 1.15;
  }

  function updateFlywheels(delta) {
    let alignmentError = 0;
    for (const flywheel of flywheels) {
      const targetRpm = rig.shaftRpm * flywheel.ratio;
      flywheel.rpm += (targetRpm - flywheel.rpm) * Math.min(1, delta * flywheel.response);
      flywheel.rpm = clamp(flywheel.rpm, 0, flywheel.redline * 1.15);
      alignmentError = Math.max(alignmentError, Math.abs(targetRpm - flywheel.rpm) / Math.max(targetRpm, flywheel.safeMinRpm));
      flywheel.phase = (flywheel.phase + flywheel.direction * flywheel.rpm / flywheel.redline * 300 * delta + 360) % 360;

      const rpm = Math.round(flywheel.rpm);
      flywheel.value.textContent = String(rpm).padStart(4, "0");
      flywheel.meter.setAttribute("aria-valuenow", String(rpm));
      flywheel.meter.setAttribute("aria-valuetext", `${rpm} RPM; redline ${flywheel.redline} RPM`);
      flywheel.bar.style.width = `${Math.min(100, rpm / flywheel.redline * 100)}%`;
      flywheel.rotor.style.transform = `rotate(${flywheel.phase}deg)`;
      flywheel.meter.classList.toggle("is-warning", rpm < flywheel.safeMinRpm || rpm > flywheel.safeMaxRpm);
      flywheel.meter.classList.toggle("is-redline", rpm > flywheel.redline);
    }
    return {
      overspeedFlywheel: flywheels.find(flywheel => flywheel.rpm > flywheel.redline) || null,
      alignmentError
    };
  }

  function renderFlywheelSafety(overspeedFlywheel, alignmentError = 0, tachometerAligned = false) {
    const warningFlywheel = overspeedFlywheel || flywheels.find(flywheel =>
      flywheel.rpm < flywheel.safeMinRpm || flywheel.rpm > flywheel.safeMaxRpm
    );

    flywheelPanel.classList.toggle("is-redline", Boolean(overspeedFlywheel));
    flywheelPanel.classList.toggle("is-warning", Boolean(warningFlywheel) && !overspeedFlywheel);
    flywheelPanel.classList.toggle("is-aligning", !warningFlywheel && alignmentError > 0.12);
    flywheelPanel.classList.toggle("is-aligned", !warningFlywheel && tachometerAligned);
    flywheelPanel.classList.toggle("has-alert", Boolean(warningFlywheel));
    flywheelAlert.hidden = !warningFlywheel;

    if (!warningFlywheel) {
      flywheelState.textContent = alignmentError > 0.12 ? "ALIGNING" : tachometerAligned ? "ALIGNED" : "IN SYNC";
      return;
    }

    if (overspeedFlywheel) {
      const secondsUntilTrip = Math.max(0, redlineGracePeriod - redlineDuration).toFixed(1);
      flywheelState.textContent = "REDLINE";
      flywheelAlertText.textContent = `${overspeedFlywheel.name} OVER REDLINE · TRIP IN ${secondsUntilTrip}s`;
      return;
    }

    flywheelState.textContent = "CAUTION";
    flywheelAlertText.textContent = warningFlywheel.rpm < warningFlywheel.safeMinRpm
      ? `${warningFlywheel.name} BELOW SAFE RANGE`
      : `${warningFlywheel.name} ABOVE SAFE RANGE`;
  }

  function setShaftSpeedFromPointer(event) {
    const bounds = rigMeter.getBoundingClientRect();
    if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY) || bounds.width <= 0 || bounds.height <= 0) return;
    const centerX = bounds.left + bounds.width / 2;
    const pivotY = bounds.bottom - bounds.height * 0.15;
    const angle = Math.atan2(event.clientY - pivotY, event.clientX - centerX) * 180 / Math.PI;
    const fraction = (Math.max(-180, Math.min(0, angle)) + 180) / 180;
    setTargetShaftRpm(fraction * maxShaftRpm);
  }

  function drawRig() {
    context.save();
    context.translate(rig.x, rig.y);
    context.fillStyle = "rgba(5, 14, 24, .38)";
    context.beginPath();
    context.ellipse(0, 19, 31, 10, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#263c4b";
    context.beginPath();
    context.moveTo(-26, -13);
    context.lineTo(-21, -19);
    context.lineTo(-17, 15);
    context.lineTo(-23, 19);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(26, -13);
    context.lineTo(21, -19);
    context.lineTo(17, 15);
    context.lineTo(23, 19);
    context.closePath();
    context.fill();

    context.strokeStyle = "#8ba6b3";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-29, 17);
    context.quadraticCurveTo(0, 24, 29, 17);
    context.stroke();

    const chassis = context.createLinearGradient(-18, -22, 18, 19);
    chassis.addColorStop(0, "#b8d2dc");
    chassis.addColorStop(0.38, "#68889b");
    chassis.addColorStop(1, "#30495a");
    context.fillStyle = chassis;
    context.strokeStyle = "rgba(219, 241, 248, .75)";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(0, -29);
    context.lineTo(16, -12);
    context.lineTo(20, 8);
    context.lineTo(13, 17);
    context.lineTo(-13, 17);
    context.lineTo(-20, 8);
    context.lineTo(-16, -12);
    context.closePath();
    context.fill();
    context.stroke();

    context.fillStyle = "#142a39";
    context.beginPath();
    context.ellipse(0, -8, 9, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "rgba(133, 210, 230, .63)";
    context.beginPath();
    context.ellipse(0, -9, 6, 8, 0, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "#314b5d";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-18, -1);
    context.lineTo(-9, 4);
    context.moveTo(18, -1);
    context.lineTo(9, 4);
    context.stroke();

    context.shadowColor = "#c9f36a";
    context.shadowBlur = 8;
    context.fillStyle = "#c9f36a";
    context.beginPath();
    context.arc(-11, 12, 2, 0, Math.PI * 2);
    context.arc(11, 12, 2, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;

    context.fillStyle = "#d9e8ec";
    for (const x of [-15, 15]) {
      context.beginPath();
      context.arc(x, -10, 1.4, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawAsteroid(asteroid) {
    context.save();
    context.translate(asteroid.x, asteroid.y);
    context.rotate(asteroid.rotation);
    context.fillStyle = asteroid.color;
    context.strokeStyle = "rgba(255, 255, 255, .16)";
    context.lineWidth = 1.5;
    context.beginPath();
    asteroid.points.forEach((point, index) => {
      const x = Math.cos(index / asteroid.points.length * Math.PI * 2) * asteroid.radius * point;
      const y = Math.sin(index / asteroid.points.length * Math.PI * 2) * asteroid.radius * point;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }

  function createAsteroid() {
    const radius = 13 + Math.random() * 17;
    const pointCount = 8;
    asteroids.push({
      x: channelInset + radius + Math.random() * (width - channelInset * 2 - radius * 2),
      y: -radius,
      radius,
      speed: 145 + Math.random() * 90 + elapsed * 2.3,
      drift: (Math.random() - 0.5) * 55,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.5,
      color: Math.random() > 0.5 ? "#78849c" : "#59677f",
      points: Array.from({ length: pointCount }, () => 0.76 + Math.random() * 0.34),
      passed: false
    });
  }

  function addExplosion(x, y) {
    for (let i = 0; i < 22; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 155;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.55,
        maxLife: 0.9,
        size: 2 + Math.random() * 3
      });
    }
  }

  function awardCleanPass() {
    comboCount++;
    const multiplier = Math.min(comboCount, maxComboMultiplier);
    const points = cleanPassBonus * multiplier;
    const timeBonus = cleanPassTimeExtension * multiplier;
    cleanPassPoints += points;
    score = Math.floor(elapsed * 10) + cleanPassPoints;
    scoreElement.textContent = String(score).padStart(4, "0");
    comboCounter.textContent = `COMBO ×${multiplier}`;
    scoreHud.classList.add("has-combo");
    cleanPassToast.textContent = `CLEAN PASS +${points} · COMBO ×${multiplier} · +${timeBonus}s`;
    cleanPassToast.hidden = false;
    cleanPassToast.classList.remove("is-visible");
    void cleanPassToast.offsetWidth;
    cleanPassToast.classList.add("is-visible");
    cleanPassToastRemaining = 1.2;
    showTimeExtension(timeBonus);
  }

  function update(delta) {
    if (!active || !Number.isFinite(delta) || delta < 0) return;
    if (cleanPassToastRemaining > 0) {
      cleanPassToastRemaining = Math.max(0, cleanPassToastRemaining - delta);
      if (cleanPassToastRemaining === 0) cleanPassToast.hidden = true;
    }
    if (timeExtensionRemaining > 0) {
      timeExtensionRemaining = Math.max(0, timeExtensionRemaining - delta);
      if (timeExtensionRemaining === 0) {
        timerExtension.hidden = true;
        timerExtension.classList.remove("is-visible");
        timerCard.classList.remove("is-extended");
      }
    }

    elapsed += delta;
    timeRemaining = Math.max(0, timeRemaining - delta);
    score = Math.floor(elapsed * 10) + cleanPassPoints;
    scoreElement.textContent = String(score).padStart(4, "0");
    renderCountdown();
    levelElement.textContent = String(Math.min(3, Math.floor(elapsed / 20) + 1)).padStart(2, "0");

    if (timeRemaining <= 0) {
      completeGame();
      return;
    }

    const movingLeft = keys.has("arrowleft") || keys.has("a");
    const movingRight = keys.has("arrowright") || keys.has("d");
    const direction = Number(movingRight) - Number(movingLeft);
    const rpmDirection = Number(keys.has("arrowup") || keys.has("w")) - Number(keys.has("arrowdown") || keys.has("s"));
    if (rpmDirection !== 0) {
      setTargetShaftRpm(rig.targetShaftRpm + rpmDirection * 4200 * delta);
    }
    rig.shaftRpm = clamp(rig.shaftRpm + (rig.targetShaftRpm - rig.shaftRpm) * Math.min(1, delta * 7), 0, maxShaftRpm);
    renderTachometer();
    const flywheelStatus = updateFlywheels(delta);
    const overspeedFlywheel = flywheelStatus.overspeedFlywheel;
    redlineDuration = overspeedFlywheel ? redlineDuration + delta : 0;
    const tachometerAligned = rig.shaftRpm >= alignmentMinRpm
      && rig.shaftRpm <= alignmentMaxRpm
      && flywheelStatus.alignmentError <= 0.12
      && flywheels.every(flywheel => flywheel.rpm >= flywheel.safeMinRpm && flywheel.rpm <= flywheel.safeMaxRpm);
    renderFlywheelSafety(overspeedFlywheel, flywheelStatus.alignmentError, tachometerAligned);
    if (!tachometerAligned && comboCount > 0) {
      comboCount = 0;
      comboCounter.textContent = "COMBO ×0";
      scoreHud.classList.remove("has-combo");
    }
    if (overspeedFlywheel && redlineDuration >= redlineGracePeriod) {
      addExplosion(rig.x, rig.y);
      endGame(overspeedFlywheel);
      return;
    }

    const steeringSpeed = rig.maxSpeed * (0.25 + 0.75 * rig.shaftRpm / maxShaftRpm);
    const minX = channelInset + rig.radius + 4;
    const maxX = width - channelInset - rig.radius - 4;
    if (pointerTargetX !== null) {
      const targetDistance = pointerTargetX - rig.x;
      rig.velocityX = Math.abs(targetDistance) < 2 ? 0 : Math.max(-steeringSpeed, Math.min(steeringSpeed, targetDistance * 6));
    } else if (direction !== 0) {
      rig.velocityX = Math.max(-steeringSpeed, Math.min(steeringSpeed, rig.velocityX + direction * rig.acceleration * delta));
    } else {
      rig.velocityX *= Math.exp(-rig.friction * delta);
    }
    rig.x = Math.max(minX, Math.min(maxX, rig.x + rig.velocityX * delta));

    spawnTimer += delta;
    const spawnEvery = Math.max(0.28, 0.8 - elapsed * 0.006);
    if (spawnTimer >= spawnEvery) {
      spawnTimer = 0;
      createAsteroid();
    }

    for (const asteroid of asteroids) {
      const previousY = asteroid.y;
      asteroid.x += asteroid.drift * delta;
      asteroid.y += asteroid.speed * delta;
      asteroid.rotation += asteroid.spin * delta;
      const dx = asteroid.x - rig.x;
      const dy = asteroid.y - rig.y;
      if (Math.hypot(dx, dy) < asteroid.radius + rig.radius * 0.78) {
        addExplosion(rig.x, rig.y);
        endGame();
        break;
      }
      if (!asteroid.passed && previousY < rig.y && asteroid.y >= rig.y) {
        asteroid.passed = true;
        const clearance = Math.abs(dx);
        const collisionRadius = asteroid.radius + rig.radius * 0.78;
        if (tachometerAligned && clearance > collisionRadius && clearance <= collisionRadius + cleanPassDistance) {
          awardCleanPass();
        }
      }
    }
    asteroids = asteroids.filter(asteroid => asteroid.y < height + asteroid.radius);

    for (const particle of particles) {
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.life -= delta;
    }
    particles = particles.filter(particle => particle.life > 0);
  }

  function draw() {
    drawBackground();
    for (const asteroid of asteroids) drawAsteroid(asteroid);

    if (active) drawRig();

    for (const particle of particles) {
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = "#c9f36a";
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function frame(time) {
    const frameTime = Number.isFinite(time) ? time : (lastTime === null ? 0 : lastTime);
    const delta = lastTime === null ? 0 : clamp((frameTime - lastTime) / 1000, 0, 0.04);
    lastTime = frameTime;
    updateEnvironment(delta);
    update(delta);
    draw();
    requestAnimationFrame(frame);
  }

  function startGame() {
    keys.clear();
    score = 0;
    elapsed = 0;
    timeRemaining = roundDuration;
    displayedTime = null;
    cleanPassPoints = 0;
    comboCount = 0;
    cleanPassToastRemaining = 0;
    timeExtensionRemaining = 0;
    spawnTimer = 0;
    asteroids = [];
    particles = [];
    rig.x = width / 2;
    rig.velocityX = 0;
    rig.shaftRpm = 850;
    rig.targetShaftRpm = 850;
    redlineDuration = 0;
    for (const flywheel of flywheels) {
      flywheel.rpm = rig.shaftRpm * flywheel.ratio;
      flywheel.phase = 0;
      flywheel.rotor.style.transform = "rotate(0deg)";
    }
    const flywheelStatus = updateFlywheels(0);
    renderFlywheelSafety(flywheelStatus.overspeedFlywheel, flywheelStatus.alignmentError, false);
    pointerTargetX = null;
    scoreElement.textContent = "0000";
    comboCounter.textContent = "COMBO ×0";
    scoreHud.classList.remove("has-combo");
    cleanPassToast.hidden = true;
    cleanPassToast.classList.remove("is-visible");
    timerExtension.hidden = true;
    timerExtension.classList.remove("is-visible");
    timerCard.classList.remove("is-extended");
    renderTachometer();
    renderCountdown();
    levelElement.textContent = "01";
    active = true;
    overlay.classList.add("is-hidden");
  }

  function endGame(overspeedFlywheel = null) {
    active = false;
    if (overspeedFlywheel) {
      overlayEyebrow.textContent = "FLYWHEEL SAFETY TRIP";
      overlayTitle.innerHTML = 'Redline <span>breach.</span>';
      overlayCopy.textContent = `${overspeedFlywheel.name} reached ${Math.round(overspeedFlywheel.rpm)} RPM past its ${overspeedFlywheel.redline} RPM redline.`;
    } else {
      overlayEyebrow.textContent = "ICEFALL IMPACT";
      overlayTitle.innerHTML = 'Run <span>over.</span>';
      overlayCopy.textContent = `You scored ${score}. Ready to take on the fjord again?`;
    }
    startButton.innerHTML = 'Play again <span aria-hidden="true">↗</span>';
    overlay.classList.remove("is-hidden");
  }

  function completeGame() {
    active = false;
    overlayEyebrow.textContent = "FJORD CROSSED";
    overlayTitle.innerHTML = 'Ice <span>cold.</span>';
    overlayCopy.textContent = `All three levels cleared. Final score: ${score}.`;
    startButton.innerHTML = 'Play again <span aria-hidden="true">↗</span>';
    overlay.classList.remove("is-hidden");
  }

  startButton.addEventListener("click", startGame);
  window.addEventListener("keydown", event => {
    if (typeof event.key !== "string") return;
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) event.preventDefault();
    if (key === " " && !active) startGame();
    if (!active || !controlKeys.has(key)) return;
    if (["arrowleft", "arrowright", "a", "d"].includes(key)) pointerTargetX = null;
    keys.add(key);
  });
  window.addEventListener("keyup", event => {
    if (typeof event.key === "string") keys.delete(event.key.toLowerCase());
  });
  window.addEventListener("blur", () => keys.clear());

  rigMeter.addEventListener("pointerdown", event => {
    event.preventDefault();
    event.stopPropagation();
    dialDragging = true;
    rigMeter.setPointerCapture(event.pointerId);
    setShaftSpeedFromPointer(event);
  });
  rigMeter.addEventListener("pointermove", event => {
    event.stopPropagation();
    if (dialDragging) setShaftSpeedFromPointer(event);
  });
  rigMeter.addEventListener("pointerup", event => {
    event.stopPropagation();
    dialDragging = false;
  });
  rigMeter.addEventListener("pointercancel", () => {
    dialDragging = false;
  });
  rigMeter.addEventListener("wheel", event => {
    event.preventDefault();
    event.stopPropagation();
    if (!active || !Number.isFinite(event.deltaY)) return;
    setTargetShaftRpm(rig.targetShaftRpm + (event.deltaY < 0 ? 250 : -250));
  }, { passive: false });
  rigReadout.addEventListener("keydown", event => {
    if (typeof event.key !== "string") return;
    const key = event.key.toLowerCase();
    const step = key === "arrowright" ? 250 : key === "arrowleft" ? -250 : 0;
    if (step === 0) return;
    event.preventDefault();
    event.stopPropagation();
    setTargetShaftRpm(rig.targetShaftRpm + step);
  });

  canvas.addEventListener("pointermove", event => {
    if (!active || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return;
    const readoutBounds = rigReadout.getBoundingClientRect();
    const flywheelBounds = flywheelPanel.getBoundingClientRect();
    const overReadout = event.clientX >= readoutBounds.left && event.clientX <= readoutBounds.right
      && event.clientY >= readoutBounds.top && event.clientY <= readoutBounds.bottom;
    const overFlywheels = event.clientX >= flywheelBounds.left && event.clientX <= flywheelBounds.right
      && event.clientY >= flywheelBounds.top && event.clientY <= flywheelBounds.bottom;
    if (overReadout || overFlywheels) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const minX = channelInset + rig.radius + 4;
    const maxX = width - channelInset - rig.radius - 4;
    pointerTargetX = clamp((event.clientX - rect.left) * width / rect.width, minX, maxX);
  });
  canvas.addEventListener("pointerleave", () => {
    pointerTargetX = null;
  });

  draw();
  renderTachometer();
  const initialFlywheelStatus = updateFlywheels(0);
  renderFlywheelSafety(initialFlywheelStatus.overspeedFlywheel, initialFlywheelStatus.alignmentError, false);
  requestAnimationFrame(frame);
})();
