(() => {
  "use strict";

  const WIDTH = 600;
  const HEIGHT = 600;
  const GRID_SIZE = 20;
  const CELL_SIZE = WIDTH / GRID_SIZE;
  const BEST_KEY = "tg_snake_best";
  const DIRECTIONS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };
  const canvas = document.getElementById("snake-canvas");
  const context = canvas.getContext("2d");
  const game = {
    snake: [],
    food: { x: 0, y: 0 },
    direction: "right",
    directionQueue: [],
    score: 0,
    best: TGCommon.readBest(BEST_KEY),
    stepInterval: 0.15,
    elapsed: 0,
    status: "playing"
  };

  function placeFood() {
    const emptyCells = [];
    for (let y = 0; y < GRID_SIZE; y += 1) {
      for (let x = 0; x < GRID_SIZE; x += 1) {
        if (!game.snake.some((segment) => segment.x === x && segment.y === y)) {
          emptyCells.push({ x, y });
        }
      }
    }

    if (emptyCells.length === 0) {
      game.status = "won";
      return;
    }
    game.food = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  }

  function reset() {
    game.snake = [
      { x: 8, y: 10 },
      { x: 7, y: 10 },
      { x: 6, y: 10 }
    ];
    game.direction = "right";
    game.directionQueue = [];
    game.score = 0;
    game.stepInterval = 0.15;
    game.elapsed = 0;
    game.status = "playing";
    placeFood();
  }

  function isOpposite(first, second) {
    return DIRECTIONS[first].x + DIRECTIONS[second].x === 0 &&
      DIRECTIONS[first].y + DIRECTIONS[second].y === 0;
  }

  function queueDirection(direction) {
    if (game.status !== "playing" || game.directionQueue.length >= 2) return;
    const lastDirection = game.directionQueue.length
      ? game.directionQueue[game.directionQueue.length - 1]
      : game.direction;
    if (direction === lastDirection || isOpposite(direction, lastDirection)) return;
    game.directionQueue.push(direction);
  }

  function updateScore() {
    if (game.score > game.best) {
      game.best = game.score;
      TGCommon.saveBest(BEST_KEY, game.best);
    }
  }

  function step() {
    if (game.directionQueue.length) game.direction = game.directionQueue.shift();
    const vector = DIRECTIONS[game.direction];
    const head = {
      x: game.snake[0].x + vector.x,
      y: game.snake[0].y + vector.y
    };
    const ateFood = head.x === game.food.x && head.y === game.food.y;
    const collisionBody = ateFood ? game.snake : game.snake.slice(0, -1);

    if (
      head.x < 0 || head.x >= GRID_SIZE ||
      head.y < 0 || head.y >= GRID_SIZE ||
      collisionBody.some((segment) => segment.x === head.x && segment.y === head.y)
    ) {
      game.status = "over";
      return;
    }

    game.snake.unshift(head);
    if (ateFood) {
      game.score += 1;
      game.stepInterval = Math.max(0.065, game.stepInterval * 0.97);
      updateScore();
      placeFood();
    } else {
      game.snake.pop();
    }
  }

  function update(deltaTime) {
    if (game.status !== "playing") return;
    game.elapsed += deltaTime;
    while (game.elapsed >= game.stepInterval && game.status === "playing") {
      game.elapsed -= game.stepInterval;
      step();
    }
  }

  function drawBackground() {
    context.fillStyle = "#090a0f";
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.strokeStyle = "rgba(255,255,255,0.045)";
    context.lineWidth = 1;
    for (let line = 1; line < GRID_SIZE; line += 1) {
      const position = line * CELL_SIZE;
      context.beginPath();
      context.moveTo(position, 0);
      context.lineTo(position, HEIGHT);
      context.moveTo(0, position);
      context.lineTo(WIDTH, position);
      context.stroke();
    }
  }

  function drawScore() {
    context.fillStyle = "#f5f4fb";
    context.font = "700 20px system-ui, sans-serif";
    context.textAlign = "left";
    context.fillText(`Pontos: ${game.score}`, 20, 32);
    context.textAlign = "right";
    context.fillStyle = "#b9b6c8";
    context.fillText(`Recorde: ${game.best}`, WIDTH - 20, 32);
  }

  function drawOverlay(title, subtitle) {
    context.fillStyle = "rgba(8, 9, 14, 0.79)";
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
    drawScore();

    context.fillStyle = "#fb7185";
    context.shadowColor = "#fb7185";
    context.shadowBlur = 15;
    context.beginPath();
    context.arc(
      (game.food.x + 0.5) * CELL_SIZE,
      (game.food.y + 0.5) * CELL_SIZE,
      CELL_SIZE * 0.34,
      0,
      Math.PI * 2
    );
    context.fill();
    context.shadowBlur = 0;

    game.snake.forEach((segment, index) => {
      context.fillStyle = index === 0 ? "#a7f3d0" : "#6ee7b7";
      context.fillRect(
        segment.x * CELL_SIZE + 2,
        segment.y * CELL_SIZE + 2,
        CELL_SIZE - 4,
        CELL_SIZE - 4
      );
    });

    if (game.status === "over") {
      drawOverlay("Fim de jogo", "Enter ou toque para tentar de novo");
    } else if (game.status === "won") {
      drawOverlay("Você venceu!", "A grade está cheia · Enter ou toque para jogar");
    } else if (game.status === "paused") {
      drawOverlay("Pausado", "P ou Espaço para continuar");
    }
  }

  function directionFromKey(key) {
    const directions = {
      arrowup: "up",
      w: "up",
      arrowdown: "down",
      s: "down",
      arrowleft: "left",
      a: "left",
      arrowright: "right",
      d: "right"
    };
    return directions[key];
  }

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    const direction = directionFromKey(key);
    if (direction) {
      event.preventDefault();
      queueDirection(direction);
    } else if ((key === "p" || key === " ") && !event.repeat) {
      event.preventDefault();
      if (game.status === "playing") game.status = "paused";
      else if (game.status === "paused") game.status = "playing";
    } else if (key === "enter" && (game.status === "over" || game.status === "won")) {
      reset();
    }
  });

  canvas.addEventListener("pointerdown", () => {
    if (game.status === "over" || game.status === "won") reset();
  });

  TGCommon.attachSwipe(canvas, (direction) => queueDirection(direction));

  function resize() {
    TGCommon.scaleCanvas(canvas, context, WIDTH, HEIGHT);
    draw();
  }

  window.addEventListener("resize", resize);
  reset();
  resize();
  TGCommon.startLoop(update, draw);
})();
