'use strict';

const PAGE_WIDTH = 1032;
const PAGE_HEIGHT = 3400;
const SVG_NS = 'http://www.w3.org/2000/svg';

// ============================================================================
// EDITABLE GARMENT ATTRIBUTES FOR BOTH 3D SCANS (splat-fashion callouts)
// Update title, brand, and detail with the exact piece names for each look.
// ============================================================================
const LOOK_CALLOUTS = {
  hero: [
    {
      id: 'h-hoodie',
      title: 'HD117K-HL',
      brand: 'ACRONYM',
      detail: 'Polartec High Loft insulator · Anti-thesis',
      side: 'left',
      shelfX: 44,
      shelfEnd: 356,
      shelfY: 162,
      anchor: [0.03, 0.36, 0.02],
      facingYaw: 0.86,
      fadeStart: 0.60,
      fadeEnd: 0.94
    },
    {
      id: 'h-jacket',
      title: 'J137-KI',
      brand: 'ACRONYM',
      detail: 'Articulated moleskin jacket · Anti-thesis',
      side: 'right',
      shelfX: 684,
      shelfEnd: 990,
      shelfY: 256,
      anchor: [0.02, 0.14, 0.03],
      facingYaw: 0.92,
      fadeStart: 0.62,
      fadeEnd: 0.96
    },
    {
      id: 'h-pants',
      title: 'P60-E',
      brand: 'ACRONYM',
      detail: 'Encapsulated nylon pant · Anti-thesis',
      side: 'left',
      shelfX: 44,
      shelfEnd: 332,
      shelfY: 598,
      anchor: [-0.03, -0.18, 0.02],
      facingYaw: 0.84,
      fadeStart: 0.62,
      fadeEnd: 0.96
    },
    {
      id: 'h-shoes',
      title: 'XT-6',
      brand: 'SALOMON',
      detail: 'Black / Phantom · Anti-thesis',
      side: 'right',
      shelfX: 684,
      shelfEnd: 990,
      shelfY: 796,
      anchor: [0.03, -0.43, 0.04],
      facingYaw: 0.90,
      fadeStart: 0.60,
      fadeEnd: 0.94
    }
  ],
  second: [
    {
      id: 's-fleece',
      title: 'Fleece Hooded Vest',
      brand: 'GU × EG',
      detail: 'Dark brown boa fleece',
      side: 'left',
      shelfX: 16,
      shelfEnd: 188,
      shelfY: 186,
      anchor: [-0.01, 0.25, 0.04],
      facingYaw: 3.35,
      fadeStart: 0.42,
      fadeEnd: 0.74
    },
    {
      id: 's-coat',
      title: 'Padded 2WAY Coat',
      brand: 'GU × EG',
      detail: 'Dark brown · 3-layer shell',
      side: 'right',
      shelfX: 386,
      shelfEnd: 560,
      shelfY: 162,
      anchor: [-0.11, 0.14, 0.02],
      facingYaw: 3.45,
      fadeStart: 0.44,
      fadeEnd: 0.76
    },
    {
      id: 's-bottom',
      title: 'Wide Trousers',
      brand: 'CDGCDG',
      detail: 'Archive pleated charcoal',
      side: 'left',
      shelfX: 16,
      shelfEnd: 188,
      shelfY: 468,
      anchor: [-0.03, -0.16, 0.02],
      facingYaw: 3.30,
      fadeStart: 0.46,
      fadeEnd: 0.78
    },
    {
      id: 's-shoes',
      title: 'Leather Derbies',
      brand: 'ALDEN × EG',
      detail: 'Black calfskin',
      side: 'left',
      shelfX: 16,
      shelfEnd: 188,
      shelfY: 618,
      anchor: [0.02, -0.45, 0.03],
      facingYaw: 3.34,
      fadeStart: 0.42,
      fadeEnd: 0.74
    }
  ]
};

let active = false;
let shell;
let sheet;
let observer;
let loading;
let viewers = [];
let matrixRain = null;
const inView = new WeakMap();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function fit() {
  if (!shell || !sheet) return;
  const scale = innerWidth / PAGE_WIDTH;
  shell.style.width = Math.round(PAGE_WIDTH * scale) + 'px';
  shell.style.height = Math.round(PAGE_HEIGHT * scale) + 'px';
  sheet.style.transform = 'scale(' + scale + ')';
}

