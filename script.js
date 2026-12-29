(() => {
  const canvas = document.getElementById("game");
  const context = canvas.getContext("2d");
  const scoreElement = document.getElementById("score");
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
  const keys = new Set();
  const stars = Array.from({ length: 95 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    size: Math.random() * 1.5 + 0.4,
    alpha: Math.random() * 0.55 + 0.2,
    drift: Math.random() * 12 + 5
  }));
  const ship = { x: width / 2, y: height - 67, radius: 16, speed: 390 };
  let asteroids = [];
  let particles = [];
  let active = false;
  let score = 0;
  let elapsed = 0;
  let spawnTimer = 0;
  let lastTime = 0;

  function drawBackground(delta) {
    context.fillStyle = "#0c1222";
    context.fillRect(0, 0, width, height);

    const glow = context.createRadialGradient(width / 2, height * 0.55, 10, width / 2, height * 0.55, width * 0.72);
    glow.addColorStop(0, "rgba(35, 48, 79, .28)");
    glow.addColorStop(1, "rgba(12, 18, 34, 0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    for (const star of stars) {
      if (active) star.y += star.drift * delta;
      if (star.y > height) {
        star.y = 0;
        star.x = Math.random() * width;
      }
      context.globalAlpha = star.alpha;
      context.fillStyle = "#dce7ff";
      context.fillRect(star.x, star.y, star.size, star.size);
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

    elapsed += delta;
    score = Math.floor(elapsed * 10);
    scoreElement.textContent = String(score).padStart(4, "0");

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
    active = true;
    overlay.classList.add("is-hidden");
  }

  function endGame() {
    active = false;
    overlayEyebrow.textContent = "ORBIT INTERRUPTED";
    overlayTitle.innerHTML = 'You made it <span>' + score + ".</span>";
    overlayCopy.textContent = "The stars will still be there. Ready for another run?";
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
