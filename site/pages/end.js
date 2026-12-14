'use strict';

// ============================================================================
// EDITABLE CREDITS & RESOURCES LIST
// Swap or add { tag, text } entries here from your final credits doc.
// ============================================================================
const CREDITS_ITEMS = [
  { tag: 'CREATOR',   text: 'AMIR GAMBLE' },
  { tag: 'PROJECT',   text: 'AGENC ISSUE 001' },
  { tag: 'COURSE',    text: 'CITY TECH COMD' },
  { tag: 'ADVISOR',   text: 'PROF. DAVIS' },
  { tag: 'CONCEPT',   text: 'USB NEW MEDIA' },
  { tag: 'STUDIO',    text: 'KANKRETE / AND-BOTH' },
  { tag: '3D ENGINE', text: 'PLAYCANVAS GSPLAT' },
  { tag: 'LAYOUT',    text: 'FIGMA SPATIAL DECK' },
  { tag: 'TYPE',      text: 'ABC AREAL + PIXELATE' },
  { tag: 'ARCHIVE',   text: 'PS2 + IPOD + GEAR' },
  { tag: 'RESOURCES', text: 'ADD DOC LINKS HERE' },
  { tag: 'FIN',       text: 'THANKS FOR READING' }
];

const W = 936;
const H = 960;
const SHIP_Y = H - 58;
const SHIP_W = 64;
const SHIP_H = 26;
const BLOCK_W = 360;
const BLOCK_H = 44;
const COLS = 2;
const COL_GAP = 34;
const ROW_GAP = 20;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let active = false;
let mainEl;
let canvas;
let ctx;
let scoreEl;
let leftEl;
let overlayEl;
let overlayKicker;
let overlayTitle;
let overlayScore;

let rafId = 0;
let lastTime = 0;
let state = 'playing'; // 'playing' | 'won' | 'lost'
let score = 0;
let shipX = W / 2;
let keys = { left: false, right: false, fire: false };
let pointerDown = false;
let fireCooldown = 0;
let swarmDir = 1;
let blocks = [];
let bullets = [];
let particles = [];
let pops = [];

function fit() {
  if (mainEl) {
    mainEl.style.transform = 'scale(' + Math.min(innerWidth / 1032, innerHeight / 1376) + ')';
  }
}

function updateHud() {
  if (!scoreEl || !leftEl) return;
  const alive = blocks.filter(b => b.alive).length;
  scoreEl.textContent = String(score).padStart(4, '0');
  leftEl.textContent = String(alive);
}

function showOverlay(kicker, title) {
  overlayKicker.textContent = kicker;
  overlayTitle.textContent = title;
  overlayScore.textContent = 'SCORE ' + score;
  overlayEl.hidden = false;
}

function resetGame() {
  state = 'playing';
  score = 0;
  shipX = W / 2;
  fireCooldown = 0;
  swarmDir = 1;
  bullets = [];
  particles = [];
  pops = [];
  if (overlayEl) overlayEl.hidden = true;

  const totalRowW = COLS * BLOCK_W + (COLS - 1) * COL_GAP;
  const startX = (W - totalRowW) / 2;
  const startY = 44;

  const accents = ['#43ffd0', '#ff9d01', '#ff5ca8', '#d8f11f'];
  blocks = CREDITS_ITEMS.map((item, idx) => {
    const col = idx % COLS;
    const row = Math.floor(idx / COLS);
    return {
      x: startX + col * (BLOCK_W + COL_GAP),
      y: startY + row * (BLOCK_H + ROW_GAP),
      w: BLOCK_W,
      h: BLOCK_H,
      tag: item.tag,
      text: item.text,
      accent: accents[row % accents.length],
      alive: true
    };
  });
  updateHud();
  draw();
}

function blastBlock(block) {
  block.alive = false;
  score += 100;
  updateHud();

  const cx = block.x + block.w / 2;
  const cy = block.y + block.h / 2;
  pops.push({ x: cx, y: cy, text: '+100', life: 0.75, color: block.accent });

  const count = reducedMotion.matches ? 6 : 18;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const speed = 70 + Math.random() * 210;
    particles.push({
      x: cx + (Math.random() - 0.5) * block.w * 0.65,
      y: cy + (Math.random() - 0.5) * block.h * 0.5,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      size: 4 + Math.random() * 5,
      color: i % 2 === 0 ? block.accent : '#ffffff',
      life: 0.45 + Math.random() * 0.35
    });
  }

  if (blocks.every(b => !b.alive)) {
    state = 'won';
    showOverlay('ISSUE 001 // CREDITS CLEARED', 'YOU BLASTED THE CREDITS');
  }
}

