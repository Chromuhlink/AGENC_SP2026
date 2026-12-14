'use strict';

const boot = document.querySelector('#boot');
const sequence = document.querySelector('#sequence');
const skip = document.querySelector('#skip');
const memory = document.querySelector('#memory');
const issue = memory.querySelector('.issue');
const canvas = sequence.querySelector('canvas');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let active = false;
let flight;
let animations = [];

function fit() {
  boot.style.transform = 'scale(' + Math.min(innerWidth / 1032, innerHeight / 1376) + ')';
}

// Project a short flight through translucent memory blocks on a half-size surface.
// The camera advances along z. Paint distant blocks first, fading near the lens.
function flyIn() {
  const ctx = canvas.getContext('2d');
  const start = performance.now();
  const blocks = Array.from({length: 64}, (_, i) => ({
    x: Math.sin(i * 4.72) * (50 + (i * 37) % 310),
    z: 100 + (i * 103) % 850,
    height: 28 + (i * 67) % 194
  })).sort((a, b) => b.z - a.z);

  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, '#ebffff');
  glow.addColorStop(.13, '#69caff');
  glow.addColorStop(.45, '#4355ef88');
  glow.addColorStop(1, '#172acc00');

  function light(x, y, width, height, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width, height);
    ctx.fillStyle = glow;
    ctx.globalAlpha = alpha;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function draw(now) {
    const t = Math.max(0, (now - start) / 2000);
    if (t >= 1) {
      canvas.hidden = true;
      return;
    }
    const energy = Math.sin(Math.PI * t);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 450, 600);
    ctx.save();
    ctx.translate(225, 285);
    ctx.rotate(.24 * energy);
    light(0, 0, 420, 500, energy * .85);
    light(-100, 95, 400, 105, energy * .45);
    ctx.save();
    ctx.globalAlpha = energy;
    for (const block of blocks) {
      const depth = block.z - 720 * t * t;
      if (depth < 45) continue;
      const scale = 280 / depth;
      const x = block.x * scale;
      const y = (160 - block.height + 75 * t) * scale;
      const size = 33 * scale;
      ctx.fillStyle = '#030517a8';
      ctx.fillRect(x, y, size, block.height * scale);
      ctx.fillStyle = '#678cfd77';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + size, y);
      ctx.lineTo((x + size) * .92, y * .92);
      ctx.lineTo(x * .92, y * .92);
      ctx.fill();
      ctx.fillStyle = '#8adfff77';
      ctx.fillRect(x, y, 1.1 * scale, block.height * scale);
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4 + t * 6;
      const radius = (130 + i * 16) * Math.sin(Math.PI * Math.sqrt(t));
      light(Math.cos(angle) * radius, Math.sin(angle) * radius * .74, 18, 18, energy);
    }
    light(0, 0, 260, 24, energy * energy);
    ctx.restore();
    flight = requestAnimationFrame(draw);
  }
  canvas.hidden = false;
  draw(start);
}

function stop() {
  cancelAnimationFrame(flight);
  for (const animation of animations) animation.cancel();
  animations = [];
  sequence.hidden = skip.hidden = true;
}

function selectIssue(animate) {
  const focusIssue = document.activeElement === skip || document.activeElement.id === 'replay';
  stop();
  memory.hidden = false;
  if (focusIssue) issue.focus({preventScroll: true});
  if (!animate) return;
  animations.push(memory.animate([
    {opacity: 0, transform: 'perspective(1500px) translateZ(-400px) rotateX(12deg)'},
    {opacity: 1, transform: 'none'}
  ], {duration: 400, easing: 'ease-out'}));
  animations.push(issue.animate([
    {opacity: 0, transform: 'scale(.45)'},
    {opacity: 1, transform: 'none'}
  ], {delay: 180, duration: 400, easing: 'ease-out', fill: 'backwards'}));
}

