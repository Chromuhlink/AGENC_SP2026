'use strict';

// Figma Music Hardware (1138:4) & Layout V3 Section 7 (1681:505).
// Menu & detail image boxes are relative to screen (270, 270) / preview (533, 270) / detail-art (270, 300).
const HEADPHONES = [
  {
    name: 'NOTHING 1-A',
    src: '../art/headbangers/nothing.webp',
    copy: 'Forem ipsum dolor sit amet, consectetur adipiscing elit. Nunc vulputate libero et velit interdum, ac aliquet odio mattis.',
    menu: {left: -67, top: 8, width: 382, height: 382},
    detail: {left: 12, top: 48, width: 234, height: 234}
  },
  {
    name: 'Sony WH-1000XM6',
    src: '../art/headbangers/sony.webp',
    copy: 'Forem ipsum dolor sit amet, consectetur adipiscing elit. Nunc vulputate libero et velit interdum, ac aliquet odio mattis.',
    menu: {left: -55, top: 28, width: 360, height: 315},
    detail: {left: 10, top: 63, width: 237, height: 208}
  },
  {
    name: 'AirPods Max',
    src: '../art/headbangers/airpods.webp',
    copy: 'Forem ipsum dolor sit amet, consectetur adipiscing elit. Nunc vulputate libero et velit interdum, ac aliquet odio mattis.',
    menu: {left: -23, top: 60, width: 278, height: 278},
    detail: {left: 22, top: 63, width: 218, height: 218}
  },
  {
    name: 'Beats 360',
    src: '../art/headbangers/beats.webp',
    copy: 'Forem ipsum dolor sit amet, consectetur adipiscing elit. Nunc vulputate libero et velit interdum, ac aliquet odio mattis.',
    menu: {left: -64, top: 6, width: 378, height: 378},
    detail: {left: 10, top: 30, width: 272, height: 272}
  },
  {
    name: 'MDR-3R USB-C',
    src: '../art/headbangers/mdr.webp',
    copy: 'Forem ipsum dolor sit amet, consectetur adipiscing elit. Nunc vulputate libero et velit interdum, ac aliquet odio mattis.',
    menu: {left: -91, top: 16, width: 428, height: 374},
    detail: {left: -30, top: 30, width: 346, height: 302}
  }
];

const ROW_STEP = 33;
const INITIAL_PROGRESS = 106 / 391; // Exact Figma progress bar position (1651:380)
const WHEEL_STEP_RAD = 0.44;
const SCROLL_STEP_PX = 36;

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const poster = document.querySelector('.art');

let active = window === parent;
let page, loading;
let scale = 1;
let selected = 0;
let view = 'menu';
let playing = true;
let progress = INITIAL_PROGRESS;
let rafId = 0;
let lastTick = 0;
let introAnimations = [];
let pressTimer = 0;

let ui = null;

function fit() {
  scale = Math.min(innerWidth / 1032, innerHeight / 1376);
  if (page) page.style.transform = 'scale(' + scale + ')';
}

function wrapIndex(index) {
  return (index + HEADPHONES.length) % HEADPHONES.length;
}

function renderProgress() {
  if (!ui) return;
  const pct = Math.max(0, Math.min(1, progress));
  ui.scrubberFill.style.width = (pct * 100).toFixed(2) + '%';
  ui.scrubber.setAttribute('aria-valuenow', String(Math.round(pct * 100)));
}

function renderState() {
  if (!ui) return;
  const item = HEADPHONES[selected];
  const isDetail = view === 'detail';

  ui.screen.classList.toggle('is-detail', isDetail);
  ui.menuPane.inert = isDetail;
  ui.detailPane.inert = !isDetail;

  ui.highlight.style.transform = 'translateY(' + (selected * ROW_STEP) + 'px)';
  ui.menuItems.forEach((btn, i) => {
    const on = i === selected;
    btn.classList.toggle('is-selected', on);
    btn.setAttribute('aria-selected', String(on));
  });
  ui.previewImgs.forEach((img, i) => img.classList.toggle('is-active', i === selected));
  ui.detailImgs.forEach((img, i) => img.classList.toggle('is-active', i === selected));

  ui.detailTitle.textContent = item.name;
  ui.detailCopy.textContent = item.copy;
  ui.centerBtn.setAttribute('aria-label', isDetail ? (playing ? 'Pause playback' : 'Resume playback') : 'Select ' + item.name);
  ui.menuBtn.setAttribute('aria-label', isDetail ? 'Back to headphones list' : 'Scroll up');
  ui.playBtn.setAttribute('aria-label', isDetail ? (playing ? 'Pause playback' : 'Resume playback') : 'Scroll down');
  renderProgress();
  syncPlaybackLoop();
}

