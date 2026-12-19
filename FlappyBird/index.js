const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const BASE_HEIGHT = 112;
const PLAYABLE_HEIGHT = canvas.height - BASE_HEIGHT;
const STEP_MS = 1000 / 60;

const state = {
  current: 0,
  getReady: 0,
  game: 1,
  falling: 2,
  over: 3,
};

let tickCount = 0;

function loadImage(src) {
  const img = new Image();
  img.src = src;
  return img;
}

const bg = loadImage("assets/Flappy Bird/background-day.png");
const base = loadImage("assets/Flappy Bird/base.png");
const pipeImg = loadImage("assets/Flappy Bird/pipe-green.png");
const getReadyImg = loadImage("assets/UI/message.png");
const gameOverImg = loadImage("assets/UI/gameover.png");

const birdImgs = [
  loadImage("assets/Flappy Bird/yellowbird-upflap.png"),
  loadImage("assets/Flappy Bird/yellowbird-midflap.png"),
  loadImage("assets/Flappy Bird/yellowbird-downflap.png"),
];

const numberImgs = Array.from({ length: 10 }, (_, i) =>
  loadImage(`assets/UI/Numbers/${i}.png`),
);

const SCORE_SND = new Audio("assets/Sound Efects/point.wav");
const FLAP_SND = new Audio("assets/Sound Efects/wing.wav");
const HIT_SND = new Audio("assets/Sound Efects/hit.wav");
const DIE_SND = new Audio("assets/Sound Efects/die.wav");
const SWOOSH_SND = new Audio("assets/Sound Efects/swoosh.wav");

function playSound(audio) {
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

const bgmPlayer = {
  ctx: null,
  intervalId: null,
  noteIndex: 0,
  melody: [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 698.46],
  start() {
    if (this.intervalId) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") this.ctx.resume();

    this.noteIndex = 0;
    this.intervalId = setInterval(() => {
      if (state.current !== state.game) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(
        this.melody[this.noteIndex % this.melody.length],
        now,
      );
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
      this.noteIndex++;
    }, 260);
  },
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  },
};

const score = {
  bestScores: JSON.parse(localStorage.getItem("flappyScores")) || [],
  previousGame: Number(localStorage.getItem("flappyLastScore")) || 0,
  current: 0,
  lastRun: 0,

  saveRun(newScore) {
    this.lastRun = newScore;
    this.bestScores.push(newScore);
    this.bestScores.sort((a, b) => b - a);
    this.bestScores = this.bestScores.slice(0, 5);
    localStorage.setItem("flappyScores", JSON.stringify(this.bestScores));
    localStorage.setItem("flappyLastScore", String(newScore));
  },

  getBest() {
    return this.bestScores.length > 0 ? this.bestScores[0] : 0;
  },
};

const bird = {
  x: 60,
  y: 150,
  w: 34,
  h: 24,
  radius: 10,
  velocity: 0,
  gravity: 0.25,
  jump: -4.6,
  rotation: 0,
  animation: [0, 1, 2, 1],
  frame: 0,

  getCenter() {
    return { cx: this.x + this.w / 2, cy: this.y + this.h / 2 };
  },

  reset() {
    this.x = 60;
    this.y = 150;
    this.velocity = 0;
    this.rotation = 0;
    this.frame = 0;
  },

  draw() {
    const img = birdImgs[this.animation[this.frame]];
    if (!img.complete || !img.naturalWidth) return;

    ctx.save();
    ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
    ctx.rotate(this.rotation);
    ctx.drawImage(img, -this.w / 2, -this.h / 2, this.w, this.h);
    ctx.restore();
  },

  update() {
    const period = state.current === state.getReady ? 10 : 5;

    if (state.current !== state.falling && state.current !== state.over) {
      if (tickCount % period === 0) {
        this.frame = (this.frame + 1) % this.animation.length;
      }
    }

    if (state.current === state.getReady) {
      this.y = 150 + Math.cos(tickCount / 10) * 5;
      this.rotation = 0;
      return;
    }

    if (state.current === state.over) return;

    this.velocity += this.gravity;
    this.y += this.velocity;

    if (this.y < 0) {
      this.y = 0;
      this.velocity = 0;
    }

    if (this.velocity < 0) {
      this.rotation = (-25 * Math.PI) / 180;
    } else {
      this.rotation = Math.min(
        this.rotation + (4 * Math.PI) / 180,
        (90 * Math.PI) / 180,
      );
    }

    if (this.y + this.h >= PLAYABLE_HEIGHT) {
      this.y = PLAYABLE_HEIGHT - this.h;
      this.frame = 1;
      if (state.current === state.game) {
        playSound(HIT_SND);
        finishRun();
      } else if (state.current === state.falling) {
        playSound(DIE_SND);
        finishRun();
      }
    }
  },

  flap() {
    this.velocity = this.jump;
    playSound(FLAP_SND);
  },
};

