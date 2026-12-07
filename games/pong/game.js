(() => {
  "use strict";

  const WIDTH = 800;
  const HEIGHT = 500;
  const PADDLE_WIDTH = 12;
  const PADDLE_HEIGHT = 92;
  const PADDLE_INSET = 34;
  const BALL_RADIUS = 9;
  const WINNING_SCORE = 11;
  const MAX_BALL_SPEED = 900;
  const MAX_BOUNCE_ANGLE = Math.PI / 3;
  const canvas = document.getElementById("pong-canvas");
  const context = canvas.getContext("2d");
  const keys = new Set();
  const pointers = new Map();
  const game = {
    leftY: HEIGHT / 2,
    rightY: HEIGHT / 2,
    leftScore: 0,
    rightScore: 0,
    ballX: WIDTH / 2,
    ballY: HEIGHT / 2,
    ballVX: 370,
    ballVY: 0,
    paused: false,
    winner: "",
    lastTime: 0
  };

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * pixelRatio);
    canvas.height = Math.round(rect.height * pixelRatio);
    context.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    draw();
  }

  function resetBall(direction) {
    game.ballX = WIDTH / 2;
    game.ballY = HEIGHT / 2;
    game.ballVX = 370 * direction;
    game.ballVY = 0;
  }

  function resetGame() {
    game.leftScore = 0;
    game.rightScore = 0;
    game.leftY = HEIGHT / 2;
    game.rightY = HEIGHT / 2;
    game.paused = false;
    game.winner = "";
    resetBall(Math.random() < 0.5 ? -1 : 1);
    draw();
  }

  function movePaddles(deltaTime) {
    const speed = 440 * deltaTime;
    if (keys.has("w")) game.leftY -= speed;
    if (keys.has("s")) game.leftY += speed;
    if (keys.has("arrowup")) game.rightY -= speed;
    if (keys.has("arrowdown")) game.rightY += speed;

    game.leftY = Math.max(PADDLE_HEIGHT / 2, Math.min(HEIGHT - PADDLE_HEIGHT / 2, game.leftY));
    game.rightY = Math.max(PADDLE_HEIGHT / 2, Math.min(HEIGHT - PADDLE_HEIGHT / 2, game.rightY));
  }

  function bounceFromPaddle(paddleY, direction) {
    const impact = (game.ballY - paddleY) / (PADDLE_HEIGHT / 2);
    const angle = impact * MAX_BOUNCE_ANGLE;
    const speed = Math.min(MAX_BALL_SPEED, Math.hypot(game.ballVX, game.ballVY) * 1.06);
    game.ballVX = Math.cos(angle) * speed * direction;
    game.ballVY = Math.sin(angle) * speed;
  }

  function scorePoint(side) {
    if (side === "left") {
      game.leftScore += 1;
      if (game.leftScore === WINNING_SCORE) game.winner = "Jogador 1 venceu!";
    } else {
      game.rightScore += 1;
      if (game.rightScore === WINNING_SCORE) game.winner = "Jogador 2 venceu!";
    }

    if (!game.winner) resetBall(side === "left" ? 1 : -1);
  }

  function update(deltaTime) {
    if (game.paused || game.winner) return;

    movePaddles(deltaTime);
    game.ballX += game.ballVX * deltaTime;
    game.ballY += game.ballVY * deltaTime;

    if (game.ballY - BALL_RADIUS < 0) {
      game.ballY = BALL_RADIUS;
      game.ballVY = Math.abs(game.ballVY);
    } else if (game.ballY + BALL_RADIUS > HEIGHT) {
      game.ballY = HEIGHT - BALL_RADIUS;
      game.ballVY = -Math.abs(game.ballVY);
    }

    const leftPaddleX = PADDLE_INSET;
    const rightPaddleX = WIDTH - PADDLE_INSET - PADDLE_WIDTH;
    if (
      game.ballVX < 0 &&
      game.ballX - BALL_RADIUS <= leftPaddleX + PADDLE_WIDTH &&
      game.ballX + BALL_RADIUS >= leftPaddleX &&
      Math.abs(game.ballY - game.leftY) <= PADDLE_HEIGHT / 2 + BALL_RADIUS
    ) {
      game.ballX = leftPaddleX + PADDLE_WIDTH + BALL_RADIUS;
      bounceFromPaddle(game.leftY, 1);
    } else if (
      game.ballVX > 0 &&
      game.ballX + BALL_RADIUS >= rightPaddleX &&
      game.ballX - BALL_RADIUS <= rightPaddleX + PADDLE_WIDTH &&
      Math.abs(game.ballY - game.rightY) <= PADDLE_HEIGHT / 2 + BALL_RADIUS
    ) {
      game.ballX = rightPaddleX - BALL_RADIUS;
      bounceFromPaddle(game.rightY, -1);
    }

    if (game.ballX + BALL_RADIUS < 0) scorePoint("right");
    if (game.ballX - BALL_RADIUS > WIDTH) scorePoint("left");
  }

  function drawBackground() {
    context.fillStyle = "#090a0f";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.setLineDash([10, 12]);
    context.strokeStyle = "rgba(255, 255, 255, 0.18)";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(WIDTH / 2, 0);
    context.lineTo(WIDTH / 2, HEIGHT);
    context.stroke();
    context.setLineDash([]);
  }

  function drawPaddle(x, y, color) {
    context.fillStyle = color;
    context.shadowColor = color;
    context.shadowBlur = 17;
    context.fillRect(x, y - PADDLE_HEIGHT / 2, PADDLE_WIDTH, PADDLE_HEIGHT);
    context.shadowBlur = 0;
  }

  function drawOverlay(title, subtitle) {
    context.fillStyle = "rgba(8, 9, 14, 0.77)";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.textAlign = "center";
    context.fillStyle = "#f5f4fb";
    context.font = "700 36px system-ui, sans-serif";
    context.fillText(title, WIDTH / 2, HEIGHT / 2 - 12);
    context.fillStyle = "#b9b6c8";
    context.font = "18px system-ui, sans-serif";
    context.fillText(subtitle, WIDTH / 2, HEIGHT / 2 + 28);
  }

  function draw() {
    drawBackground();
    drawPaddle(PADDLE_INSET, game.leftY, "#c4b5fd");
    drawPaddle(WIDTH - PADDLE_INSET - PADDLE_WIDTH, game.rightY, "#6ee7b7");

    context.textAlign = "center";
    context.fillStyle = "#f5f4fb";
    context.font = "700 42px system-ui, sans-serif";
    context.fillText(String(game.leftScore), WIDTH / 2 - 54, 68);
    context.fillText(String(game.rightScore), WIDTH / 2 + 54, 68);

    context.beginPath();
    context.arc(game.ballX, game.ballY, BALL_RADIUS, 0, Math.PI * 2);
    context.fillStyle = "#ffffff";
    context.shadowColor = "#ffffff";
    context.shadowBlur = 15;
    context.fill();
    context.shadowBlur = 0;

    if (game.winner) drawOverlay(game.winner, "Enter ou toque para jogar novamente");
    else if (game.paused) drawOverlay("Pausado", "P ou Espaço para continuar");
  }

  function frame(timestamp) {
    const deltaTime = game.lastTime ? Math.min((timestamp - game.lastTime) / 1000, 0.05) : 0;
    game.lastTime = timestamp;
    update(deltaTime);
    draw();
    window.requestAnimationFrame(frame);
  }

  function setPaddleFromPointer(event) {
    const rect = canvas.getBoundingClientRect();
    const y = ((event.clientY - rect.top) / rect.height) * HEIGHT;
    if (event.clientX - rect.left < rect.width / 2) {
      game.leftY = Math.max(PADDLE_HEIGHT / 2, Math.min(HEIGHT - PADDLE_HEIGHT / 2, y));
    } else {
      game.rightY = Math.max(PADDLE_HEIGHT / 2, Math.min(HEIGHT - PADDLE_HEIGHT / 2, y));
    }
    draw();
  }

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", " "].includes(key)) event.preventDefault();

    if ((key === "p" || key === " ") && !event.repeat && !game.winner) {
      game.paused = !game.paused;
    } else if (key === "enter" && game.winner) {
      resetGame();
    } else if (["w", "s", "arrowup", "arrowdown"].includes(key)) {
      keys.add(key);
    }
  });

  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointerdown", (event) => {
    if (game.winner) {
      resetGame();
      return;
    }
    if (event.pointerType === "touch") {
      pointers.set(event.pointerId, true);
      canvas.setPointerCapture(event.pointerId);
    }
    setPaddleFromPointer(event);
  });

  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" && pointers.has(event.pointerId)) setPaddleFromPointer(event);
  });

  canvas.addEventListener("pointerup", (event) => pointers.delete(event.pointerId));
  canvas.addEventListener("pointercancel", (event) => pointers.delete(event.pointerId));

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  window.requestAnimationFrame(frame);
})();
