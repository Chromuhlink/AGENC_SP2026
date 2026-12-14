'use strict';

const PAGE_WIDTH = 1032;
const PAGE_HEIGHT = 3400;

let active = false;
let shell;
let sheet;
let observer;
let loading;
let viewers = [];
const inView = new WeakMap();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function fit() {
  if (!shell || !sheet) return;
  const scale = innerWidth / PAGE_WIDTH;
  shell.style.width = Math.round(PAGE_WIDTH * scale) + 'px';
  shell.style.height = Math.round(PAGE_HEIGHT * scale) + 'px';
  sheet.style.transform = 'scale(' + scale + ')';
}

function syncViewers() {
  const visible = active && !document.hidden;
  for (const item of viewers) {
    const shouldRun = visible && (inView.get(item.stage) ?? true);
    item.viewer.setActive(shouldRun);
  }
}

function startSplats() {
  if (loading || !sheet) return;
  const heroStage = sheet.querySelector('.hero-scan');
  const heroCanvas = heroStage.querySelector('canvas');
  const secondStage = sheet.querySelector('.panel3-scan');
  const secondCanvas = secondStage.querySelector('canvas');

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
          spinSpeed: 0.22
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
          spinSpeed: -0.22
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
