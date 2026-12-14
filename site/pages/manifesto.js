'use strict';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const poster = document.querySelector('.art');
let active = window === parent;
let page, loading, frame, drift, drag;
let scale = 1;
let objects, copy, lines;
const spans = [];

// Unrotated size, angle, then the range for each cutout’s visible top-left
// corner. Keep the middle clear, with the same edge crops as Layout V3.
const artwork = [
  [254, 305, 0, -58, -20, 318, 444],
  [590, 393.69, 0, 780, 835, 393, 546],
  [287, 179.37, 45, -164, -107, 815, 978],
  [137.73, 184.84, -30, 850, 890, 836, 978],
  [144, 148, 0, 833, 875, 1156, 1195]
];
const lift = 7;

// Scan each rotated cutout once. Transparent margins should neither block the
// type nor intercept a drag on a neighboring image.
function cutout(button, [w, h, angle, ...bounds]) {
  const img = button.querySelector('img');
  const canvas = document.createElement('canvas');
  const mid = Math.ceil(Math.hypot(w, h) / 2);
  const size = mid * 2;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.translate(mid, mid);
  ctx.rotate(angle * Math.PI / 180);
  if (button.classList.contains('globe')) {
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.clip();
  }
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  const alpha = ctx.getImageData(0, 0, size, size).data;
  const rows = [];
  let left = size, right = 0, top = size, bottom = 0;
  for (let y = 0; y < size; y++) {
    let lo = size, hi = 0;
    for (let x = 0; x < size; x++) {
      if (alpha[(y * size + x) * 4 + 3] < 28) continue;
      lo = Math.min(lo, x);
      hi = x + 1;
    }
    if (hi === 0) continue;
    rows[y] = [lo, hi];
    top = Math.min(top, y);
    bottom = y + 1;
    left = Math.min(left, lo);
    right = Math.max(right, hi);
  }
  const width = right - left, height = bottom - top;
  Object.assign(button.style, {width: width + 'px', height: height + 'px'});
  Object.assign(img.style, {
    left: mid - left - w / 2 + 'px', top: mid - top - h / 2 + 'px',
    width: w + 'px', height: h + 'px', transform: 'rotate(' + angle + 'deg)'
  });
  const item = {button, bounds, width, height, rows: rows.slice(top, bottom), left};
  button.addEventListener('pointerdown', event => grab(event, item));
  button.addEventListener('click', event => {
    if (event.detail && item.moved) return;
    button.setAttribute('aria-pressed', String(!paused(item)));
    if (drift?.effect.target === button) stopDrift();
    if (!drift) startDrift();
  });
  button.addEventListener('keydown', event => {
    if (!event.shiftKey || !event.key.startsWith('Arrow')) return;
    event.preventDefault();
    const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
    const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
    move(item, item.x + dx * 24, item.y + dy * 24);
    schedule();
  });
  return item;
}

// Subtract the occupied intervals from a line, retaining both sides of an image.
function slots(y, height, margin) {
  const blocks = [];
  for (const item of objects) {
    const start = Math.max(0, Math.floor(y - item.y - 3));
    const end = Math.min(item.height, Math.ceil(y + height - item.y + 3 + lift));
    if (start >= end) continue;
    let lo = Infinity, hi = -Infinity;
    for (let i = start; i < end; i++) {
      const row = item.rows[i];
      if (!row) continue;
      lo = Math.min(lo, row[0]);
      hi = Math.max(hi, row[1]);
    }
    if (hi > lo) blocks.push([item.x + lo - item.left - 11, item.x + hi - item.left + 11]);
  }
  const result = [];
  let x = 124 - margin;
  const endX = 870 + margin;
  for (const [left, right] of blocks.sort((a, b) => a[0] - b[0])) {
    if (left > endX) break;
    if (left - x >= 110) result.push([x, left - x]);
    x = Math.max(x, right);
  }
  if (endX - x >= 110) result.push([x, endX - x]);
  return result;
}

function measure(article) {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = '100px Areal';
  const paragraphs = Array.from(article.children, p => p.textContent.split(' ').map(word =>
    ({word, width: ctx.measureText(word).width / 100})));
  return {paragraphs, space: ctx.measureText(' ').width / 100};
}

// Reuse measured words. A crowded arrangement may need a slightly smaller
// setting to keep the entire last paragraph above the progress strip.
function compose(size, margin) {
  const result = [];
  const height = size + 2;
  const space = copy.space * size;
  let y = 334;
  for (const paragraph of copy.paragraphs) {
    let index = 0;
    while (index < paragraph.length) {
      if (y + height > 1340) return null;
      for (const [x, width] of slots(y, height, margin)) {
        const start = index;
        let used = 0;
        while (index < paragraph.length) {
          const next = used + (index > start ? space : 0) + paragraph[index].width * size;
          if (next > width - 1) break;
          used = next;
          index++;
        }
        if (index === start) continue;
        const gaps = index - start - 1;
        const extra = gaps && index < paragraph.length ? Math.min((width - used - 1) / gaps, space * 1.45) : 0;
        result.push({x, y, extra, text: paragraph.slice(start, index).map(t => t.word).join(' ')});
        if (index === paragraph.length) break;
      }
      y += height;
    }
    y += size * .75;
  }
  return result;
}

