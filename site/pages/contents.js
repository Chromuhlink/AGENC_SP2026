'use strict';

const SVG_NS = 'http://www.w3.org/2000/svg';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Node definitions in 1032 × 1376 Figma coordinates.
// (bx, by) is the node's top-left rest position; (ax, ay) is its line-anchor offset inside the node.
const NODE_SPECS = [
  { id: 'lifestyle',   bx: 398, by: 264, ax: 94,  ay: 34,  ampX: 18, ampY: 13, sx: 0.52, sy: 0.41, px: 0.2, py: 1.1 },
  { id: 'music',       bx: 760, by: 394, ax: 64,  ay: 32,  ampX: 20, ampY: 16, sx: 0.46, sy: 0.58, px: 1.8, py: 0.4 },
  { id: 'culture',     bx: 324, by: 664, ax: 74,  ay: 26,  ampX: 16, ampY: 15, sx: 0.44, sy: 0.53, px: 3.1, py: 2.3 },
  { id: 'amir',        bx: 612, by: 26,  ax: 68,  ay: 224, ampX: 15, ampY: 11, sx: 0.38, sy: 0.49, px: 4.2, py: 0.8 },
  { id: 'headbangers', bx: 254, by: 787, ax: 184, ay: 18,  ampX: 16, ampY: 12, sx: 0.41, sy: 0.36, px: 2.4, py: 3.5 },
  { id: 'andboth',     bx: 541, by: 832, ax: 94,  ay: 4,   ampX: 18, ampY: 11, sx: 0.49, sy: 0.42, px: 5.1, py: 1.9 },
  { id: 'gas',         bx: 632, by: 1024, ax: 108, ay: 68,  ampX: 15, ampY: 10, sx: 0.36, sy: 0.47, px: 0.9, py: 4.4 }
];

// Colored connecting threads matching Figma Layout V3 (yellow, blue, red).
const EDGES = [
  { from: 'lifestyle', to: 'headbangers', color: '#f2e205', width: 3.4 },
  { from: 'lifestyle', to: 'gas',         color: '#f2e205', width: 3.4 },
  { from: 'culture',   to: 'amir',        color: '#1144e8', width: 3.4 },
  { from: 'culture',   to: 'andboth',     color: '#1144e8', width: 3.4 },
  { from: 'culture',   to: 'lifestyle',   color: '#1144e8', width: 3.0 },
  { from: 'music',     to: 'headbangers', color: '#ff1818', width: 3.4 },
  // Cross-thread pinning MUSIC onto the moving blue Culture <-> Amir bridge
  { from: 'music',     to: { lerp: ['culture', 'amir', 0.56] }, color: '#ff1818', width: 3.4 }
];

let active = false;
let mainEl;
let svgEl;
let rafId = 0;
let lastTime = 0;
let elapsed = 0;
let hoveredId = null;
let dragState = null;
let pointer = { x: 516, y: 688, inside: false };
let nodes = [];
let edgeEls = [];

function fit() {
  if (mainEl) {
    mainEl.style.transform = 'scale(' + Math.min(innerWidth / 1032, innerHeight / 1376) + ')';
  }
}

function getEndpoint(ref, byId) {
  if (typeof ref === 'string') {
    const n = byId.get(ref);
    return { x: n.x + n.ax, y: n.y + n.ay };
  }
  const [aId, bId, t] = ref.lerp;
  const a = byId.get(aId);
  const b = byId.get(bId);
  const ax = a.x + a.ax;
  const ay = a.y + a.ay;
  const bx = b.x + b.ax;
  const by = b.y + b.ay;
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t };
}

function edgeTouches(edge, id) {
  if (!id) return false;
  if (edge.from === id || edge.to === id) return true;
  if (typeof edge.to === 'object' && edge.to.lerp.includes(id)) return true;
  return false;
}

function updateHighlights() {
  for (const item of edgeEls) {
    const match = edgeTouches(item.edge, hoveredId);
    item.line.classList.toggle('active', Boolean(hoveredId && match));
    item.line.classList.toggle('dimmed', Boolean(hoveredId && !match));
    if (item.joint) item.joint.setAttribute('r', hoveredId && match ? '5.5' : '4');
  }
  for (const n of nodes) {
    const connected = hoveredId && (n.id === hoveredId || EDGES.some(e => edgeTouches(e, hoveredId) && edgeTouches(e, n.id)));
    n.el.classList.toggle('is-active', Boolean(connected));
  }
}