// ---------- Live Matrix Glyph Rain (Panel 1 Hero Background) ----------
function createMatrixRain(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const glyphs = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789Z:.*+-<>';
  const fontSize = 14;
  const colW = 10;
  const cols = Math.ceil(W / colW);
  const rows = H / fontSize;

  const drops = Array.from({length: cols}, (_, i) => ({
    y: -10 + ((i * 7.3) % (rows + 14)) + Math.random() * 4,
    speed: 0.34 + Math.random() * 0.56,
    bright: Math.random() > 0.32
  }));

  let rafId = 0;
  let lastTick = 0;
  let running = false;

  function stepFrame() {
    ctx.fillStyle = 'rgba(2, 9, 2, 0.085)';
    ctx.fillRect(0, 0, W, H);

    ctx.font = '700 ' + fontSize + 'px "MS Gothic", "Hiragino Sans", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    for (let i = 0; i < cols; i++) {
      const d = drops[i];
      const prevRow = Math.floor(d.y);
      d.y += d.speed;
      const row = Math.floor(d.y);

      if (row !== prevRow) {
        const x = i * colW + colW * 0.5;
        const py = row * fontSize;
        const ch = glyphs[Math.floor(Math.random() * glyphs.length)];

        // Draw vivid Matrix green body glyph right behind the lead head
        if (row > 0) {
          const prevCh = glyphs[Math.floor(Math.random() * glyphs.length)];
          ctx.fillStyle = d.bright ? '#27f256' : '#13a836';
          ctx.fillText(prevCh, x, (row - 1) * fontSize);
        }

        // Bright phosphor white-green lead glyph
        ctx.fillStyle = d.bright ? '#dcffe4' : '#6bff8f';
        ctx.fillText(ch, x, py);

        if (py > H + fontSize * 2 && Math.random() > 0.88) {
          d.y = -Math.random() * 10;
          d.speed = 0.34 + Math.random() * 0.56;
          d.bright = Math.random() > 0.28;
        }
      }
    }
  }

  // Pre-warm canvas so the Matrix wall is immediately rich on first paint
  ctx.fillStyle = '#020802';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 95; i++) stepFrame();

  function loop(now) {
    if (!running || reducedMotion.matches) {
      rafId = 0;
      return;
    }
    if (!lastTick || now - lastTick >= 42) {
      lastTick = now;
      stepFrame();
    }
    rafId = requestAnimationFrame(loop);
  }

  return {
    setActive(value) {
      const shouldRun = Boolean(value) && !reducedMotion.matches;
      if (running === shouldRun) return;
      running = shouldRun;
      if (running) {
        lastTick = 0;
        rafId = requestAnimationFrame(loop);
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }
  };
}

