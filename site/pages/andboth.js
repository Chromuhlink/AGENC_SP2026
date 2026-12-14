'use strict';

// Scratch-zone coordinate frame inside 1032 × 1376 Layout V3 Section 8.
const ZONE_X = 118;
const ZONE_Y = 396;
const ZONE_W = 718;
const ZONE_H = 552;

// Exact interior vertices of the pink chalk triangle (inset inside chalk stroke).
const TRI = [
  { x: 468.8 - ZONE_X, y: 423 - ZONE_Y },   // top
  { x: 146 - ZONE_X,   y: 912 - ZONE_Y },   // bottom-left
  { x: 805 - ZONE_X,   y: 924 - ZONE_Y }    // bottom-right
];

// Target bounding box of the hidden AND/BOTH Studios logo in local canvas coords.
const LOGO_BOX = {
  x: Math.round(332 - ZONE_X),
  y: Math.round(657 - ZONE_Y),
  w: 274,
  h: 89
};

const REVEAL_THRESHOLD = 0.62;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let active = false;
let mainEl;
let foilCanvas;
let foilCtx;
let flakesCanvas;
let flakesCtx;
let replayBtn;

let scratching = false;
let lastPt = null;
let revealed = false;
let strokeCount = 0;
let flakes = [];
let flakeRaf = 0;
let lastFrame = 0;
let bgSwipe = null;

function fit() {
  if (mainEl) {
    mainEl.style.transform = 'scale(' + Math.min(innerWidth / 1032, innerHeight / 1376) + ')';
  }
}

function pointInTriangle(px, py) {
  const [a, b, c] = TRI;
  const d1 = (px - b.x) * (a.y - b.y) - (a.x - b.x) * (py - b.y);
  const d2 = (px - c.x) * (b.y - c.y) - (b.x - c.x) * (py - c.y);
  const d3 = (px - a.x) * (c.y - a.y) - (c.x - a.x) * (py - a.y);
  const hasNeg = (d1 < 0) || (d2 < 0) || (d3 < 0);
  const hasPos = (d1 > 0) || (d2 > 0) || (d3 > 0);
  return !(hasNeg && hasPos);
}

function clipTriangle(ctx) {
  ctx.beginPath();
  ctx.moveTo(TRI[0].x, TRI[0].y);
  ctx.lineTo(TRI[1].x, TRI[1].y);
  ctx.lineTo(TRI[2].x, TRI[2].y);
  ctx.closePath();
}

function paintFoil() {
  if (!foilCtx) return;
  const ctx = foilCtx;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, ZONE_W, ZONE_H);

  clipTriangle(ctx);
  ctx.clip();

  // Metallic silver/chrome scratch-off base gradient
  const grad = ctx.createLinearGradient(80, 0, ZONE_W - 60, ZONE_H);
  grad.addColorStop(0.00, '#c8ced8');
  grad.addColorStop(0.18, '#eef2f7');
  grad.addColorStop(0.36, '#9da5b4');
  grad.addColorStop(0.52, '#e4e8f0');
  grad.addColorStop(0.68, '#8d95a4');
  grad.addColorStop(0.84, '#d9dfe8');
  grad.addColorStop(1.00, '#a6aebc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ZONE_W, ZONE_H);

  // Subtle holographic iridescence wash (mint + pink nods to AGENC chrome)
  const holo = ctx.createLinearGradient(0, ZONE_H * 0.25, ZONE_W, ZONE_H * 0.78);
  holo.addColorStop(0.0, 'rgba(67, 255, 208, 0.10)');
  holo.addColorStop(0.48, 'rgba(255, 255, 255, 0.06)');
  holo.addColorStop(0.85, 'rgba(218, 58, 138, 0.13)');
  holo.addColorStop(1.0, 'rgba(67, 255, 208, 0.08)');
  ctx.fillStyle = holo;
  ctx.fillRect(0, 0, ZONE_W, ZONE_H);

  // Diagonal brushed-foil hatching lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.2;
  for (let i = -ZONE_H; i < ZONE_W + ZONE_H; i += 9) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - ZONE_H * 0.55, ZONE_H);
    ctx.stroke();
  }

  // Fine lottery-ticket latex stipple grain (deterministic so it stays crisp)
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 3400; i++) {
    const gx = rand() * ZONE_W;
    const gy = rand() * ZONE_H;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255, 255, 255, 0.22)' : 'rgba(30, 36, 48, 0.14)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Subtle embossed scratch prompt centered right over the hidden logo
  const cx = LOGO_BOX.x + LOGO_BOX.w / 2;
  const cy = LOGO_BOX.y + LOGO_BOX.h / 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Embossed highlight + shadow
  ctx.font = '700 22px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fillText('SCRATCH TO REVEAL', cx + 1, cy - 11);
  ctx.fillStyle = 'rgba(34, 40, 52, 0.72)';
  ctx.fillText('SCRATCH TO REVEAL', cx, cy - 12);

  ctx.font = '400 13px "SF Pixelate", monospace';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillText('RUB HERE FOR THE SECRET THIRD THING', cx + 1, cy + 17);
  ctx.fillStyle = 'rgba(34, 40, 52, 0.66)';
  ctx.fillText('RUB HERE FOR THE SECRET THIRD THING', cx, cy + 16);

  // Inner edge bevel shadow along triangle boundary
  clipTriangle(ctx);
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20, 24, 34, 0.16)';
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.stroke();

  ctx.restore();
}