const pipes = {
  position: [],
  w: 52,
  h: 320,
  dx: 2,

  reset() {
    this.position = [];
  },

  draw() {
    if (!pipeImg.complete || !pipeImg.naturalWidth) return;

    for (const p of this.position) {
      const topY = p.topBottomY - this.h;
      const bottomY = p.topBottomY + p.gap;

      ctx.save();
      ctx.translate(p.x + this.w / 2, topY + this.h / 2);
      ctx.scale(1, -1);
      ctx.drawImage(pipeImg, -this.w / 2, -this.h / 2, this.w, this.h);
      ctx.restore();

      ctx.drawImage(pipeImg, p.x, bottomY, this.w, this.h);
    }
  },

  update() {
    if (state.current !== state.game) return;

    if (tickCount % 95 === 0) {
      const gap = 105 + Math.random() * 25;
      const minEdge = 45;
      const maxTopBottomY = PLAYABLE_HEIGHT - gap - minEdge;
      const topBottomY = minEdge + Math.random() * (maxTopBottomY - minEdge);

      this.position.push({
        x: canvas.width,
        topBottomY,
        gap,
        passed: false,
      });
    }

    const { cx, cy } = bird.getCenter();

    for (let i = 0; i < this.position.length; i++) {
      const p = this.position[i];
      p.x -= this.dx;

      const withinX = cx + bird.radius > p.x && cx - bird.radius < p.x + this.w;
      const hitsTop = cy - bird.radius < p.topBottomY;
      const hitsBottom = cy + bird.radius > p.topBottomY + p.gap;

      if (withinX && (hitsTop || hitsBottom)) {
        triggerCrash();
        return;
      }

      if (p.x + this.w < bird.x && !p.passed) {
        p.passed = true;
        score.current += 1;
        playSound(SCORE_SND);
      }

      if (p.x + this.w <= 0) {
        this.position.splice(i, 1);
        i--;
      }
    }
  },
};

const ground = {
  x: 0,
  draw() {
    if (!base.complete || !base.naturalWidth) return;
    ctx.drawImage(base, this.x, PLAYABLE_HEIGHT, canvas.width, BASE_HEIGHT);
    ctx.drawImage(
      base,
      this.x + canvas.width,
      PLAYABLE_HEIGHT,
      canvas.width,
      BASE_HEIGHT,
    );
  },
  update() {
    if (state.current === state.game || state.current === state.getReady) {
      this.x = (this.x - 2) % canvas.width;
    }
  },
};

const restartBtn = {
  x: canvas.width / 2 - 90,
  y: 342,
  w: 180,
  h: 42,
  contains(mx, my) {
    return (
      mx >= this.x &&
      mx <= this.x + this.w &&
      my >= this.y &&
      my <= this.y + this.h
    );
  },
};

function triggerCrash() {
  state.current = state.falling;
  bgmPlayer.stop();
  playSound(HIT_SND);
}

function finishRun() {
  bgmPlayer.stop();
  score.saveRun(score.current);
  state.current = state.over;
}

function resetGame() {
  score.previousGame = score.lastRun;
  pipes.reset();
  bird.reset();
  score.current = 0;
  state.current = state.getReady;
  playSound(SWOOSH_SND);
}

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawScoreTopRight(value) {
  const digits = String(value).split("");
  const digitW = 20;
  const digitH = 30;
  const spacing = 2;
  const totalW = digits.length * (digitW + spacing) - spacing;
  const startX = canvas.width - 14 - totalW;
  const y = 14;

  const allLoaded = digits.every(
    (d) =>
      numberImgs[d] && numberImgs[d].complete && numberImgs[d].naturalWidth,
  );

  ctx.save();
  if (allLoaded) {
    digits.forEach((d, idx) => {
      ctx.drawImage(
        numberImgs[d],
        startX + idx * (digitW + spacing),
        y,
        digitW,
        digitH,
      );
    });
  } else {
    ctx.fillStyle = "#FFF";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 3;
    ctx.font = "bold 30px Arial";
    ctx.textAlign = "right";
    ctx.strokeText(String(value), canvas.width - 14, 40);
    ctx.fillText(String(value), canvas.width - 14, 40);
  }
  ctx.restore();
}

