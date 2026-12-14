'use strict';

// ============================================================================
// EDITABLE CREDITS & RESOURCES WAVES
// Grouped from AGENC_SP2026_DECK Slides 19–20 (REF 01 & REF 02) + project credits.
// Each line renders as pure floating type and breaks apart letter-by-letter.
// ============================================================================
const CREDITS_WAVES = [
  {
    title: 'CREDITS & THANKS',
    items: [
      { label: 'GRAPHIC DESIGN & DIRECTION', text: 'AMIR GAMBLE · CITY TECH COMD',           color: '#ffffff' },
      { label: 'PHOTO ASSISTING',            text: 'NADIA · FEATURE SHOOT',                  color: '#43ffd0' },
      { label: 'SPECIAL THANKS & SHOP',      text: 'ANTI-THESIS · 1 RIVINGTON ST NYC',       color: '#ffd1ea' },
      { label: 'OBJECT AS CULTURE',          text: 'USB CLUB · USB.CLUB',                    color: '#d8f11f' },
      { label: 'ADVISOR',                    text: 'PROFESSOR DAVIS · SENIOR PROJECT',       color: '#ffffff' },
      { label: 'LIVE SITE',                  text: 'AGENC-SP2026.NETLIFY.APP',               color: '#d8f11f' },
      { label: 'PROJECT REPO',               text: 'GITHUB.COM/CHROMUHLINK/AGENC_SP2026',    color: '#ffffff' },
      { label: 'GLYPH SHADER & 3D',          text: 'GLYPH-RAIN · PLAYCANVAS · SUPERSPL.AT',  color: '#43ffd0' }
    ]
  },
  {
    title: 'INTERACTION & TOOLS',
    items: [
      { label: '3D FASHION CALLOUTS',        text: 'WILLEASTCOTT.GITHUB.IO/SPLAT-FASHION',   color: '#43ffd0' },
      { label: 'GALLERY & MOTION',           text: 'TYMPANUS.NET · GSAP INFINITE SCROLL',    color: '#ffffff' },
      { label: 'TEXT REVEAL',                text: 'TYMPANUS.NET · CHARACTER ANIM #V06',     color: '#d8f11f' },
      { label: 'MANIFESTO REF',              text: 'SOMNAI-DREAMS · THE EDITORIAL ENGINE',   color: '#ffffff' },
      { label: 'WEB SPEC',                   text: 'GITHUB.COM/WICG/HTML-IN-CANVAS',         color: '#43ffd0' },
      { label: 'AI TOOLING',                 text: 'OPENAI/CODEX · NOUS/HERMES-AGENT',       color: '#ffffff' },
      { label: 'STUDIO',                     text: 'AND/BOTH STUDIOS · BROOKLYN NY',         color: '#ffd1ea' }
    ]
  },
  {
    title: 'PUBLICATION AS OBJECT',
    items: [
      { label: 'DISKMAG',                    text: 'SCENEWORLD.ORG · C64 DISKMAG',           color: '#ffffff' },
      { label: 'CD-ROM ARCHIVE',             text: 'LIBRARY.GAMEHISTORY.ORG · LAUNCH',       color: '#43ffd0' },
      { label: 'DISC HISTORY',               text: 'TEDIUM.CO · LAUNCH & BLENDER MAGS',      color: '#ffffff' },
      { label: 'IPAD ERA',                   text: 'MEDIASHIFT.ORG · THE DAILY AUTOPSY',     color: '#d8f11f' },
      { label: 'USB DROPS',                  text: 'BLOG.METALABEL.COM · 2025 RELEASES',     color: '#ffffff' },
      { label: 'SERIAL HARDWARE',            text: 'PANIC.COM/BLOG · PLAYDATE SEASONS',      color: '#ffd1ea' }
    ]
  },
  {
    title: 'EDITORIAL & AUDIENCE',
    items: [
      { label: 'SHOP & STYLING',             text: 'ANTITHESIS-STORE.COM · NYC',             color: '#ffd1ea' },
      { label: 'DIGITAL ISSUE',              text: 'SLANTED.DE · GUM #14 DIGITAL EDITION',   color: '#ffffff' },
      { label: 'VISUAL ESSAYS',              text: 'PUDDING.COOL/ABOUT · COLLECTIVE',        color: '#43ffd0' },
      { label: 'DOCU-GAME',                  text: 'DOCUBASE.MIT.EDU · FORT MCMONEY',        color: '#ffffff' },
      { label: 'WIRED AUDIO',                text: 'CIRCANA.COM · WIRED HEADPHONES',         color: '#d8f11f' },
      { label: 'RETRO TECH',                 text: 'TECHNOLOGYREVIEW.COM · RETRO TECH',      color: '#ffffff' },
      { label: 'CULTURE REEL',               text: 'INSTAGRAM.COM/REEL/DFODMZBROHZ',         color: '#43ffd0' }
    ]
  }
];