function render() {
  for (const item of objects) {
    item.button.style.transform = 'translate(' + item.x + 'px,' + item.y + 'px)';
  }
  // Keep the column fixed unless several images are dragged over the copy.
  let size = 26;
  let layout = compose(size, 0) ?? compose(size, 84);
  while (!layout && size > 16) layout = compose(--size, 84);
  lines.style.fontSize = size + 'px';
  lines.style.lineHeight = size + 2 + 'px';
  layout.forEach(({x, y, extra, text}, i) => {
    const span = spans[i] ??= lines.appendChild(document.createElement('span'));
    span.hidden = false;
    if (span.textContent !== text) span.textContent = text;
    span.style.left = x.toFixed(1) + 'px';
    span.style.top = y + 'px';
    span.style.wordSpacing = extra.toFixed(2) + 'px';
  });
  for (let i = layout.length; i < spans.length; i++) spans[i].hidden = true;
}

function paused(item) {
  return item.button.getAttribute('aria-pressed') === 'true';
}

function move(item, x, y) {
  const limitX = 1032 - item.width, limitY = 1346 - item.height;
  // A partially cropped image should follow the pointer without jumping inward.
  item.x = Math.max(Math.min(0, item.x), Math.min(Math.max(limitX, item.x), x));
  item.y = Math.max(310 + lift, Math.min(limitY, y));
}

function schedule() {
  if (!page || page.hidden || frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    render();
  });
}

// Animate only the visual offset. Text is set once on entry, and reflows
// only when the reader deliberately repositions an image.
function startDrift(last) {
  if (!page || page.hidden || drag || drift) return;
  const available = objects.filter(item => !paused(item));
  if (!available.length) return;
  const choices = available.length > 1 ? available.filter(item => item !== last) : available;
  const item = choices[Math.floor(Math.random() * choices.length)];
  drift = item.button.animate([
    {translate: '0 0', easing: 'ease-in-out'},
    {translate: '0 -' + lift + 'px', easing: 'ease-in-out'},
    {translate: '0 0'}
  ], {delay: 1800, duration: 8800});
  drift.onfinish = () => {
    drift = null;
    startDrift(item);
  };
}

function stopDrift() {
  if (!drift) return;
  drift.onfinish = null;
  drift.cancel();
  drift = null;
}

function arrange() {
  for (const item of objects) {
    const [x0, x1, y0, y1] = item.bounds;
    item.x = Math.round(x0 + Math.random() * (x1 - x0));
    item.y = Math.round(y0 + Math.random() * (y1 - y0));
    item.button.setAttribute('aria-pressed', String(reduced.matches));
  }
}

function grab(event, item) {
  if (drag || event.button !== 0 || !event.isPrimary) return;
  drift?.pause();
  item.moved = false;
  item.button.setPointerCapture(event.pointerId);
  drag = {item, id: event.pointerId, x: event.clientX, y: event.clientY, left: item.x, top: item.y};
}

window.addEventListener('pointermove', event => {
  if (event.pointerId !== drag?.id) return;
  const {item, x, y, left, top} = drag;
  const dx = (event.clientX - x) / scale, dy = (event.clientY - y) / scale;
  if (!item.moved && Math.hypot(dx, dy) < 5) return;
  item.moved = true;
  move(item, left + dx, top + dy);
  schedule();
});
window.addEventListener('lostpointercapture', event => {
  if (event.pointerId !== drag?.id) return;
  drag = null;
  if (drift) drift.play();
  else startDrift();
});

function fit() {
  scale = Math.min(innerWidth / 1032, innerHeight / 1376);
  if (page) page.style.transform = 'scale(' + scale + ')';
}

// Layout V3 links a page drag to Contents. Keep object drags local.
function enableSwipe(main) {
  let start;
  main.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
    start = {id: event.pointerId, x: event.clientX, y: event.clientY};
    main.setPointerCapture(event.pointerId);
  });
  main.addEventListener('pointerup', event => {
    if (event.pointerId !== start?.id) return;
    const dx = start.x - event.clientX;
    const dy = start.y - event.clientY;
    if (dx < 100 * scale || dx < Math.abs(dy) * 1.5) return;
    if (window === parent) location.href = 'contents.html';
    else parent.postMessage({type: 'reader-link', id: 'contents'}, '*');
  });
  main.addEventListener('lostpointercapture', () => { start = null; });
}

async function mount() {
  const main = document.querySelector('template').content.firstElementChild;
  document.body.appendChild(main);
  await Promise.all([document.fonts.load('26px Areal'), ...Array.from(main.querySelectorAll('img'), img => img.decode())]);
  copy = measure(main.querySelector('article'));
  lines = main.querySelector('.lines');
  objects = Array.from(main.querySelectorAll('button'), (button, i) => cutout(button, artwork[i]));
  arrange();
  enableSwipe(main);
  page = main;
  fit();
  update();
}

function update() {
  const visible = active && !document.hidden;
  if (!page) {
    if (visible && !loading) loading = mount().catch(error => console.warn('Using the Manifesto still.', error));
    return;
  }
  if (visible === !page.hidden) return;
  page.hidden = !visible;
  poster.hidden = visible;
  if (!visible) {
    stopDrift();
    cancelAnimationFrame(frame);
    frame = 0;
    drag = null;
    return;
  }
  render();
  startDrift();
}

window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.type !== 'reader-active') return;
  if (event.data.active && !active && objects) arrange();
  active = event.data.active;
  update();
});
reduced.addEventListener('change', () => {
  stopDrift();
  for (const item of objects ?? []) item.button.setAttribute('aria-pressed', String(reduced.matches));
  startDrift();
});
window.addEventListener('resize', fit);
document.addEventListener('visibilitychange', update);
update();