function shoot() {
  if (state !== 'playing' || fireCooldown > 0) return;
  bullets.push({ x: shipX, y: SHIP_Y - 18, vy: -760 });
  fireCooldown = 0.18;
}

function updateGame(dt) {
  fireCooldown = Math.max(0, fireCooldown - dt);

  if (state === 'playing') {
    const moveSpeed = 560;
    if (keys.left) shipX -= moveSpeed * dt;
    if (keys.right) shipX += moveSpeed * dt;
    shipX = Math.max(SHIP_W / 2 + 16, Math.min(W - SHIP_W / 2 - 16, shipX));

    if (keys.fire || pointerDown) shoot();

    // Update bullets and test block hits
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.y += b.vy * dt;
      if (b.y < -20) {
        bullets.splice(i, 1);
        continue;
      }
      for (const block of blocks) {
        if (!block.alive) continue;
        if (b.x >= block.x && b.x <= block.x + block.w && b.y >= block.y && b.y <= block.y + block.h) {
          bullets.splice(i, 1);
          blastBlock(block);
          break;
        }
      }
    }

    // Move remaining credits blocks like Space Invaders (march + step down)
    if (!reducedMotion.matches) {
      const aliveBlocks = blocks.filter(b => b.alive);
      if (aliveBlocks.length > 0) {
        const progress = 1 - aliveBlocks.length / blocks.length;
        const speedX = 48 + progress * 92;
        const stepX = swarmDir * speedX * dt;

        let hitWall = false;
        for (const block of aliveBlocks) {
          const nx = block.x + stepX;
          if (nx < 18 || nx + block.w > W - 18) {
            hitWall = true;
            break;
          }
        }

        if (hitWall) {
          swarmDir *= -1;
          const dropY = 26 + progress * 10;
          for (const block of aliveBlocks) {
            block.y += dropY;
          }
        } else {
          for (const block of aliveBlocks) {
            block.x += stepX;
            block.y += (8 + progress * 10) * dt;
          }
        }

        if (aliveBlocks.some(b => b.y + b.h >= SHIP_Y - 14)) {
          state = 'lost';
          showOverlay('CREDITS REACHED THE BASE', 'GAME OVER');
        }
      }
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = pops.length - 1; i >= 0; i--) {
    const pop = pops[i];
    pop.y -= 42 * dt;
    pop.life -= dt;
    if (pop.life <= 0) pops.splice(i, 1);
  }
}

function draw() {
  if (!ctx) return;
  ctx.clearRect(0, 0, W, H);

  // Faint retro scanline grid inside playfield
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let y = 40; y < H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Danger defense line above the turret
  ctx.strokeStyle = 'rgba(218, 58, 138, 0.45)';
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(18, SHIP_Y - 14);
  ctx.lineTo(W - 18, SHIP_Y - 14);
  ctx.stroke();
  ctx.setLineDash([]);

  // Credit Invader blocks
  for (const block of blocks) {
    if (!block.alive) continue;

    ctx.fillStyle = 'rgba(28, 34, 52, 0.9)';
    ctx.fillRect(block.x, block.y, block.w, block.h);

    ctx.strokeStyle = block.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(block.x + 1, block.y + 1, block.w - 2, block.h - 2);

    // Little invader antennae notches
    ctx.fillStyle = block.accent;
    ctx.fillRect(block.x + 10, block.y - 4, 8, 4);
    ctx.fillRect(block.x + block.w - 18, block.y - 4, 8, 4);

    // Tag pill on left
    ctx.fillStyle = block.accent;
    ctx.font = '12px "SF Pixelate", monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(block.tag, block.x + 12, block.y + block.h / 2 + 1);

    // Credit text on right
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px "ABC Areal", "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(block.text, block.x + block.w - 14, block.y + block.h / 2 + 1);
  }

  // Lasers
  for (const b of bullets) {
    ctx.fillStyle = '#d8f11f';
    ctx.fillRect(b.x - 3, b.y - 16, 6, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(b.x - 1, b.y - 14, 2, 14);
  }

  // Pixel explosion particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // Score popups
  for (const pop of pops) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pop.life * 1.5));
    ctx.fillStyle = pop.color;
    ctx.font = '16px "SF Pixelate", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  // Player pixel cannon (classic Space Invaders silhouette)
  const sx = shipX;
  const sy = SHIP_Y;
  ctx.fillStyle = '#43ffd0';
  ctx.fillRect(sx - SHIP_W / 2, sy, SHIP_W, 14);
  ctx.fillRect(sx - 20, sy - 8, 40, 8);
  ctx.fillRect(sx - 5, sy - 18, 10, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx - 2, sy - 16, 4, 6);
}

