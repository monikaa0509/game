(() => {
  const canvas = document.getElementById("game");
  const context = canvas.getContext("2d");
  const scoreElement = document.getElementById("score");
  const timerElement = document.getElementById("timer");
  const levelElement = document.getElementById("level");
  const overlay = document.getElementById("overlay");
  const overlayEyebrow = document.getElementById("overlay-eyebrow");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayCopy = document.getElementById("overlay-copy");
  const startButton = document.getElementById("start-button");

  if (!context) {
    throw new Error("This browser does not support the canvas game.");
  }

  const width = canvas.width;
  const height = canvas.height;
  const roundDuration = 60;
  const keys = new Set();
  const snowflakes = Array.from({ length: 115 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    size: Math.random() * 2 + 0.6,
    alpha: Math.random() * 0.55 + 0.2,
    drift: Math.random() * 18 + 7,
    sway: Math.random() * 16 + 5,
    phase: Math.random() * Math.PI * 2
  }));
  const ship = { x: width / 2, y: height - 67, radius: 16, speed: 390 };
  let asteroids = [];
  let particles = [];
  let active = false;
  let score = 0;
  let elapsed = 0;
  let spawnTimer = 0;
  let lastTime = 0;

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

  function drawBackground(delta) {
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
      if (active) {
        flake.y += flake.drift * delta;
        flake.x += Math.sin(flake.phase + flake.y * 0.018) * flake.sway * delta;
      }
      if (flake.y > height) {
        flake.y = -flake.size;
        flake.x = Math.random() * width;
      }
      if (flake.x < 0) flake.x = width;
      if (flake.x > width) flake.x = 0;
      context.globalAlpha = flake.alpha;
      context.fillStyle = "#dff4ff";
      context.beginPath();
      context.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawShip() {
    context.save();
    context.translate(ship.x, ship.y);

    context.fillStyle = "rgba(201, 243, 106, .17)";
    context.beginPath();
    context.ellipse(0, 18, 8, 14 + Math.random() * 5, 0, 0, Math.PI * 2);
    context.fill();

    context.shadowColor = "#c9f36a";
    context.shadowBlur = 17;
    context.fillStyle = "#d9ff8a";
    context.beginPath();
    context.moveTo(0, -19);
    context.lineTo(14, 14);
    context.lineTo(0, 9);
    context.lineTo(-14, 14);
    context.closePath();
    context.fill();

    context.shadowBlur = 0;
    context.fillStyle = "#182033";
    context.beginPath();
    context.ellipse(0, 1, 4, 7, 0, 0, Math.PI * 2);
    context.fill();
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
      x: radius + Math.random() * (width - radius * 2),
      y: -radius,
      radius,
      speed: 145 + Math.random() * 90 + elapsed * 2.3,
      drift: (Math.random() - 0.5) * 55,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.5,
      color: Math.random() > 0.5 ? "#78849c" : "#59677f",
      points: Array.from({ length: pointCount }, () => 0.76 + Math.random() * 0.34)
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

  function update(delta) {
    if (!active) return;

    elapsed = Math.min(roundDuration, elapsed + delta);
    score = Math.floor(elapsed * 10);
    scoreElement.textContent = String(score).padStart(4, "0");
    const timeLeft = Math.ceil(roundDuration - elapsed);
    timerElement.textContent = `${String(Math.floor(timeLeft / 60)).padStart(2, "0")}:${String(timeLeft % 60).padStart(2, "0")}`;
    levelElement.textContent = String(Math.min(3, Math.floor(elapsed / 20) + 1)).padStart(2, "0");

    if (elapsed >= roundDuration) {
      completeGame();
      return;
    }

    const movingLeft = keys.has("arrowleft") || keys.has("a");
    const movingRight = keys.has("arrowright") || keys.has("d");
    if (movingLeft) ship.x -= ship.speed * delta;
    if (movingRight) ship.x += ship.speed * delta;
    ship.x = Math.max(ship.radius + 3, Math.min(width - ship.radius - 3, ship.x));

    spawnTimer += delta;
    const spawnEvery = Math.max(0.28, 0.8 - elapsed * 0.006);
    if (spawnTimer >= spawnEvery) {
      spawnTimer = 0;
      createAsteroid();
    }

    for (const asteroid of asteroids) {
      asteroid.x += asteroid.drift * delta;
      asteroid.y += asteroid.speed * delta;
      asteroid.rotation += asteroid.spin * delta;
      const dx = asteroid.x - ship.x;
      const dy = asteroid.y - ship.y;
      if (Math.hypot(dx, dy) < asteroid.radius + ship.radius * 0.78) {
        addExplosion(ship.x, ship.y);
        endGame();
        break;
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

  function draw(delta) {
    drawBackground(active ? delta : 0);
    for (const asteroid of asteroids) drawAsteroid(asteroid);

    if (active) drawShip();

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
    const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.04) : 0;
    lastTime = time;
    update(delta);
    draw(delta);
    requestAnimationFrame(frame);
  }

  function startGame() {
    score = 0;
    elapsed = 0;
    spawnTimer = 0;
    asteroids = [];
    particles = [];
    ship.x = width / 2;
    scoreElement.textContent = "0000";
    timerElement.textContent = "01:00";
    levelElement.textContent = "01";
    active = true;
    overlay.classList.add("is-hidden");
  }

  function endGame() {
    active = false;
    overlayEyebrow.textContent = "ICEFALL IMPACT";
    overlayTitle.innerHTML = 'Run <span>over.</span>';
    overlayCopy.textContent = `You scored ${score}. Ready to take on the fjord again?`;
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
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (key === " " && !active) startGame();
    keys.add(key);
  });
  window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointermove", event => {
    if (!active) return;
    const rect = canvas.getBoundingClientRect();
    ship.x = (event.clientX - rect.left) * width / rect.width;
    ship.x = Math.max(ship.radius + 3, Math.min(width - ship.radius - 3, ship.x));
  });

  draw(0);
  requestAnimationFrame(frame);
})();