const W = 960;
const H = 980;
const SHIP_Y = H - 56;
const SHIP_W = 62;
const LINE_FONT = '700 23px "ABC Areal", "Helvetica Neue", Arial, sans-serif';
const LABEL_FONT = '400 11px "SF Pixelate", monospace';
const LINE_H = 32;
const ROW_STEP = 74;
const BLAST_RADIUS = 26; // Chips 1-3 adjacent characters per hit so lines break apart in parts

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let active = false;
let mainEl;
let canvas;
let ctx;
let waveEl;
let scoreEl;
let leftEl;
let bannerEl;
let bannerText;
let overlayEl;
let overlayKicker;
let overlayTitle;
let overlayScore;

let rafId = 0;
let lastTime = 0;
let waveIndex = 0;
let bannerTimer = 0;
let state = 'playing'; // 'playing' | 'wave-clear' | 'won' | 'lost'
let score = 0;
let shipX = W / 2;
let keys = { left: false, right: false, fire: false };
let pointerDown = false;
let fireCooldown = 0;
let swarmDir = 1;
let lines = [];
let bullets = [];
let shards = [];
let sparks = [];
let pops = [];

function fit() {
  if (mainEl) {
    mainEl.style.transform = 'scale(' + Math.min(innerWidth / 1032, innerHeight / 1376) + ')';
  }
}

function updateHud() {
  if (!scoreEl || !leftEl || !waveEl) return;
  const aliveLines = lines.filter(line => line.chars.some(c => c.alive)).length;
  const waveTitle = CREDITS_WAVES[waveIndex]?.title || '';
  waveEl.textContent = (waveIndex + 1) + '/' + CREDITS_WAVES.length + ' · ' + waveTitle;
  scoreEl.textContent = String(score).padStart(4, '0');
  leftEl.textContent = String(aliveLines);
}

function showOverlay(kicker, title) {
  overlayKicker.textContent = kicker;
  overlayTitle.textContent = title;
  overlayScore.textContent = 'SCORE ' + score;
  overlayEl.hidden = false;
}

function buildWave(index) {
  const wave = CREDITS_WAVES[index];
  swarmDir = index % 2 === 0 ? 1 : -1;
  bullets = [];
  ctx.font = LINE_FONT;

  const startY = 66;
  lines = wave.items.map((item, row) => {
    const text = typeof item === 'string' ? item : item.text;
    const label = typeof item === 'string' ? '' : (item.label || '');
    const color = typeof item === 'string' ? '#ffffff' : (item.color || '#ffffff');

    // Measure every character individually so each letter is an independent destructible part
    const tracking = 1.2;
    const rawChars = [...text];
    const measured = rawChars.map(ch => {
      const w = ch === ' ' ? 11 : Math.max(8, ctx.measureText(ch).width);
      return { ch, w };
    });
    const totalW = measured.reduce((sum, m) => sum + m.w + tracking, -tracking);
    let cursor = 0;
    const chars = [];
    for (const m of measured) {
      if (m.ch !== ' ') {
        chars.push({
          ch: m.ch,
          ox: cursor,
          w: m.w,
          alive: true,
          joltY: 0,
          flash: 0
        });
      }
      cursor += m.w + tracking;
    }

    const baseX = Math.max(42, (W - totalW) / 2);
    return {
      x: baseX,
      y: startY + row * ROW_STEP,
      totalW,
      label,
      color,
      chars,
      cleared: false
    };
  });

  updateHud();
  draw();
}

function resetGame() {
  waveIndex = 0;
  state = 'playing';
  score = 0;
  shipX = W / 2;
  fireCooldown = 0;
  bannerTimer = 0;
  bullets = [];
  shards = [];
  sparks = [];
  pops = [];
  if (overlayEl) overlayEl.hidden = true;
  if (bannerEl) bannerEl.hidden = true;
  buildWave(0);
}