// ---------- 3D-Projected Fashion Callouts Overlay ----------
function createCalloutOverlay(svgEl, labelsEl, items, stageRect, theme) {
  const strokeColor = theme === 'dark' ? 'rgba(17, 17, 17, 0.85)' : 'rgba(255, 255, 255, 0.88)';
  const ringColor = theme === 'dark' ? 'rgba(17, 17, 17, 0.35)' : 'rgba(255, 255, 255, 0.42)';
  const dotColor = theme === 'dark' ? '#111111' : '#ffffff';

  const map = new Map();
  for (const item of items) {
    const line = document.createElementNS(SVG_NS, 'polyline');
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', strokeColor);
    line.setAttribute('stroke-width', '1.4');
    line.setAttribute('stroke-linecap', 'round');
    line.setAttribute('stroke-linejoin', 'round');

    const ring = document.createElementNS(SVG_NS, 'circle');
    ring.setAttribute('r', '7');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', ringColor);
    ring.setAttribute('stroke-width', '1.2');

    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('r', '3.5');
    dot.setAttribute('fill', dotColor);

    svgEl.append(line, ring, dot);

    const tag = document.createElement('div');
    tag.className = 'garment-tag' + (item.side === 'right' ? ' align-right' : '');
    if (item.side === 'right') {
      tag.style.left = item.shelfX + 'px';
      tag.style.width = (item.shelfEnd - item.shelfX) + 'px';
    } else {
      tag.style.left = item.shelfX + 'px';
      tag.style.width = (item.shelfEnd - item.shelfX) + 'px';
    }
    tag.style.top = item.shelfY + 'px';

    const row = document.createElement('div');
    row.className = 'garment-row';
    const nameSpan = document.createElement('span');
    nameSpan.textContent = item.title;
    const brandSpan = document.createElement('span');
    brandSpan.className = 'garment-brand';
    brandSpan.textContent = item.brand;
    if (item.side === 'left') row.append(brandSpan, nameSpan);
    else row.append(nameSpan, brandSpan);

    const detail = document.createElement('div');
    detail.className = 'garment-detail';
    detail.textContent = item.detail;

    tag.append(row, detail);
    labelsEl.append(tag);

    map.set(item.id, { item, line, ring, dot, tag });
  }

  return function updateProjected(projected) {
    for (const p of projected) {
      const entry = map.get(p.id);
      if (!entry) continue;
      const { item, line, ring, dot, tag } = entry;
      const ax = stageRect.left + p.nx * stageRect.width;
      const ay = stageRect.top + p.ny * stageRect.height;

      // Elbow sits on the inner edge of the label shelf (closest to the 3D subject)
      const elbowX = item.side === 'left' ? item.shelfEnd : item.shelfX;
      const outerX = item.side === 'left' ? item.shelfX : item.shelfEnd;
      const sy = item.shelfY;

      // Also fade out if the anchor crosses behind its shelf or leaves the stage
      let sideGuard = 1;
      if (item.side === 'left' && ax < elbowX + 14) {
        sideGuard = Math.max(0, (ax - (elbowX - 18)) / 32);
      } else if (item.side === 'right' && ax > elbowX - 14) {
        sideGuard = Math.max(0, ((elbowX + 18) - ax) / 32);
      }
      const inBounds = p.nx > 0.04 && p.nx < 0.96 && p.ny > 0.04 && p.ny < 0.96 ? 1 : 0;
      const alpha = Math.max(0, Math.min(1, (p.alpha ?? (p.visible ? 1 : 0)) * sideGuard * inBounds));
      const hidden = alpha <= 0.01;
      const opacity = hidden ? '0' : alpha.toFixed(3);
      const vis = hidden ? 'hidden' : 'visible';

      line.setAttribute('opacity', opacity);
      ring.setAttribute('opacity', opacity);
      dot.setAttribute('opacity', opacity);
      line.setAttribute('visibility', vis);
      ring.setAttribute('visibility', vis);
      dot.setAttribute('visibility', vis);
      tag.style.opacity = opacity;
      tag.style.visibility = vis;

      if (!hidden) {
        line.setAttribute(
          'points',
          `${ax.toFixed(1)},${ay.toFixed(1)} ${elbowX.toFixed(1)},${sy.toFixed(1)} ${outerX.toFixed(1)},${sy.toFixed(1)}`
        );
        ring.setAttribute('cx', ax.toFixed(1));
        ring.setAttribute('cy', ay.toFixed(1));
        dot.setAttribute('cx', ax.toFixed(1));
        dot.setAttribute('cy', ay.toFixed(1));
      }
    }
  };
}

function syncViewers() {
  const visible = active && !document.hidden;
  for (const item of viewers) {
    const shouldRun = visible && (inView.get(item.stage) ?? true);
    item.viewer.setActive(shouldRun);
  }
  if (matrixRain && sheet) {
    const heroStage = sheet.querySelector('.hero-scan');
    matrixRain.setActive(visible && (inView.get(heroStage) ?? true));
  }
}