function tick(now) {
  if (!active || document.hidden) {
    rafId = 0;
    return;
  }
  const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
  lastTime = now;
  updateGame(dt);
  draw();
  rafId = requestAnimationFrame(tick);
}

function startLoop() {
  if (rafId || !mainEl) return;
  lastTime = 0;
  rafId = requestAnimationFrame(tick);
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  keys.left = keys.right = keys.fire = false;
  pointerDown = false;
}

function toCanvasCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H
  };
}

function mount() {
  document.body.append(document.querySelector('template').content.cloneNode(true));
  mainEl = document.querySelector('main');
  canvas = mainEl.querySelector('#invaders');
  ctx = canvas.getContext('2d');
  scoreEl = mainEl.querySelector('#hud-score');
  leftEl = mainEl.querySelector('#hud-left');
  overlayEl = mainEl.querySelector('#game-overlay');
  overlayKicker = mainEl.querySelector('#overlay-kicker');
  overlayTitle = mainEl.querySelector('#overlay-title');
  overlayScore = mainEl.querySelector('#overlay-score');

  mainEl.querySelector('#btn-reset').addEventListener('click', resetGame);
  mainEl.querySelector('#btn-again').addEventListener('click', resetGame);

  canvas.addEventListener('pointermove', event => {
    const pt = toCanvasCoords(event);
    shipX = Math.max(SHIP_W / 2 + 16, Math.min(W - SHIP_W / 2 - 16, pt.x));
  });

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const pt = toCanvasCoords(event);
    shipX = Math.max(SHIP_W / 2 + 16, Math.min(W - SHIP_W / 2 - 16, pt.x));
    pointerDown = true;

    // Under reduced motion, allow clicking a credit block directly as well as shooting
    if (reducedMotion.matches && state === 'playing') {
      const hit = blocks.find(b => b.alive && pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h);
      if (hit) {
        blastBlock(hit);
        draw();
        return;
      }
    }
    shoot();
  });

  window.addEventListener('pointerup', () => {
    pointerDown = false;
  });

  window.addEventListener('keydown', event => {
    if (!active || document.hidden) return;
    if (event.target instanceof Element && event.target.closest('a, button, input, textarea')) {
      if (event.key !== ' ') return;
    }
    if (event.key === 'a' || event.key === 'A') {
      keys.left = true;
    } else if (event.key === 'd' || event.key === 'D') {
      keys.right = true;
    } else if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      if (state !== 'playing') resetGame();
      else {
        keys.fire = true;
        shoot();
      }
    }
  });

  window.addEventListener('keyup', event => {
    if (event.key === 'a' || event.key === 'A') keys.left = false;
    else if (event.key === 'd' || event.key === 'D') keys.right = false;
    else if (event.key === ' ' || event.key === 'Spacebar') keys.fire = false;
  });

  fit();
  resetGame();
}

function update() {
  const visible = active && !document.hidden;
  if (visible && !mainEl) mount();
  if (!mainEl) return;
  mainEl.hidden = !visible;
  if (visible) {
    fit();
    startLoop();
  } else {
    stopLoop();
    resetGame();
  }
}

window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.type !== 'reader-active') return;
  active = Boolean(event.data.active);
  update();
});

window.addEventListener('resize', fit);
document.addEventListener('visibilitychange', update);

if (window === parent) {
  active = true;
  update();
}