function hitLineAt(line, impactX, impactY) {
  let hitCount = 0;
  for (const c of line.chars) {
    if (!c.alive) continue;
    const cx = line.x + c.ox + c.w / 2;
    const dist = Math.abs(cx - impactX);
    if (dist <= BLAST_RADIUS) {
      c.alive = false;
      hitCount++;

      // Launch the blasted character itself as a spinning typographic shard
      const dir = cx >= impactX ? 1 : -1;
      shards.push({
        ch: c.ch,
        x: cx,
        y: line.y + LINE_H * 0.55,
        vx: dir * (70 + Math.random() * 140) + (Math.random() - 0.5) * 60,
        vy: -90 - Math.random() * 140,
        rot: 0,
        vrot: (Math.random() - 0.5) * 11,
        color: line.color,
        life: 0.72 + Math.random() * 0.3
      });

      const sparkCount = reducedMotion.matches ? 2 : 5;
      for (let i = 0; i < sparkCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 170;
        sparks.push({
          x: cx,
          y: impactY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          size: 3 + Math.random() * 4,
          color: i % 2 === 0 ? '#d8f11f' : line.color,
          life: 0.35 + Math.random() * 0.3
        });
      }
    } else if (dist <= BLAST_RADIUS + 46) {
      // Surviving neighbors feel the blast recoil + brief highlight
      c.joltY = -9;
      c.flash = 0.22;
    }
  }

  if (hitCount === 0) return;

  score += hitCount * 25;
  const remainingInLine = line.chars.some(c => c.alive);
  if (!remainingInLine && !line.cleared) {
    line.cleared = true;
    score += 100;
    pops.push({ x: impactX, y: line.y, text: '+100', color: '#43ffd0', life: 0.85 });
  } else {
    pops.push({ x: impactX, y: line.y + 4, text: '+' + (hitCount * 25), color: '#d8f11f', life: 0.5 });
  }

  updateHud();

  // Check if entire wave is cleared
  if (lines.every(l => l.cleared || !l.chars.some(c => c.alive))) {
    if (waveIndex + 1 < CREDITS_WAVES.length) {
      state = 'wave-clear';
      bannerTimer = reducedMotion.matches ? 0.45 : 1.35;
      const nextWave = CREDITS_WAVES[waveIndex + 1];
      bannerText.textContent = 'WAVE ' + (waveIndex + 2) + ' // ' + nextWave.title;
      bannerEl.hidden = false;
    } else {
      state = 'won';
      showOverlay('ISSUE 001 // ALL WAVES CLEARED', 'CREDITS & RESOURCES SHREDDED');
    }
  }
}

function shoot() {
  if (state !== 'playing' || fireCooldown > 0) return;
  bullets.push({ x: shipX, y: SHIP_Y - 18, vy: -920 });
  fireCooldown = 0.115;
}

function updateGame(dt) {
  fireCooldown = Math.max(0, fireCooldown - dt);

  if (state === 'wave-clear') {
    bannerTimer -= dt;
    if (bannerTimer <= 0) {
      bannerEl.hidden = true;
      waveIndex++;
      state = 'playing';
      buildWave(waveIndex);
    }
  }

  if (state === 'playing') {
    const moveSpeed = 620;
    if (keys.left) shipX -= moveSpeed * dt;
    if (keys.right) shipX += moveSpeed * dt;
    shipX = Math.max(SHIP_W / 2 + 16, Math.min(W - SHIP_W / 2 - 16, shipX));

    if (keys.fire || pointerDown) shoot();

    // Update bullets & test direct hits against surviving characters (not full boxes)
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.y += b.vy * dt;
      if (b.y < -20) {
        bullets.splice(i, 1);
        continue;
      }

      let hit = false;
      for (let li = lines.length - 1; li >= 0; li--) {
        const line = lines[li];
        if (line.cleared) continue;
        if (b.y < line.y - 6 || b.y > line.y + LINE_H + 6) continue;

        const targetChar = line.chars.find(c =>
          c.alive && b.x >= line.x + c.ox - 6 && b.x <= line.x + c.ox + c.w + 6
        );
        if (targetChar) {
          bullets.splice(i, 1);
          hitLineAt(line, b.x, b.y);
          hit = true;
          break;
        }
      }
      if (hit) continue;
    }

    // Spring back character jolts and decay hit flashes
    for (const line of lines) {
      for (const c of line.chars) {
        if (!c.alive) continue;
        if (c.joltY < 0) c.joltY = Math.min(0, c.joltY + 55 * dt);
        if (c.flash > 0) c.flash = Math.max(0, c.flash - dt);
      }
    }

    // March surviving letters side-to-side and step down like Space Invaders
    if (!reducedMotion.matches) {
      let minX = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let aliveTotal = 0;
      let totalChars = 0;

      for (const line of lines) {
        for (const c of line.chars) {
          totalChars++;
          if (!c.alive) continue;
          aliveTotal++;
          const lx = line.x + c.ox;
          const rx = lx + c.w;
          if (lx < minX) minX = lx;
          if (rx > maxX) maxX = rx;
          if (line.y + LINE_H > maxY) maxY = line.y + LINE_H;
        }
      }

      if (aliveTotal > 0) {
        const progress = 1 - aliveTotal / Math.max(1, totalChars);
        const speedX = 36 + progress * 74;
        const stepX = swarmDir * speedX * dt;

        if (minX + stepX < 20 || maxX + stepX > W - 20) {
          swarmDir *= -1;
          const dropY = 20 + progress * 10;
          for (const line of lines) {
            if (!line.cleared) line.y += dropY;
          }
        } else {
          for (const line of lines) {
            if (!line.cleared) {
              line.x += stepX;
              line.y += (6.5 + progress * 8) * dt;
            }
          }
        }

        if (maxY >= SHIP_Y - 18) {
          state = 'lost';
          showOverlay('THE CREDITS REACHED BASE', 'GAME OVER');
        }
      }
    }
  }

  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 460 * dt;
    s.rot += s.vrot * dt;
    s.life -= dt;
    if (s.life <= 0) shards.splice(i, 1);
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 280 * dt;
    p.life -= dt;
    if (p.life <= 0) sparks.splice(i, 1);
  }

  for (let i = pops.length - 1; i >= 0; i--) {
    const pop = pops[i];
    pop.y -= 44 * dt;
    pop.life -= dt;
    if (pop.life <= 0) pops.splice(i, 1);
  }
}

