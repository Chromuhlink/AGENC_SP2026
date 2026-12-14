'use strict';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const poster = document.querySelector('.art');

let main = null;
let mounted = false;
let mounting = false;
let ready = false;
let active = window === parent;
let scale = 1;
let animations = [];
let statusTimer = 0;

let scene, camera, headPlane, headImg, halo, heart, kissBtn, glow, status;

const parallax = {x: 0, y: 0, tx: 0, ty: 0, raf: 0};
let drag = null;
let suppressKissUntil = 0;

function fit() {
  scale = Math.min(innerWidth / 1032, innerHeight / 1376);
  if (main) main.style.transform = 'scale(' + scale + ')';
}

function cancelAnimations() {
  for (const anim of animations) anim.cancel();
  animations = [];
}

function resetMotion() {
  cancelAnimations();
  clearTimeout(statusTimer);
  parallax.x = parallax.y = parallax.tx = parallax.ty = 0;
  if (!main) return;
  scene.style.transform = '';
  headPlane.style.transform = '';
  camera.style.transform = '';
  headImg.style.transform = '';
  halo.style.opacity = '0';
  heart.style.opacity = '0';
  glow.style.opacity = '0';
  if (status) status.textContent = '';
}

function show() {
  if (!ready || !main) return;
  main.hidden = false;
  poster.hidden = true;
  fit();
}

function hide() {
  if (!main) return;
  resetMotion();
  main.hidden = true;
  poster.hidden = false;
}

function playKiss() {
  if (!ready || !active) return;
  cancelAnimations();
  clearTimeout(statusTimer);

  const soft = reduced.matches;
  const ease = 'cubic-bezier(0.22, 0.8, 0.24, 1)';

  if (!soft) {
    animations.push(headImg.animate([
      {transform: 'translate3d(0, 0, 0)'},
      {transform: 'translate3d(-3.5px, 1.4px, 0)', offset: 0.28},
      {transform: 'translate3d(-1px, 0.4px, 0)', offset: 0.62},
      {transform: 'translate3d(0, 0, 0)'}
    ], {duration: 780, easing: ease}));

    animations.push(camera.animate([
      {transform: 'scale(1)'},
      {transform: 'scale(1.006)', offset: 0.3},
      {transform: 'scale(1)'}
    ], {duration: 940, easing: 'ease-in-out'}));
  }

  if (soft) {
    animations.push(halo.animate([
      {opacity: 0},
      {opacity: 0.35, offset: 0.22},
      {opacity: 0}
    ], {duration: 520, easing: 'ease-out'}));

    animations.push(heart.animate([
      {opacity: 0},
      {opacity: 0.95, offset: 0.2},
      {opacity: 0}
    ], {duration: 700, easing: 'ease-out'}));
  } else {
    animations.push(halo.animate([
      {opacity: 0, transform: 'scale(0.45)'},
      {opacity: 0.55, transform: 'scale(0.72)', offset: 0.2},
      {opacity: 0, transform: 'scale(1.3)'}
    ], {duration: 820, easing: 'ease-out'}));

    animations.push(heart.animate([
      {opacity: 0, transform: 'translate3d(0, 0, 0) scale(0.35)'},
      {opacity: 0.95, transform: 'translate3d(-1px, -3px, 0) scale(1.06)', offset: 0.16},
      {opacity: 0.8, transform: 'translate3d(-10px, -34px, 0) scale(1)', offset: 0.55},
      {opacity: 0, transform: 'translate3d(-20px, -62px, 0) scale(0.9)'}
    ], {duration: 1200, easing: ease}));
  }

  animations.push(glow.animate([
    {opacity: 0},
    {opacity: 0.75, offset: 0.18},
    {opacity: 0}
  ], {duration: 700, easing: 'ease-out'}));

  if (status) {
    status.textContent = 'Kiss sent.';
    statusTimer = setTimeout(() => { status.textContent = ''; }, 1200);
  }
}