function selectIndex(index) {
  const next = wrapIndex(index);
  if (next === selected) return;
  const keepMenuFocus = ui && document.activeElement?.classList?.contains('menu-item');
  selected = next;
  if (view === 'detail') progress = INITIAL_PROGRESS;
  renderState();
  if (keepMenuFocus && view === 'menu') ui.menuItems[selected].focus({preventScroll: true});
}

function stepIndex(delta) {
  selectIndex(selected + delta);
}

function openDetail() {
  if (view === 'detail') return;
  view = 'detail';
  progress = INITIAL_PROGRESS;
  playing = !reduced.matches;
  renderState();
}

function openMenu() {
  if (view === 'menu') return;
  view = 'menu';
  renderState();
}

function togglePlay() {
  playing = !playing;
  renderState();
}

function flashButton(button) {
  if (!button) return;
  button.classList.add('is-pressed');
  clearTimeout(pressTimer);
  pressTimer = setTimeout(() => button.classList.remove('is-pressed'), 130);
}

function handleAction(action) {
  if (action === 'select') {
    flashButton(ui.centerBtn);
    if (view === 'menu') openDetail();
    else togglePlay();
  } else if (action === 'menu') {
    flashButton(ui.menuBtn);
    if (view === 'detail') openMenu();
    else stepIndex(-1);
  } else if (action === 'play') {
    flashButton(ui.playBtn);
    if (view === 'menu') stepIndex(1);
    else togglePlay();
  } else if (action === 'prev') {
    flashButton(ui.prevBtn);
    stepIndex(-1);
  } else if (action === 'next') {
    flashButton(ui.nextBtn);
    stepIndex(1);
  }
}

function stopPlaybackLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

function tickPlayback(now) {
  if (!active || document.hidden || view !== 'detail' || !playing || reduced.matches) {
    rafId = 0;
    return;
  }
  const dt = Math.min(0.1, (now - lastTick) / 1000);
  lastTick = now;
  progress = (progress + dt / 24) % 1;
  renderProgress();
  rafId = requestAnimationFrame(tickPlayback);
}

function syncPlaybackLoop() {
  const shouldRun = Boolean(active && !document.hidden && page && !page.hidden && view === 'detail' && playing && !reduced.matches);
  if (shouldRun && !rafId) {
    lastTick = performance.now();
    rafId = requestAnimationFrame(tickPlayback);
  } else if (!shouldRun) {
    stopPlaybackLoop();
  }
}

function cancelIntro() {
  for (const anim of introAnimations) anim.cancel();
  introAnimations = [];
}

function showCordFinal() {
  if (!ui) return;
  cancelIntro();
  ui.cordPlug.style.transform = '';
  ui.cordPath.style.strokeDasharray = '';
  ui.cordPath.style.strokeDashoffset = '';
  ui.wordmarkMask.style.transform = '';
}

// Grow the white headphone cord from the iPod plug up into the H of HEADBANGERS,
// then sweep the wordmark out from the wire connection.
function playCordIntro() {
  if (!ui) return;
  cancelIntro();
  if (reduced.matches) {
    showCordFinal();
    return;
  }

  const length = ui.cordPath.getTotalLength();
  ui.cordPath.style.strokeDasharray = String(length);
  ui.cordPath.style.strokeDashoffset = String(length);

  const plugAnim = ui.cordPlug.animate(
    [
      {transform: 'scaleY(0)', opacity: 0},
      {transform: 'scaleY(1)', opacity: 1}
    ],
    {duration: 180, easing: 'cubic-bezier(0.2, 0.85, 0.35, 1)', fill: 'both'}
  );

  const wireAnim = ui.cordPath.animate(
    [
      {strokeDashoffset: length},
      {strokeDashoffset: 0}
    ],
    {delay: 110, duration: 1120, easing: 'cubic-bezier(0.24, 0.72, 0.24, 1)', fill: 'both'}
  );

  const titleAnim = ui.wordmarkMask.animate(
    [
      {transform: 'scaleX(0)'},
      {transform: 'scaleX(1)'}
    ],
    {delay: 1140, duration: 420, easing: 'cubic-bezier(0.18, 0.85, 0.3, 1)', fill: 'both'}
  );

  introAnimations = [plugAnim, wireAnim, titleAnim];
  titleAnim.onfinish = () => {
    if (introAnimations.includes(titleAnim)) showCordFinal();
  };
}

