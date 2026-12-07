(() => {
  "use strict";

  const WIDTH = 800;
  const HEIGHT = 500;
  const GROUND_HEIGHT = 58;
  const BIRD_X = 190;
  const BIRD_RADIUS = 16;
  const PIPE_WIDTH = 76;
  const PIPE_GAP_MIN = 142;
  const PIPE_GAP_MAX = 178;
  const PIPE_SPACING = 285;
  const PIPE_SPEED = 205;
  const GRAVITY = 1050;
  const FLAP_IMPULSE = -385;
  const BEST_KEY = "tg_flappy_best";
  const canvas = document.getElementById("flappy-canvas");
  const context = canvas.getContext("2d");
  const game = {
    birdY: HEIGHT * 0.43,
    birdVelocity: 0,
    pipes: [],
    score: 0,
    best: TGCommon.readBest(BEST_KEY),
    status: "ready"
  };

  function makePipe(x) {
    const gap = PIPE_GAP_MIN + Math.random() * (PIPE_GAP_MAX - PIPE_GAP_MIN);
    const margin = 46;
    const centerMin = margin + gap / 2;
    const centerMax = HEIGHT - GROUND_HEIGHT - margin - gap / 2;
    return {
      x,
      gap,
      center: centerMin + Math.random() * Math.max(0, centerMax - centerMin),
      scored: false
    };
  }

  function reset() {
    game.birdY = HEIGHT * 0.43;
    game.birdVelocity = 0;
    game.pipes = [makePipe(WIDTH + 100), makePipe(WIDTH + 100 + PIPE_SPACING)];
    game.score = 0;
    game.status = "ready";
  }

  function start() {
    game.status = "playing";
    flap();
  }

  function flap() {
    if (game.status === "ready") {
      start();
      return;
    }
    if (game.status === "playing") game.birdVelocity = FLAP_IMPULSE;
  }

  function saveScore() {
    if (game.score > game.best) {
      game.best = game.score;
      TGCommon.saveBest(BEST_KEY, game.best);
    }
  }

  function intersectsPipe(pipe) {
    const birdTop = game.birdY - BIRD_RADIUS;
    const birdBottom = game.birdY + BIRD_RADIUS;
    const birdLeft = BIRD_X - BIRD_RADIUS;
    const birdRight = BIRD_X + BIRD_RADIUS;
    if (birdRight < pipe.x || birdLeft > pipe.x + PIPE_WIDTH) return false;
    const gapTop = pipe.center - pipe.gap / 2;
    const gapBottom = pipe.center + pipe.gap / 2;
    return birdTop < gapTop || birdBottom > gapBottom;
  }

  function endGame() {
    game.status = "over";
    saveScore();
  }

  function update(deltaTime) {
    if (game.status !== "playing") return;
    game.birdVelocity += GRAVITY * deltaTime;
    game.birdY += game.birdVelocity * deltaTime;

    for (const pipe of game.pipes) {
      pipe.x -= PIPE_SPEED * deltaTime;
      if (!pipe.scored && pipe.x + PIPE_WIDTH < BIRD_X) {
        pipe.scored = true;
        game.score += 1;
        saveScore();
      }
      if (intersectsPipe(pipe)) {
        endGame();
        return;
      }
    }

    if (game.pipes[0].x + PIPE_WIDTH < 0) game.pipes.shift();
    const lastPipe = game.pipes[game.pipes.length - 1];
    if (lastPipe.x < WIDTH - PIPE_SPACING) {
      game.pipes.push(makePipe(lastPipe.x + PIPE_SPACING));
    }

    if (
      game.birdY - BIRD_RADIUS <= 0 ||
      game.birdY + BIRD_RADIUS >= HEIGHT - GROUND_HEIGHT
    ) {
      endGame();
    }
  }

  function drawBackground() {
    const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#222947");
    sky.addColorStop(1, "#394766");
    context.fillStyle = sky;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    context.fillStyle = "rgba(196, 181, 253, 0.14)";
    context.beginPath();
    context.arc(670, 90, 43, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "rgba(196, 181, 253, 0.12)";
    context.beginPath();
    context.ellipse(150, 360, 100, 26, 0, 0, Math.PI * 2);
    context.ellipse(385, 325, 142, 35, 0, 0, Math.PI * 2);
    context.ellipse(685, 370, 135, 32, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawPipes() {
    for (const pipe of game.pipes) {
      const gapTop = pipe.center - pipe.gap / 2;
      const gapBottom = pipe.center + pipe.gap / 2;
      context.fillStyle = "#59bd85";
      context.fillRect(pipe.x, 0, PIPE_WIDTH, gapTop);
      context.fillRect(pipe.x, gapBottom, PIPE_WIDTH, HEIGHT - GROUND_HEIGHT - gapBottom);
      context.fillStyle = "#7de2a5";
      context.fillRect(pipe.x - 5, gapTop - 15, PIPE_WIDTH + 10, 15);
      context.fillRect(pipe.x - 5, gapBottom, PIPE_WIDTH + 10, 15);
      context.fillStyle = "rgba(17, 72, 53, 0.28)";
      context.fillRect(pipe.x + PIPE_WIDTH - 10, 0, 10, gapTop);
      context.fillRect(pipe.x + PIPE_WIDTH - 10, gapBottom, 10, HEIGHT - GROUND_HEIGHT - gapBottom);
    }
  }

  function drawGround() {
    const groundY = HEIGHT - GROUND_HEIGHT;
    context.fillStyle = "#96734d";
    context.fillRect(0, groundY, WIDTH, GROUND_HEIGHT);
    context.fillStyle = "#b4dd76";
    context.fillRect(0, groundY, WIDTH, 10);
    context.fillStyle = "rgba(44, 49, 39, 0.2)";
    for (let x = 0; x < WIDTH; x += 38) {
      context.fillRect(x, groundY + 22, 18, 5);
      context.fillRect(x + 13, groundY + 40, 20, 5);
    }
  }

  function drawBird() {
    context.save();
    context.translate(BIRD_X, game.birdY);
    context.rotate(Math.max(-0.45, Math.min(0.7, game.birdVelocity / 600)));
    context.fillStyle = "#ffd166";
    context.beginPath();
    context.ellipse(0, 0, 19, 15, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#f4a261";
    context.beginPath();
    context.ellipse(-4, 6, 9, 6, -0.3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#ff8c42";
    context.beginPath();
    context.moveTo(15, -1);
    context.lineTo(29, 3);
    context.lineTo(15, 7);
    context.closePath();
    context.fill();
    context.fillStyle = "#fff";
    context.beginPath();
    context.arc(8, -7, 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#24222d";
    context.beginPath();
    context.arc(10, -7, 2.2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawScore() {
    context.textAlign = "center";
    context.font = "800 42px system-ui, sans-serif";
    context.lineWidth = 4;
    context.strokeStyle = "rgba(20, 21, 28, 0.55)";
    context.strokeText(String(game.score), WIDTH / 2, 64);
    context.fillStyle = "#fff";
    context.fillText(String(game.score), WIDTH / 2, 64);
    context.textAlign = "right";
    context.font = "700 16px system-ui, sans-serif";
    context.fillStyle = "#f5f4fb";
    context.fillText(`Recorde: ${game.best}`, WIDTH - 20, 30);
  }

  function drawOverlay(title, subtitle) {
    context.fillStyle = "rgba(8, 9, 14, 0.72)";
    context.fillRect(0, 0, WIDTH, HEIGHT - GROUND_HEIGHT);
    context.textAlign = "center";
    context.fillStyle = "#f5f4fb";
    context.font = "700 34px system-ui, sans-serif";
    context.fillText(title, WIDTH / 2, HEIGHT / 2 - 12);
    context.fillStyle = "#e0ddea";
    context.font = "18px system-ui, sans-serif";
    context.fillText(subtitle, WIDTH / 2, HEIGHT / 2 + 25);
  }

  function draw() {
    drawBackground();
    drawPipes();
    drawGround();
    drawBird();
    drawScore();
    if (game.status === "ready") {
      drawOverlay("Flappy Bird", "Toque ou aperte Espaço para começar");
    } else if (game.status === "paused") {
      drawOverlay("Pausado", "P para continuar · Espaço para voar");
    } else if (game.status === "over") {
      drawOverlay("Fim de jogo", "Enter ou toque para tentar de novo");
    }
  }

  function handleAction() {
    if (game.status === "over") {
      reset();
      start();
    } else if (game.status === "paused") {
      game.status = "playing";
      flap();
    } else {
      flap();
    }
  }

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if ([" ", "arrowup"].includes(key)) event.preventDefault();
    if ((key === " " || key === "arrowup" || key === "w") && !event.repeat) {
      handleAction();
    } else if (key === "p" && !event.repeat) {
      if (game.status === "playing") game.status = "paused";
      else if (game.status === "paused") game.status = "playing";
    } else if (key === "enter" && game.status === "over") {
      reset();
      start();
    }
  });

  canvas.addEventListener("pointerdown", handleAction);

  function resize() {
    TGCommon.scaleCanvas(canvas, context, WIDTH, HEIGHT);
    draw();
  }

  window.addEventListener("resize", resize);
  reset();
  resize();
  TGCommon.startLoop(update, draw);
})();