const ui = {
  draw() {
    drawScoreTopRight(score.current);

    if (state.current === state.getReady) {
      if (getReadyImg.complete && getReadyImg.naturalWidth) {
        ctx.drawImage(getReadyImg, canvas.width / 2 - 184 / 2, 75, 184, 267);
      }
      return;
    }

    if (state.current === state.over) {
      ctx.save();
      if (gameOverImg.complete && gameOverImg.naturalWidth) {
        ctx.drawImage(gameOverImg, canvas.width / 2 - 96, 30, 192, 42);
      }

      ctx.fillStyle = "rgba(0, 0, 0, 0.68)";
      drawRoundedRect(32, 90, canvas.width - 64, 236, 10);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 17px Arial";
      ctx.fillText(`Wynik gry: ${score.lastRun}`, canvas.width / 2, 116);

      ctx.fillStyle = "#ffd166";
      ctx.fillText(
        `Najlepszy wynik: ${score.getBest()}`,
        canvas.width / 2,
        141,
      );

      ctx.fillStyle = "#d9d9d9";
      ctx.font = "14px Arial";
      ctx.fillText(
        `Poprzednia gra: ${score.previousGame}`,
        canvas.width / 2,
        164,
      );

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 15px Arial";
      ctx.fillText("Top 5 wyników:", canvas.width / 2, 192);

      ctx.font = "14px Arial";
      for (let i = 0; i < 5; i++) {
        const val =
          score.bestScores[i] !== undefined ? score.bestScores[i] : "-";
        ctx.fillText(`${i + 1}. ${val}`, canvas.width / 2, 214 + i * 21);
      }

      ctx.fillStyle = "#e86101";
      drawRoundedRect(
        restartBtn.x,
        restartBtn.y,
        restartBtn.w,
        restartBtn.h,
        8,
      );
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 17px Arial";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "Zagraj ponownie",
        restartBtn.x + restartBtn.w / 2,
        restartBtn.y + restartBtn.h / 2 + 1,
      );
      ctx.restore();
    }
  },
};

function draw() {
  if (bg.complete && bg.naturalWidth) {
    ctx.drawImage(bg, 0, 0, canvas.width, PLAYABLE_HEIGHT);
  } else {
    ctx.fillStyle = "#70c5ce";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  pipes.draw();
  ground.draw();
  bird.draw();
  ui.draw();
}

function update() {
  bird.update();
  ground.update();
  pipes.update();
  tickCount++;
}

let lastTime = performance.now();
let accumulator = 0;

function loop(now) {
  const delta = Math.min(now - lastTime, 100);
  lastTime = now;
  accumulator += delta;

  while (accumulator >= STEP_MS) {
    update();
    accumulator -= STEP_MS;
  }

  draw();
  requestAnimationFrame(loop);
}

function getCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY,
  };
}

function handleKeyDown(e) {
  if (e.code !== "Space") return;
  e.preventDefault();
  if (e.repeat) return;

  if (state.current === state.getReady) {
    state.current = state.game;
    bgmPlayer.start();
    bird.flap();
  } else if (state.current === state.game) {
    bird.flap();
  } else if (state.current === state.over) {
    resetGame();
  }
}

function handleCanvasClick(e) {
  if (state.current !== state.over) return;
  const { x, y } = getCanvasCoords(e);
  if (restartBtn.contains(x, y)) {
    resetGame();
  }
}

function handleCanvasMouseMove(e) {
  if (state.current !== state.over) {
    canvas.style.cursor = "default";
    return;
  }
  const { x, y } = getCanvasCoords(e);
  canvas.style.cursor = restartBtn.contains(x, y) ? "pointer" : "default";
}

function cleanupListeners() {
  document.removeEventListener("keydown", handleKeyDown);
  canvas.removeEventListener("click", handleCanvasClick);
  canvas.removeEventListener("mousemove", handleCanvasMouseMove);
  bgmPlayer.stop();
}

document.addEventListener("keydown", handleKeyDown);
canvas.addEventListener("click", handleCanvasClick);
canvas.addEventListener("mousemove", handleCanvasMouseMove);
window.addEventListener("beforeunload", cleanupListeners);

requestAnimationFrame(loop);