// Times are milliseconds from the end of the deck's opening zoom.
function track(element, frames) {
  const duration = frames.at(-1)[0];
  const animation = element.animate(frames.map(([time, opacity, transform = 'none']) => ({
    offset: time / duration, opacity, transform, easing: 'ease-out'
  })), {duration, fill: 'both'});
  animations.push(animation);
  return animation;
}

function play() {
  stop();
  memory.hidden = true;
  if (reducedMotion.matches) {
    selectIssue(false);
    return;
  }

  sequence.hidden = skip.hidden = false;
  skip.focus({preventScroll: true});
  flyIn();
  track(canvas, [[0, 1], [1600, 1], [2000, 0]]);
  track(sequence.querySelector('.mark'), [
    [0, 1, 'translateY(-38px) scale(.75)'], [700, 1], [1250, 1],
    [1650, 0, 'scale(.12)'], [2940, 0, 'translateY(-490px) scale(.2)'],
    [3340, 1, 'translate(-3px,-470px) scale(.2622)']
  ]);
  track(sequence.querySelector('.disc'), [
    [0, 0], [1600, 0, 'scale(.08)'], [2000, 1],
    [4550, 1], [4950, 0, 'scale(1.4)']
  ]);
  track(sequence.querySelector('.chrome'), [
    [0, 1, 'rotate(-160deg)'], [2100, 1], [2900, 1],
    [4100, 1, 'rotate(360deg)']
  ]);
  track(sequence.querySelector('.usb'), [
    [0, 1], [2520, 1], [2830, 1, 'translate(26px,22px)'], [3060, 1]
  ]);
  track(sequence.querySelector('.arrow'), [
    [0, 0], [1870, 0, 'translateY(-90px)'], [2270, 1],
    [2520, 1], [2920, 0, 'translateY(110px)']
  ]);
  track(sequence.querySelector('.query'), [
    [0, 0], [3050, 0, 'translateX(220px) rotateY(80deg)'], [3450, 1],
    [4440, 1], [4840, 0, 'translate(-413px,-216px)']
  ]);
  sequence.querySelectorAll('.loading img').forEach((row, index) => {
    const offset = index * 105;
    const opacity = [1, .49, .17][index];
    track(row, [
      [0, 0], [2860 + offset, 0, 'translateY(-66px)'], [3260 + offset, opacity],
      [3650 + offset, opacity], [3890 + offset, 1], [4160 + offset, opacity],
      [4510, opacity], [4910, 0, 'translateY(55px)']
    ]);
  });
  const fade = track(sequence, [[0, 1], [4550, 1], [4950, 0]]);
  fade.onfinish = () => {
    if (animations.includes(fade)) selectIssue(true);
  };
}

function setActive(value) {
  if (active === value) return;
  active = value;
  if (active) {
    boot.hidden = false;
    boot.classList.remove('keyboard', 'pointing');
    play();
    return;
  }
  const fadeOut = !memory.hidden && !reducedMotion.matches;
  stop();
  if (fadeOut) {
    const fade = boot.animate({opacity: [1, 0]}, {duration: 220, easing: 'ease-out'});
    fade.onfinish = () => { if (!active) boot.hidden = true; };
    animations.push(fade);
  } else {
    boot.hidden = true;
  }
}

// Programmatic focus enables Enter without lifting the card until the viewer interacts.
window.addEventListener('keydown', () => boot.classList.add('keyboard'));
window.addEventListener('pointermove', () => {
  boot.classList.remove('keyboard');
  if (!memory.hidden) boot.classList.add('pointing');
});
skip.addEventListener('click', () => selectIssue(false));
document.querySelector('#replay').addEventListener('click', play);
window.addEventListener('message', event => {
  if (event.source === parent && event.data?.type === 'reader-active') {
    setActive(event.data.active);
  }
});
reducedMotion.addEventListener('change', () => {
  if (active && reducedMotion.matches) selectIssue(false);
});
window.addEventListener('resize', fit);
fit();
if (window === parent) setActive(true);
