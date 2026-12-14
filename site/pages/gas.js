'use strict';

// Figma G.A.S. page (1137:3, frames 1784:2..1784:542) & Layout V3 Section 6 (1645:1134).
// Copy from Figma + Obsidian vault note "AGENC GAS — Product Copy".
const GEAR = [
  {
    name: 'Air Max 95000',
    desc: '3D-printed slip-on sneaker modeled on the Air Max 95 silhouette.',
    src: '../art/gas/01-nike.webp',
    tile: {left: 60, top: 435},
    thumb: {left: -68, top: -67, width: 285.189, height: 243.684, rotate: 23.53, innerW: 241.02, innerH: 160.827},
    hero: {left: -322, top: 465, width: 1395.129, height: 1192.087, rotate: 23.53, innerW: 1179.059, innerH: 786.758}
  },
  {
    name: 'Gentle Monster',
    desc: 'Gentle Monster × Google / Samsung intelligent eyewear in black acetate.',
    src: '../art/gas/02-glasses.webp',
    tile: {left: 240, top: 435},
    thumb: {left: -13, top: -45, width: 175, height: 218},
    hero: {left: 52, top: 675, width: 642, height: 803}
  },
  {
    name: 'Cav Empt DIGI2',
    desc: 'Bio-washed cotton field jacket, quilted Thinsulate lining, digital camo.',
    src: '../art/gas/03-cavempt.webp',
    tile: {left: 420, top: 435},
    thumb: {left: 17, top: 4, width: 116, height: 116},
    hero: {left: 152, top: 883, width: 424, height: 424}
  },
  {
    name: 'Hatra Gloves',
    desc: 'Technical fishing-style gloves with three open fingertips.',
    src: '../art/gas/04-gloves.webp',
    tile: {left: 600, top: 435},
    thumb: {left: -8, top: -26, width: 180, height: 180},
    hero: {left: 62, top: 751, width: 656, height: 656}
  },
  {
    name: 'Silver Spiral',
    desc: 'Sculptural silver-tone spiral accessory. Studio TBD.',
    src: '../art/gas/05-spiral.webp',
    tile: {left: 60, top: 585},
    thumb: {left: 7, top: -15, width: 120, height: 162, crop: {w: '206.73%', h: '331.28%', l: '-50.64%', t: '-93.6%'}},
    hero: {left: 152, top: 823, width: 413, height: 559, crop: {w: '206.73%', h: '331.28%', l: '-50.64%', t: '-93.6%'}}
  },
  {
    name: 'Chrome × EG 30L',
    desc: '420D nylon Med Pac with dual front buckle pockets.',
    src: '../art/gas/06-bag.webp',
    tile: {left: 240, top: 585},
    thumb: {left: 16, top: 0, width: 117, height: 117},
    hero: {left: 120, top: 855, width: 464, height: 464}
  },
  {
    name: 'Sexual History',
    desc: '700+ page black-bound artist book. Mindy Seu.',
    src: '../art/gas/07-book.webp',
    tile: {left: 420, top: 585},
    thumb: {left: 19, top: 4, width: 116, height: 116},
    hero: {left: 195, top: 900, width: 390, height: 390}
  },
  {
    name: '3D-Printed Shades',
    desc: 'Sculptural perforated shield frames. Brand TBD.',
    src: '../art/gas/08-shades.webp',
    tile: {left: 600, top: 585},
    thumb: {left: -8, top: 35, width: 166, height: 54, crop: {w: '100%', h: '668.9%', l: '0%', t: '-377.51%'}},
    hero: {left: 82, top: 1044, width: 593, height: 192, crop: {w: '100%', h: '668.9%', l: '0%', t: '-377.51%'}}
  },
  {
    name: 'Anrealage GITS',
    desc: 'Black wool ball jacket with a matrix digital-code pattern.',
    src: '../art/gas/09-jacket.webp',
    tile: {left: 60, top: 735},
    thumb: {left: 28, top: 7, width: 94, height: 113},
    hero: {left: 215, top: 874, width: 374, height: 448}
  },
  {
    name: 'Hightide Pouch',
    desc: 'Water-resistant PVC tarp pouch with yellow label insert.',
    src: '../art/gas/10-pouch.webp',
    tile: {left: 240, top: 735},
    thumb: {left: 0, top: -60, width: 150, height: 225},
    hero: {left: 180, top: 729, width: 471, height: 707}
  }
];