function setupWheel(wheel) {
  let drag = null;

  function wheelCenter() {
    const rect = wheel.getBoundingClientRect();
    return {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      radius: rect.width / 2
    };
  }

  function angleAt(event, center) {
    return Math.atan2(event.clientY - center.cy, event.clientX - center.cx);
  }

  function quadrantAction(angle) {
    if (angle >= -Math.PI * 0.75 && angle < -Math.PI * 0.25) return 'menu';
    if (angle >= Math.PI * 0.25 && angle < Math.PI * 0.75) return 'play';
    if (angle >= -Math.PI * 0.25 && angle < Math.PI * 0.25) return 'next';
    return 'prev';
  }

  wheel.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    if (event.target.closest('.wheel-center')) return;
    const center = wheelCenter();
    const dist = Math.hypot(event.clientX - center.cx, event.clientY - center.cy);
    if (dist > center.radius || dist < center.radius * 0.34) return;

    event.preventDefault();
    wheel.setPointerCapture(event.pointerId);
    const angle = angleAt(event, center);
    drag = {
      id: event.pointerId,
      center,
      startAngle: angle,
      lastAngle: angle,
      accum: 0,
      moved: false
    };
  });

  wheel.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const angle = angleAt(event, drag.center);
    let delta = angle - drag.lastAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    drag.lastAngle = angle;
    drag.accum += delta;

    if (!drag.moved && Math.abs(drag.accum) > 0.16) {
      drag.moved = true;
      wheel.classList.add('is-dragging');
    }

    while (drag.accum >= WHEEL_STEP_RAD) {
      drag.accum -= WHEEL_STEP_RAD;
      if (view === 'menu') stepIndex(1);
      else {
        progress = Math.min(1, progress + 0.06);
        renderProgress();
      }
    }
    while (drag.accum <= -WHEEL_STEP_RAD) {
      drag.accum += WHEEL_STEP_RAD;
      if (view === 'menu') stepIndex(-1);
      else {
        progress = Math.max(0, progress - 0.06);
        renderProgress();
      }
    }
  });

  function endDrag(event, cancelled) {
    if (!drag || event.pointerId !== drag.id) return;
    const finished = drag;
    drag = null;
    wheel.classList.remove('is-dragging');
    if (!cancelled && !finished.moved) {
      handleAction(quadrantAction(finished.startAngle));
    }
  }

  wheel.addEventListener('pointerup', event => endDrag(event, false));
  wheel.addEventListener('pointercancel', event => endDrag(event, true));
  wheel.addEventListener('lostpointercapture', event => endDrag(event, true));

  // Keyboard / assistive activation on the explicit wheel buttons.
  wheel.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    // Outer ring pointer clicks are already handled via pointerup above; allow center + keyboard clicks.
    if (button !== ui.centerBtn && event.detail !== 0) return;
    handleAction(button.dataset.action);
  });
}

function setupScrubber(scrubber) {
  let scrubbing = null;

  function setFromPointer(clientX) {
    const rect = scrubber.getBoundingClientRect();
    progress = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    renderProgress();
  }

  scrubber.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    scrubber.setPointerCapture(event.pointerId);
    scrubbing = event.pointerId;
    setFromPointer(event.clientX);
  });

  scrubber.addEventListener('pointermove', event => {
    if (event.pointerId !== scrubbing) return;
    setFromPointer(event.clientX);
  });

  function stopScrub(event) {
    if (event.pointerId !== scrubbing) return;
    scrubbing = null;
  }

  scrubber.addEventListener('pointerup', stopScrub);
  scrubber.addEventListener('pointercancel', stopScrub);
  scrubber.addEventListener('lostpointercapture', stopScrub);
}

// Layout V3 links a background drag on Section 7 to AND/BOTH Studios (1651:2). Keep iPod interactions local.
function enableSwipe(main) {
  let start = null;
  main.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    if (event.target.closest('.screen, .wheel, button')) return;
    start = {id: event.pointerId, x: event.clientX, y: event.clientY};
    main.setPointerCapture(event.pointerId);
  });
  main.addEventListener('pointerup', event => {
    if (event.pointerId !== start?.id) return;
    const dx = start.x - event.clientX;
    const dy = start.y - event.clientY;
    start = null;
    if (dx < 100 * scale || dx < Math.abs(dy) * 1.5) return;
    if (window === parent) location.href = 'andboth.html';
    else parent.postMessage({type: 'reader-link', id: 'andboth'}, '*');
  });
  main.addEventListener('lostpointercapture', () => { start = null; });
}