function startSplats() {
  if (loading || !sheet) return;
  const heroStage = sheet.querySelector('.hero-scan');
  const heroCanvas = heroStage.querySelector('canvas');
  const secondStage = sheet.querySelector('.panel3-scan');
  const secondCanvas = secondStage.querySelector('canvas');

  const updateHeroCallouts = createCalloutOverlay(
    sheet.querySelector('.hero-callouts'),
    sheet.querySelector('.hero-callout-labels'),
    LOOK_CALLOUTS.hero,
    { left: 110, top: 80, width: 840, height: 880 },
    'light'
  );
  const updateSecondCallouts = createCalloutOverlay(
    sheet.querySelector('.second-callouts'),
    sheet.querySelector('.second-callout-labels'),
    LOOK_CALLOUTS.second,
    { left: 0, top: 8, width: 604, height: 884 },
    'dark'
  );

  loading = import('./amir-splat.js')
    .then(async module => {
      // Load Scan #1 first so Panel 1 appears immediately, then load Scan #2 cleanly.
      try {
        const heroViewer = await module.createSplatViewer(heroCanvas, {
          name: 'Amir Hero Scan',
          url: '../art/cover/antithesis.sog',
          euler: [180, 0, 0],
          scale: 0.5,
          focus: [0.03, -0.255, -0.13],
          fov: 45,
          yaw: 0.42,
          pitch: 0.14,
          radiusMultiplier: 2.75,
          spinSpeed: 0.22,
          callouts: LOOK_CALLOUTS.hero,
          onProject: updateHeroCallouts
        }, reducedMotion);
        viewers.push({name: 'hero', stage: heroStage, viewer: heroViewer});
        syncViewers();
      } catch (error) {
        console.warn('Using fallback still for Scan #1:', error);
      }

      try {
        const secondViewer = await module.createSplatViewer(secondCanvas, {
          name: 'Amir Second Scan',
          url: '../art/amir/second-shoot.sog',
          euler: [180, 0, 0],
          scale: 0.5,
          focusOffset: [0, -0.02, 0],
          fov: 44,
          yaw: 3.35,
          pitch: 0.14,
          radiusMultiplier: 3.18,
          spinSpeed: -0.22,
          callouts: LOOK_CALLOUTS.second,
          onProject: updateSecondCallouts
        }, reducedMotion);
        viewers.push({name: 'second', stage: secondStage, viewer: secondViewer});
        syncViewers();
      } catch (error) {
        console.warn('Second 3D scan could not start:', error);
        const loader = secondStage.querySelector('.scan-loader');
        if (loader) loader.textContent = '3D SCAN UNAVAILABLE';
      }
    })
    .catch(error => {
      console.warn('3D splat engine could not start:', error);
    });
}

function setupObserver() {
  if (observer || !sheet) return;
  const stages = sheet.querySelectorAll('.splat-stage');
  for (const stage of stages) inView.set(stage, stage.classList.contains('hero-scan'));
  if (typeof IntersectionObserver !== 'function') return;
  observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      inView.set(entry.target, entry.isIntersecting);
    }
    syncViewers();
  }, {root: document.body, threshold: 0.02});
  for (const stage of stages) observer.observe(stage);
}

function update() {
  const visible = active && !document.hidden;
  if (visible && !shell) {
    document.body.append(document.querySelector('template').content.cloneNode(true));
    shell = document.querySelector('.scroll-shell');
    sheet = shell.querySelector('main');
    matrixRain = createMatrixRain(sheet.querySelector('.matrix-rain'));
    sheet.querySelector('.scroll-cue').addEventListener('click', () => {
      sheet.querySelector('.p2-headline').focus({preventScroll: true});
      sheet.querySelector('.panel-wireframe').scrollIntoView({
        behavior: reducedMotion.matches ? 'instant' : 'smooth',
        block: 'start'
      });
    });
    setupObserver();
    fit();
  }
  document.body.classList.toggle('amir-open', visible);
  document.body.classList.toggle('scrollable', visible);
  if (!shell) return;
  shell.hidden = !visible;
  if (visible) {
    fit();
    startSplats();
  } else {
    document.body.scrollTop = 0;
    document.documentElement.scrollTop = 0;
    window.scrollTo(0, 0);
  }
  syncViewers();
}

window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.type !== 'reader-active') return;
  active = Boolean(event.data.active);
  update();
});

window.addEventListener('resize', fit);
document.addEventListener('visibilitychange', update);
reducedMotion.addEventListener?.('change', syncViewers);

if (window === parent) {
  active = true;
  update();
}