function spawnFlakes(x, y, dx, dy) {
  if (reducedMotion.matches) return;
  const colors = ['#e6eaf2', '#b3bac7', '#ffffff', '#949cab', '#f0a6cb'];
  for (let i = 0; i < 4; i++) {
    flakes.push({
      x: x + (Math.random() - 0.5) * 26,
      y: y + (Math.random() - 0.5) * 26,
      vx: (Math.random() - 0.5) * 110 + dx * 2.2,
      vy: -30 - Math.random() * 80 + dy * 1.4,
      size: 2.5 + Math.random() * 4.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 10,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0.45 + Math.random() * 0.4
    });
  }
  if (!flakeRaf) {
    lastFrame = 0;
    flakeRaf = requestAnimationFrame(tickFlakes);
  }
}

function tickFlakes(now) {
  if (!active || document.hidden || !flakesCtx) {
    flakeRaf = 0;
    return;
  }
  const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
  lastFrame = now;

  flakesCtx.clearRect(0, 0, ZONE_W, ZONE_H);
  for (let i = flakes.length - 1; i >= 0; i--) {
    const f = flakes[i];
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 420 * dt;
    f.vx *= 0.96;
    f.rot += f.vrot * dt;
    f.life -= dt;
    if (f.life <= 0) {
      flakes.splice(i, 1);
      continue;
    }
    flakesCtx.save();
    flakesCtx.globalAlpha = Math.min(1, f.life * 2);
    flakesCtx.translate(f.x, f.y);
    flakesCtx.rotate(f.rot);
    flakesCtx.fillStyle = f.color;
    flakesCtx.fillRect(-f.size / 2, -f.size / 3, f.size, f.size * 0.65);
    flakesCtx.restore();
  }

  if (flakes.length > 0) {
    flakeRaf = requestAnimationFrame(tickFlakes);
  } else {
    flakeRaf = 0;
  }
}

function stampCoin(x, y) {
  const ctx = foilCtx;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';

  // Main coin scrape
  ctx.beginPath();
  ctx.arc(x, y, 27, 0, Math.PI * 2);
  ctx.fill();

  // Slightly ragged secondary edge dabs so it looks physically scratched
  for (let i = 0; i < 5; i++) {
    const angle = (Math.PI * 2 * i) / 5 + (x + y) * 0.08;
    const dist = 16 + ((i * 7) % 10);
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function measureRevealRatio() {
  const img = foilCtx.getImageData(LOGO_BOX.x, LOGO_BOX.y, LOGO_BOX.w, LOGO_BOX.h).data;
  let cleared = 0;
  let total = 0;
  // Sample every 4th pixel for fast, zero-jank coverage estimation
  for (let i = 3; i < img.length; i += 16) {
    total++;
    if (img[i] < 40) cleared++;
  }
  return total ? cleared / total : 0;
}

function finishReveal() {
  if (revealed) return;
  revealed = true;
  scratching = false;
  lastPt = null;
  mainEl.classList.add('revealed');
  replayBtn.hidden = false;
}

function scratchTo(x, y) {
  if (revealed) return;
  if (!lastPt) {
    stampCoin(x, y);
    spawnFlakes(x, y, 0, 0);
  } else {
    const dx = x - lastPt.x;
    const dy = y - lastPt.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 10));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      stampCoin(lastPt.x + dx * t, lastPt.y + dy * t);
    }
    if (dist > 3) spawnFlakes(x, y, dx / steps, dy / steps);
  }
  lastPt = { x, y };
  strokeCount++;
  if (strokeCount % 4 === 0 && measureRevealRatio() >= REVEAL_THRESHOLD) {
    finishReveal();
  }
}