const SCROLL_STEP_PX = 42;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const poster = document.querySelector('.art');

let active = window === parent;
let page, loading;
let scale = 1;
let selected = 0;
let animations = [];
let ui = null;

function fit() {
  scale = Math.min(innerWidth / 1032, innerHeight / 1376);
  if (page) page.style.transform = 'scale(' + scale + ')';
}

function cancelAnimations() {
  for (const anim of animations) anim.cancel();
  animations = [];
}

function buildCutout(spec, src, alt, isHero) {
  if (spec.rotate) {
    const outer = document.createElement('div');
    Object.assign(outer.style, {
      position: 'absolute',
      left: spec.left + 'px',
      top: spec.top + 'px',
      width: spec.width + 'px',
      height: spec.height + 'px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      pointerEvents: 'none'
    });
    const inner = document.createElement('div');
    Object.assign(inner.style, {
      width: spec.innerW + 'px',
      height: spec.innerH + 'px',
      flex: 'none',
      position: 'relative',
      transform: 'rotate(' + spec.rotate + 'deg)'
    });
    const img = document.createElement('img');
    img.className = isHero ? 'hero-img' : 'tile-img';
    img.src = src;
    img.alt = alt;
    Object.assign(img.style, {inset: '0', width: '100%', height: '100%'});
    inner.appendChild(img);
    outer.appendChild(inner);
    return outer;
  }

  if (spec.crop) {
    const box = document.createElement('div');
    box.className = isHero ? 'hero-item' : 'tile-crop';
    Object.assign(box.style, {
      left: spec.left + 'px',
      top: spec.top + 'px',
      width: spec.width + 'px',
      height: spec.height + 'px'
    });
    const clip = isHero ? document.createElement('div') : box;
    if (isHero) {
      clip.className = 'hero-crop';
      box.appendChild(clip);
    }
    const img = document.createElement('img');
    img.src = src;
    img.alt = alt;
    Object.assign(img.style, {
      left: spec.crop.l,
      top: spec.crop.t,
      width: spec.crop.w,
      height: spec.crop.h
    });
    clip.appendChild(img);
    return box;
  }

  const box = document.createElement('div');
  Object.assign(box.style, {
    position: 'absolute',
    left: spec.left + 'px',
    top: spec.top + 'px',
    width: spec.width + 'px',
    height: spec.height + 'px',
    pointerEvents: 'none'
  });
  const img = document.createElement('img');
  img.className = isHero ? 'hero-img' : 'tile-img';
  img.src = src;
  img.alt = alt;
  Object.assign(img.style, {inset: '0', width: '100%', height: '100%'});
  box.appendChild(img);
  return box;
}

function pulseSelection() {
  if (!ui || reduced.matches) return;
  cancelAnimations();

  const activeHero = ui.heroes[selected];
  const heroAnim = activeHero.animate(
    [
      {opacity: 0, transform: 'translateX(-28px) scale(0.92)'},
      {opacity: 1, transform: 'translateX(0) scale(1)'}
    ],
    {duration: 240, easing: 'cubic-bezier(0.16, 0.92, 0.28, 1)'}
  );

  const flashAnim = ui.flash.animate(
    [
      {opacity: 0.72},
      {opacity: 0}
    ],
    {duration: 220, easing: 'ease-out'}
  );

  const nameAnim = ui.gearName.animate(
    [
      {opacity: 0, transform: 'translateX(14px)'},
      {opacity: 1, transform: 'translateX(0)'}
    ],
    {duration: 180, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)'}
  );

  const descAnim = ui.gearDesc.animate(
    [
      {opacity: 0, transform: 'translateY(6px)'},
      {opacity: 1, transform: 'translateY(0)'}
    ],
    {duration: 180, easing: 'ease-out'}
  );

  const p1Anim = ui.p1Box.animate(
    [
      {transform: 'scale(1.12)'},
      {transform: 'scale(1)'}
    ],
    {duration: 190, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)'}
  );

  animations = [heroAnim, flashAnim, nameAnim, descAnim, p1Anim];
}