async function mount() {
  const main = document.querySelector('template').content.firstElementChild.cloneNode(true);
  const menuList = main.querySelector('.menu-list');
  const previewPane = main.querySelector('.preview-pane');
  const detailArt = main.querySelector('.detail-art');

  const menuItems = [];
  const previewImgs = [];
  const detailImgs = [];

  HEADPHONES.forEach((item, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'menu-item';
    button.setAttribute('role', 'option');
    button.textContent = item.name;
    button.style.top = (index * ROW_STEP) + 'px';
    button.addEventListener('click', () => {
      if (selected === index) openDetail();
      else selectIndex(index);
    });
    button.addEventListener('dblclick', () => {
      selectIndex(index);
      openDetail();
    });
    menuList.appendChild(button);
    menuItems.push(button);

    const pImg = document.createElement('img');
    pImg.className = 'preview-img';
    pImg.src = item.src;
    pImg.alt = '';
    Object.assign(pImg.style, {
      left: item.menu.left + 'px',
      top: item.menu.top + 'px',
      width: item.menu.width + 'px',
      height: item.menu.height + 'px'
    });
    previewPane.appendChild(pImg);
    previewImgs.push(pImg);

    const dImg = document.createElement('img');
    dImg.className = 'detail-img';
    dImg.src = item.src;
    dImg.alt = item.name;
    Object.assign(dImg.style, {
      left: item.detail.left + 'px',
      top: item.detail.top + 'px',
      width: item.detail.width + 'px',
      height: item.detail.height + 'px'
    });
    detailArt.appendChild(dImg);
    detailImgs.push(dImg);
  });

  document.body.appendChild(main);

  // Decode all visible and headphone assets before revealing the interactive layer.
  await Promise.all(
    Array.from(main.querySelectorAll('img'), img => img.decode().catch(() => {}))
  );

  ui = {
    screen: main.querySelector('.screen'),
    menuPane: main.querySelector('.screen-menu'),
    detailPane: main.querySelector('.screen-detail'),
    highlight: main.querySelector('.menu-highlight'),
    menuItems,
    previewImgs,
    detailImgs,
    detailTitle: main.querySelector('.detail-title'),
    detailCopy: main.querySelector('.detail-copy'),
    scrubber: main.querySelector('.scrubber'),
    scrubberFill: main.querySelector('.scrubber-fill'),
    wheel: main.querySelector('.wheel'),
    menuBtn: main.querySelector('.wheel-menu'),
    prevBtn: main.querySelector('.wheel-prev'),
    nextBtn: main.querySelector('.wheel-next'),
    playBtn: main.querySelector('.wheel-play'),
    centerBtn: main.querySelector('.wheel-center'),
    cordPlug: main.querySelector('.cord-plug'),
    cordPath: main.querySelector('.cord-path'),
    wordmarkMask: main.querySelector('.wordmark-mask')
  };

  previewPane.addEventListener('click', openDetail);
  main.querySelector('.screen-bar-back').addEventListener('click', openMenu);

  // Mouse wheel / trackpad scroll over the iPod scrolls the menu smoothly.
  let scrollAccum = 0;
  main.querySelector('.ipod').addEventListener('wheel', event => {
    event.preventDefault();
    scrollAccum += event.deltaY;
    while (scrollAccum >= SCROLL_STEP_PX) {
      scrollAccum -= SCROLL_STEP_PX;
      if (view === 'menu') stepIndex(1);
      else {
        progress = Math.min(1, progress + 0.05);
        renderProgress();
      }
    }
    while (scrollAccum <= -SCROLL_STEP_PX) {
      scrollAccum += SCROLL_STEP_PX;
      if (view === 'menu') stepIndex(-1);
      else {
        progress = Math.max(0, progress - 0.05);
        renderProgress();
      }
    }
  }, {passive: false});

  setupWheel(ui.wheel);
  setupScrubber(ui.scrubber);
  enableSwipe(main);

  page = main;
  fit();
  update();
}

function update() {
  const visible = active && !document.hidden;
  if (!page) {
    if (visible && !loading) {
      loading = mount().catch(error => console.warn('Using the Headbangers still.', error));
    }
    return;
  }
  if (visible === !page.hidden) return;

  page.hidden = !visible;
  poster.hidden = visible;

  if (!visible) {
    cancelIntro();
    stopPlaybackLoop();
    selected = 0;
    view = 'menu';
    progress = INITIAL_PROGRESS;
    playing = true;
    renderState();
    return;
  }

  selected = 0;
  view = 'menu';
  progress = INITIAL_PROGRESS;
  playing = !reduced.matches;
  renderState();
  playCordIntro();
}

// Keyboard controls that complement parent deck navigation (ArrowLeft/ArrowRight/Escape stay in page.js).
window.addEventListener('keydown', event => {
  if (!active || !page || page.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    stepIndex(1);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    stepIndex(-1);
  } else if (event.key === 'Enter' || event.key === ' ') {
    if (event.target instanceof Element && event.target.closest('button')) return;
    event.preventDefault();
    handleAction('select');
  } else if (event.key === 'Backspace' || event.key === 'm' || event.key === 'M') {
    if (view === 'detail') {
      event.preventDefault();
      openMenu();
    }
  }
});

window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.type !== 'reader-active') return;
  active = event.data.active;
  update();
});

reduced.addEventListener('change', () => {
  if (!page || page.hidden) return;
  if (reduced.matches) {
    showCordFinal();
    playing = false;
    stopPlaybackLoop();
  }
});

window.addEventListener('resize', fit);
document.addEventListener('visibilitychange', update);
update();