function step(dt) {
  const animate = !reducedMotion.matches;
  if (animate) elapsed += dt;

  const byId = new Map();
  for (const n of nodes) {
    const driftX = animate ? Math.sin(elapsed * n.sx + n.px) * n.ampX + Math.cos(elapsed * n.sy * 0.6 + n.py) * 4 : 0;
    const driftY = animate ? Math.cos(elapsed * n.sy + n.py) * n.ampY + Math.sin(elapsed * n.sx * 0.7 + n.px) * 4 : 0;

    // Subtle pointer web-tension nudge when hovering inside the frame
    let pushX = 0;
    let pushY = 0;
    if (animate && pointer.inside && dragState?.node !== n) {
      const cx = n.bx + n.ax;
      const cy = n.by + n.ay;
      const dx = cx - pointer.x;
      const dy = cy - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < 240) {
        const pull = (1 - dist / 240) * 14;
        pushX = (dx / dist) * pull;
        pushY = (dy / dist) * pull;
      }
    }

    if (dragState?.node === n) {
      n.ox += (dragState.ox - n.ox) * Math.min(1, dt * 18);
      n.oy += (dragState.oy - n.oy) * Math.min(1, dt * 18);
    } else {
      // Smooth elastic spring return after dragging
      n.ox += (0 - n.ox) * Math.min(1, dt * 6);
      n.oy += (0 - n.oy) * Math.min(1, dt * 6);
    }

    const targetX = n.bx + driftX + pushX + n.ox;
    const targetY = n.by + driftY + pushY + n.oy;
    if (n.x == null) {
      n.x = targetX;
      n.y = targetY;
    } else {
      const follow = animate ? Math.min(1, dt * 8) : 1;
      n.x += (targetX - n.x) * follow;
      n.y += (targetY - n.y) * follow;
    }

    n.el.style.transform = `translate3d(${n.x.toFixed(2)}px, ${n.y.toFixed(2)}px, 0)`;
    byId.set(n.id, n);
  }

  for (const item of edgeEls) {
    const p1 = getEndpoint(item.edge.from, byId);
    const p2 = getEndpoint(item.edge.to, byId);
    item.line.setAttribute('x1', p1.x.toFixed(1));
    item.line.setAttribute('y1', p1.y.toFixed(1));
    item.line.setAttribute('x2', p2.x.toFixed(1));
    item.line.setAttribute('y2', p2.y.toFixed(1));
    if (item.joint) {
      item.joint.setAttribute('cx', p2.x.toFixed(1));
      item.joint.setAttribute('cy', p2.y.toFixed(1));
    }
  }
}

function tick(now) {
  if (!active || document.hidden) {
    rafId = 0;
    return;
  }
  const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
  lastTime = now;
  step(dt);
  rafId = requestAnimationFrame(tick);
}

function startLoop() {
  if (rafId || !mainEl) return;
  lastTime = 0;
  step(0);
  if (!reducedMotion.matches) {
    rafId = requestAnimationFrame(tick);
  }
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  dragState = null;
  hoveredId = null;
  pointer.inside = false;
  updateHighlights();
}

function mount() {
  document.body.append(document.querySelector('template').content.cloneNode(true));
  mainEl = document.querySelector('main');
  svgEl = mainEl.querySelector('.web-lines');

  nodes = NODE_SPECS.map(spec => {
    const el = mainEl.querySelector(`[data-node="${spec.id}"]`);
    const node = { ...spec, el, x: null, y: null, ox: 0, oy: 0 };

    el.addEventListener('pointerenter', () => {
      hoveredId = node.id;
      updateHighlights();
    });
    el.addEventListener('pointerleave', () => {
      if (hoveredId === node.id) {
        hoveredId = null;
        updateHighlights();
      }
    });
    el.addEventListener('focus', () => {
      hoveredId = node.id;
      updateHighlights();
    });
    el.addEventListener('blur', () => {
      if (hoveredId === node.id) {
        hoveredId = null;
        updateHighlights();
      }
    });

    // Category hubs can be dragged like a springy web
    if (el.classList.contains('hub-node')) {
      el.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        el.setPointerCapture(event.pointerId);
        const scale = Math.min(innerWidth / 1032, innerHeight / 1376) || 1;
        dragState = {
          node,
          startX: event.clientX,
          startY: event.clientY,
          baseOx: node.ox,
          baseOy: node.oy,
          ox: node.ox,
          oy: node.oy,
          scale
        };
      });
      el.addEventListener('pointermove', event => {
        if (!dragState || dragState.node !== node || !el.hasPointerCapture(event.pointerId)) return;
        dragState.ox = Math.max(-90, Math.min(90, dragState.baseOx + (event.clientX - dragState.startX) / dragState.scale));
        dragState.oy = Math.max(-90, Math.min(90, dragState.baseOy + (event.clientY - dragState.startY) / dragState.scale));
        if (reducedMotion.matches) step(0.016);
      });
      el.addEventListener('lostpointercapture', () => {
        if (dragState?.node === node) dragState = null;
      });
    }

    return node;
  });

  edgeEls = EDGES.map(edge => {
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('class', 'web-line');
    line.setAttribute('stroke', edge.color);
    line.setAttribute('stroke-width', String(edge.width));
    svgEl.append(line);

    let joint = null;
    if (typeof edge.to === 'object') {
      joint = document.createElementNS(SVG_NS, 'circle');
      joint.setAttribute('class', 'web-joint');
      joint.setAttribute('r', '4');
      joint.setAttribute('fill', edge.color);
      svgEl.append(joint);
    }
    return { edge, line, joint };
  });

  mainEl.addEventListener('pointermove', event => {
    const rect = mainEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((event.clientX - rect.left) / rect.width) * 1032;
    pointer.y = ((event.clientY - rect.top) / rect.height) * 1376;
    pointer.inside = true;
  });
  mainEl.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });

  fit();
  step(0);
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
  }
}

window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.type !== 'reader-active') return;
  active = Boolean(event.data.active);
  update();
});

window.addEventListener('resize', fit);
document.addEventListener('visibilitychange', update);
reducedMotion.addEventListener?.('change', () => {
  if (!mainEl) return;
  stopLoop();
  if (active && !document.hidden) startLoop();
});

if (window === parent) {
  active = true;
  update();
}