function draw() {
  if (!ctx) return;
  ctx.clearRect(0, 0, W, H);

  // Subtle defense line above the turret
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(16, SHIP_Y - 18);
  ctx.lineTo(W - 16, SHIP_Y - 18);
  ctx.stroke();
  ctx.setLineDash([]);

  // Render pure floating typographic lines (no boxes, no borders)
  for (const line of lines) {
    if (line.cleared) continue;

    // Tiny micro-label above the first surviving glyph
    const firstAlive = line.chars.find(c => c.alive);
    if (!firstAlive) continue;

    if (line.label) {
      ctx.font = LABEL_FONT;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(line.label, line.x + firstAlive.ox, line.y + 1);
    }

    ctx.font = LINE_FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (const c of line.chars) {
      if (!c.alive) continue;
      const gx = line.x + c.ox;
      const gy = line.y + 4 + c.joltY;

      // Subtle dark shadow keeps bare type crisp on the slate-blue gradient
      ctx.fillStyle = 'rgba(18, 26, 46, 0.34)';
      ctx.fillText(c.ch, gx + 1.5, gy + 2);

      ctx.fillStyle = c.flash > 0 ? '#ff69b4' : line.color;
      ctx.fillText(c.ch, gx, gy);
    }
  }

  // Spinning shattered letter fragments
  ctx.font = LINE_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const s of shards) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 1.4));
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.fillStyle = s.color;
    ctx.fillText(s.ch, 0, 0);
    ctx.restore();
  }

  // Lasers
  for (const b of bullets) {
    ctx.fillStyle = '#d8f11f';
    ctx.fillRect(b.x - 2.5, b.y - 18, 5, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(b.x - 1, b.y - 16, 2, 16);
  }

  // Pixel sparks
  for (const p of sparks) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.8));
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // Score popups
  for (const pop of pops) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pop.life * 1.6));
    ctx.fillStyle = pop.color;
    ctx.font = '14px "SF Pixelate", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  // Player pixel cannon
  const sx = shipX;
  const sy = SHIP_Y;
  ctx.fillStyle = '#43ffd0';
  ctx.fillRect(sx - SHIP_W / 2, sy, SHIP_W, 13);
  ctx.fillRect(sx - 19, sy - 7, 38, 7);
  ctx.fillRect(sx - 4.5, sy - 17, 9, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx - 2, sy - 15, 4, 6);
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
  waveEl = mainEl.querySelector('#hud-wave');
  scoreEl = mainEl.querySelector('#hud-score');
  leftEl = mainEl.querySelector('#hud-left');
  bannerEl = mainEl.querySelector('#wave-banner');
  bannerText = mainEl.querySelector('#wave-banner-text');
  overlayEl = mainEl.querySelector('#game-overlay');
  overlayKicker = mainEl.querySelector('#overlay-kicker');
  overlayTitle = mainEl.querySelector('#overlay-title');
  overlayScore = mainEl.querySelector('#overlay-score');

  mainEl.querySelector('#btn-wave').addEventListener('click', () => {
    state = 'playing';
    bannerTimer = 0;
    if (bannerEl) bannerEl.hidden = true;
    if (overlayEl) overlayEl.hidden = true;
    waveIndex = (waveIndex + 1) % CREDITS_WAVES.length;
    buildWave(waveIndex);
  });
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

    // Under reduced motion, clicking directly on any part of a line chips away those letters
    if (reducedMotion.matches && state === 'playing') {
      const hitLine = lines.find(l => !l.cleared && pt.y >= l.y - 8 && pt.y <= l.y + LINE_H + 8);
      if (hitLine) {
        hitLineAt(hitLine, pt.x, pt.y);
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
      if (state === 'won' || state === 'lost') resetGame();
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

  // Re-measure character widths once ABC Areal finishes loading
  document.fonts?.ready.then(() => {
    if (state === 'playing' && score === 0 && waveIndex === 0) {
      buildWave(0);
    }
  });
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