function selectGear(index, animate = true) {
  if (!ui) return;
  const next = (index + GEAR.length) % GEAR.length;
  const keepFocus = document.activeElement?.classList?.contains('gear-tile');
  selected = next;
  const item = GEAR[selected];

  ui.tiles.forEach((btn, i) => {
    const on = i === selected;
    btn.classList.toggle('is-selected', on);
    btn.setAttribute('aria-selected', String(on));
  });
  ui.heroes.forEach((el, i) => el.classList.toggle('is-active', i === selected));

  ui.gearName.textContent = item.name;
  ui.gearDesc.textContent = item.desc;

  if (keepFocus) ui.tiles[selected].focus({preventScroll: true});
  if (animate) pulseSelection();
}

async function mount() {
  const main = document.querySelector('template').content.firstElementChild.cloneNode(true);
  const roster = main.querySelector('.roster');
  const heroStage = main.querySelector('.hero-stage');

  const tiles = [];
  const heroes = [];

  GEAR.forEach((item, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gear-tile';
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-label', item.name);
    btn.style.left = item.tile.left + 'px';
    btn.style.top = item.tile.top + 'px';

    const bg = document.createElement('span');
    bg.className = 'tile-bg';
    bg.setAttribute('aria-hidden', 'true');

    const artWrap = document.createElement('span');
    artWrap.className = 'tile-art';
    artWrap.setAttribute('aria-hidden', 'true');
    artWrap.appendChild(buildCutout(item.thumb, item.src, '', false));

    const badge = document.createElement('span');
    badge.className = 'tile-p1';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = 'P1';

    btn.append(bg, artWrap, badge);
    btn.addEventListener('click', () => selectGear(index, true));
    roster.appendChild(btn);
    tiles.push(btn);

    const hero = buildCutout(item.hero, item.src, item.name, true);
    hero.classList.add('hero-item');
    heroStage.appendChild(hero);
    heroes.push(hero);
  });

  document.body.appendChild(main);

  await Promise.all([
    document.fonts.load('400 12px ArealMono').catch(() => {}),
    document.fonts.load('700 19px ArealSemiMono').catch(() => {}),
    document.fonts.load('italic 500 20px ArealSemiMonoItalic').catch(() => {}),
    ...Array.from(main.querySelectorAll('img'), img => img.decode().catch(() => {}))
  ]);

  ui = {
    tiles,
    heroes,
    gearName: main.querySelector('.gear-name'),
    gearDesc: main.querySelector('.gear-desc'),
    flash: main.querySelector('.card-flash'),
    p1Box: main.querySelector('.p1-box')
  };

  let scrollAccum = 0;
  main.addEventListener('wheel', event => {
    event.preventDefault();
    scrollAccum += event.deltaY;
    while (scrollAccum >= SCROLL_STEP_PX) {
      scrollAccum -= SCROLL_STEP_PX;
      selectGear(selected + 1, true);
    }
    while (scrollAccum <= -SCROLL_STEP_PX) {
      scrollAccum += SCROLL_STEP_PX;
      selectGear(selected - 1, true);
    }
  }, {passive: false});

  page = main;
  fit();
  update();
}

function update() {
  const visible = active && !document.hidden;
  if (!page) {
    if (visible && !loading) {
      loading = mount().catch(error => console.warn('Using the G.A.S. still.', error));
    }
    return;
  }
  if (visible === !page.hidden) return;

  page.hidden = !visible;
  poster.hidden = visible;

  if (!visible) {
    cancelAnimations();
    selected = 0;
    selectGear(0, false);
    return;
  }

  selected = 0;
  selectGear(0, true);
}

// Keyboard controls that complement parent deck navigation (ArrowLeft/ArrowRight/Escape stay in page.js).
window.addEventListener('keydown', event => {
  if (!active || !page || page.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    selectGear(selected + 1, true);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    selectGear(selected - 1, true);
  } else if (event.key >= '1' && event.key <= '9') {
    event.preventDefault();
    selectGear(Number(event.key) - 1, true);
  } else if (event.key === '0') {
    event.preventDefault();
    selectGear(9, true);
  }
});

window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.type !== 'reader-active') return;
  active = event.data.active;
  update();
});

reduced.addEventListener('change', () => {
  if (reduced.matches) cancelAnimations();
});

window.addEventListener('resize', fit);
document.addEventListener('visibilitychange', update);
update();