function resetScratch() {
  revealed = false;
  scratching = false;
  lastPt = null;
  strokeCount = 0;
  flakes = [];
  if (flakeRaf) {
    cancelAnimationFrame(flakeRaf);
    flakeRaf = 0;
  }
  if (flakesCtx) flakesCtx.clearRect(0, 0, ZONE_W, ZONE_H);
  if (mainEl) mainEl.classList.remove('revealed');
  if (replayBtn) replayBtn.hidden = true;
  paintFoil();
}

function toLocal(event) {
  const rect = foilCanvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * ZONE_W,
    y: ((event.clientY - rect.top) / rect.height) * ZONE_H
  };
}

function mount() {
  document.body.append(document.querySelector('template').content.cloneNode(true));
  mainEl = document.querySelector('main');
  foilCanvas = mainEl.querySelector('.foil-canvas');
  foilCtx = foilCanvas.getContext('2d', { willReadFrequently: true });
  flakesCanvas = mainEl.querySelector('.flakes-canvas');
  flakesCtx = flakesCanvas.getContext('2d');
  replayBtn = mainEl.querySelector('.replay-btn');

  replayBtn.addEventListener('click', () => {
    resetScratch();
    foilCanvas.focus({ preventScroll: true });
  });

  foilCanvas.addEventListener('pointerdown', event => {
    if (revealed || !event.isPrimary || event.button !== 0) return;
    const pt = toLocal(event);
    if (!pointInTriangle(pt.x, pt.y)) return;
    event.stopPropagation();
    foilCanvas.setPointerCapture(event.pointerId);
    scratching = true;
    lastPt = null;
    scratchTo(pt.x, pt.y);
  });

  foilCanvas.addEventListener('pointermove', event => {
    if (!scratching || !foilCanvas.hasPointerCapture(event.pointerId)) return;
    const pt = toLocal(event);
    scratchTo(pt.x, pt.y);
  });

  foilCanvas.addEventListener('lostpointercapture', () => {
    if (scratching && !revealed && measureRevealRatio() >= REVEAL_THRESHOLD) {
      finishReveal();
    }
    scratching = false;
    lastPt = null;
  });

  // Keyboard / reduced-motion accessible reveal
  foilCanvas.addEventListener('keydown', event => {
    if (revealed) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      finishReveal();
    }
  });

  // Background swipe-left (outside the scratch triangle) follows Figma 1651:2 -> 1651:12 (amir)
  mainEl.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    if (event.target === replayBtn) return;
    bgSwipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  mainEl.addEventListener('pointerup', event => {
    if (!bgSwipe || bgSwipe.id !== event.pointerId) return;
    const dx = event.clientX - bgSwipe.x;
    const dy = event.clientY - bgSwipe.y;
    bgSwipe = null;
    if (dx < -90 && Math.abs(dy) < 75 && window !== parent) {
      parent.postMessage({ type: 'reader-link', id: 'amir' }, '*');
    }
  });
  mainEl.addEventListener('pointercancel', () => {
    bgSwipe = null;
  });

  fit();
  resetScratch();
}

function update() {
  const visible = active && !document.hidden;
  if (visible && !mainEl) mount();
  if (!mainEl) return;
  mainEl.hidden = !visible;
  if (visible) {
    fit();
  } else {
    resetScratch();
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