function navigateTo(id) {
  if (window !== parent) parent.postMessage({type: 'reader-link', id}, '*');
  else location.href = id + '.html';
}

function startParallax() {
  if (parallax.raf) return;
  parallax.raf = requestAnimationFrame(tickParallax);
}

function tickParallax() {
  parallax.raf = 0;
  if (!active || !main || reduced.matches) return;
  parallax.x += (parallax.tx - parallax.x) * 0.12;
  parallax.y += (parallax.ty - parallax.y) * 0.12;
  const settled = Math.abs(parallax.tx - parallax.x) < 0.02 && Math.abs(parallax.ty - parallax.y) < 0.02;
  if (settled) {
    parallax.x = parallax.tx;
    parallax.y = parallax.ty;
  }
  scene.style.transform = 'translate3d(' + parallax.x.toFixed(2) + 'px, ' + parallax.y.toFixed(2) + 'px, 0)';
  headPlane.style.transform = 'translate3d(' + (parallax.x * 0.45).toFixed(2) + 'px, ' + (parallax.y * 0.35).toFixed(2) + 'px, 0)';
  if (!settled) parallax.raf = requestAnimationFrame(tickParallax);
}

function onPointerMove(event) {
  if (event.pointerType !== 'mouse' || reduced.matches || !main) return;
  const rect = main.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
  const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
  parallax.tx = nx * 3;
  parallax.ty = ny * 2;
  startParallax();
}

function onPointerLeave() {
  parallax.tx = 0;
  parallax.ty = 0;
  startParallax();
}

function endDrag(event, cancelled) {
  if (!drag || event.pointerId !== drag.id) return;
  const finished = drag;
  drag = null;
  if (cancelled) return;
  const dx = finished.x - event.clientX;
  const dy = finished.y - event.clientY;
  if (dx > 100 * scale && dx > Math.abs(dy) * 1.5) {
    suppressKissUntil = performance.now() + 500;
    // Layout V3 links a background drag on Section 5 to G.A.S. (1645:1134).
    navigateTo('gas');
  }
}

function wire() {
  main.addEventListener('pointermove', onPointerMove);
  main.addEventListener('pointerleave', onPointerLeave);

  main.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    if (event.target.closest('button')) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
  });
  main.addEventListener('pointerup', event => endDrag(event, false));
  main.addEventListener('pointercancel', event => endDrag(event, true));

  main.querySelector('.photo').addEventListener('click', () => {
    if (performance.now() < suppressKissUntil) return;
    playKiss();
  });
  kissBtn.addEventListener('click', () => {
    if (performance.now() < suppressKissUntil) return;
    playKiss();
  });
}

async function mount() {
  if (mounted || mounting) return;
  mounting = true;
  main = document.querySelector('template').content.firstElementChild.cloneNode(true);
  main.hidden = true;
  document.body.append(main);

  scene = main.querySelector('.scene');
  camera = main.querySelector('.camera');
  headPlane = main.querySelector('.head-plane');
  headImg = main.querySelector('.head');
  halo = main.querySelector('.halo');
  heart = main.querySelector('.heart');
  kissBtn = main.querySelector('.kiss');
  glow = main.querySelector('.glow');
  status = main.querySelector('[role="status"]');

  fit();
  wire();

  const images = [...main.querySelectorAll('img')];
  await Promise.all(images.map(img => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));

  ready = true;
  mounted = true;
  mounting = false;
  if (active) show();
}

function setActive(next) {
  active = Boolean(next);
  if (active) {
    if (ready) show();
    else mount();
  } else {
    hide();
  }
}

window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.type !== 'reader-active') return;
  setActive(event.data.active);
});

window.addEventListener('resize', fit);
window.addEventListener('pagehide', () => {
  cancelAnimations();
  if (parallax.raf) cancelAnimationFrame(parallax.raf);
  parallax.raf = 0;
});

fit();
if (active) mount();
