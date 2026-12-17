'use strict';

const board = document.querySelector('#board');
const reader = document.querySelector('#reader');
const shade = document.querySelector('#shade');
const controls = reader.querySelector('nav');
const readerTop = controls.querySelector('.reader-top');
const readerBottom = controls.querySelector('.reader-bottom');
const readerIndex = document.querySelector('#reader-index');
const readerTitleEl = document.querySelector('#reader-title');
const readerDots = document.querySelector('#reader-dots');
const closeButton = document.querySelector('#close');
const themeMeta = document.querySelector('meta[name="theme-color"]');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const compactQuery = matchMedia('(max-width: 900px), (max-width: 1024px) and (orientation: portrait)');

function isCompact() {
  return compactQuery.matches;
}

// Spatial Deck positions. Reader arrows follow Layout V3 issue numbers.
const layout = [
  ['intro', 'USB / App Loading Screen', 1, 0, '', 'art/boot/usb-poster.webp'],
  ['cover', 'Cover', 2, 0, '', 'art/cover/poster.webp'],
  ['manifesto', 'Manifesto', 3, 0, '', 'art/manifesto/poster.webp'],
  ['contents', 'Web of Contents', 4, 0, '', 'art/contents/poster.webp'],
  ['openai', 'OpenAI', 0, 1, 'Ad', 'art/openai.jpg'],
  ['gas', 'G.A.S.', 4, 1, 'Lifestyle Article', 'art/gas/poster.webp'],
  ['headbangers', 'Headbangers', 1, 1, 'Article', 'art/headbangers/poster.webp'],
  ['andboth', 'AND/BOTH Studios', 2, 1, 'Ad', 'art/andboth.webp'],
  ['amir', 'Is Amir Even Online?', 3, 1, 'Feature', 'art/amir/poster.webp'],
  ['end', 'End / Back', 0, 2, '', 'art/end/preview.webp'],
];

const tilesGrid = document.createElement('section');
tilesGrid.className = 'tiles-grid';
tilesGrid.setAttribute('aria-label', 'Issue 001 pages');
board.querySelector('.lead').after(tilesGrid);

let current = null;
let animation;
let openedFromGrid = false;

const pages = layout.map(([id, title, column, row, category, posterSrc], index) => {
  const button = document.createElement('button');
  button.className = 'tile';
  const readerTitle = category ? title + ' — ' + category : title;
  button.setAttribute('aria-label', 'Open ' + readerTitle);
  button.style.left = 104 + column * 260 + 'px';
  button.style.top = 48 + row * 336 + 'px';

  const label = document.createElement('span');
  label.textContent = title;
  if (category) {
    const subtitle = document.createElement('small');
    subtitle.textContent = category;
    label.append(subtitle);
  }
  const poster = document.createElement('img');
  poster.className = 'tile-poster';
  poster.src = posterSrc;
  poster.alt = '';
  poster.decoding = 'async';
  if (index > 3) poster.loading = 'lazy';

  button.append(label, poster);
  tilesGrid.append(button);

  const frame = document.createElement('iframe');
  frame.className = 'sheet';
  frame.title = readerTitle;
  frame.inert = true;
  const src = 'pages/' + id + '.html';
  // A deep link or a live reload can finish loading after the deck transition.
  frame.addEventListener('load', () => {
    if (current?.frame === frame && (!animation || animation.progress() === 1)) {
      notifyReader(current, true);
    }
  });
  reader.append(frame);
  button.addEventListener('click', () => showPage(id));

  const dot = document.createElement('button');
  dot.type = 'button';
  dot.className = 'reader-dot';
  dot.setAttribute('aria-label', 'Open ' + readerTitle);
  dot.addEventListener('click', () => showPage(id));
  readerDots.append(dot);

  return {id, title: readerTitle, shortTitle: title, button, poster, frame, src, dot};
});

function ensureFrameLoaded(page) {
  if (!page.frame.getAttribute('src')) page.frame.src = page.src;
}

function viewportSize() {
  const width = innerWidth;
  const height = visualViewport ? Math.min(innerHeight, Math.round(visualViewport.height)) : innerHeight;
  return {width, height};
}

function gridPosition(page) {
  const target = isCompact() ? page.poster : page.button;
  const rect = target.getBoundingClientRect();
  return {
    x: rect.left, y: rect.top,
    scaleX: rect.width / page.frame.offsetWidth,
    scaleY: rect.height / page.frame.offsetHeight
  };
}

function readerPosition() {
  const {width: vw, height: vh} = viewportSize();
  if (isCompact()) {
    const topH = readerTop.offsetHeight || 48;
    const bottomH = readerBottom.offsetHeight || 52;
    const padX = vw >= 620 ? 18 : 0;
    const padY = vh >= 640 ? 8 : 4;
    const availW = Math.max(180, vw - padX * 2);
    const availH = Math.max(180, vh - topH - bottomH - padY * 2);
    const width = Math.min(availW, availH * 0.75);
    const height = width * 4 / 3;
    return {
      x: (vw - width) / 2,
      y: topH + (vh - topH - bottomH - height) / 2,
      scaleX: width / 900,
      scaleY: width / 900
    };
  }
  const width = Math.min(vh * 0.75, Math.max(vw - 112, vw * 0.68));
  return {
    x: (vw - width) / 2,
    y: (vh - width * 4 / 3) / 2,
    scaleX: width / 900,
    scaleY: width / 900
  };
}

function updateReaderMeta(page) {
  if (!page) return;
  const idx = pages.indexOf(page) + 1;
  readerIndex.textContent = String(idx).padStart(2, '0') + ' / ' + String(pages.length).padStart(2, '0');
  readerTitleEl.textContent = page.shortTitle;
  for (const item of pages) {
    if (item === page) item.dot.setAttribute('aria-current', 'page');
    else item.dot.removeAttribute('aria-current');
  }
}

function resize() {
  animation?.progress(1);
  const compact = isCompact();
  document.body.classList.toggle('compact', compact);
  if (compact) {
    gsap.set(board, {clearProps: 'x,y,scale,transform'});
    if (current) gsap.set(current.frame, readerPosition());
    return;
  }
  const {width: vw, height: vh} = viewportSize();
  const scale = Math.min(vw / board.offsetWidth, vh / board.offsetHeight);
  gsap.set(board, {
    x: (vw - board.offsetWidth * scale) / 2,
    y: (vh - board.offsetHeight * scale) / 2,
    scale
  });
  for (const page of pages) {
    ensureFrameLoaded(page);
    gsap.set(page.frame, page === current ? readerPosition() : gridPosition(page));
  }
}

function notifyReader(page, active) {
  if (!page.frame.getAttribute('src')) return;
  page.frame.contentWindow?.postMessage({type: 'reader-active', active}, '*');
}

function setActive(page, active) {
  page.frame.classList.toggle('active', active);
  page.frame.classList.remove('animating');
  page.frame.inert = !active;
  if (!active && !isCompact()) gsap.set(page.frame, {...gridPosition(page), opacity: 1});
}

function transition(next) {
  if (next === current) return;
  // Finish any outgoing transition before taking a new origin or changing focus.
  animation?.progress(1);
  const last = current;
  current = next;
  if (last) notifyReader(last, false);
  board.inert = Boolean(next);
  document.documentElement.classList.toggle('reader-open', Boolean(next));
  if (themeMeta) themeMeta.content = next ? '#0a0a0a' : '#ffffff';

  if (next) {
    ensureFrameLoaded(next);
    updateReaderMeta(next);
    shade.hidden = controls.hidden = false;
    setActive(next, true);
    reader.setAttribute('role', 'dialog');
    reader.setAttribute('aria-modal', 'true');
    reader.setAttribute('aria-label', next.title);
    closeButton.focus({preventScroll: true});
  }

  const duration = reducedMotion.matches ? 0 : (isCompact() ? 0.42 : 0.62);
  animation = gsap.timeline({defaults: {duration, ease: 'power3.inOut'}});

  if (!last) {
    if (isCompact()) {
      const origin = gridPosition(next);
      const onScreen = origin.y + origin.scaleY * 1200 > 0 && origin.y < innerHeight;
      if (onScreen) gsap.set(next.frame, {...origin, opacity: 1});
      else gsap.set(next.frame, {...readerPosition(), opacity: 0});
    }
    next.frame.classList.add('animating');
    animation.to(shade, {opacity: 1}, 0)
      .to(next.frame, {...readerPosition(), opacity: 1}, 0)
      .call(() => next.frame.classList.remove('animating'));
  } else if (!next) {
    controls.hidden = true;
    last.frame.inert = true;
    last.frame.classList.add('animating');
    reader.removeAttribute('role');
    reader.removeAttribute('aria-modal');
    reader.removeAttribute('aria-label');
    if (isCompact()) {
      const rect = last.poster.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) {
        last.button.scrollIntoView({block: 'center', behavior: 'instant'});
      }
    }
    animation.to(last.frame, {...gridPosition(last), opacity: isCompact() ? 0 : 1}, 0)
      .to(shade, {opacity: 0}, 0)
      .call(() => {
        setActive(last, false);
        shade.hidden = true;
        last.button.focus({preventScroll: true});
      });
  } else {
    const target = readerPosition();
    const {width: vw, height: vh} = viewportSize();
    const shift = Math.sign(pages.indexOf(next) - pages.indexOf(last)) * (isCompact() ? vw * 0.14 : vh * 0.05);
    last.frame.inert = true;
    last.frame.classList.add('animating');
    next.frame.classList.add('animating');
    animation.to(last.frame, {x: target.x - shift, opacity: 0, duration: duration * 0.65}, 0)
      .fromTo(next.frame, {...target, x: target.x + shift, opacity: 0},
        {...target, opacity: 1, duration: duration * 0.65}, 0)
      .call(() => {
        setActive(last, false);
        next.frame.classList.remove('animating');
      });
  }
  if (next) animation.call(() => notifyReader(next, true));
}

function showPage(id) {
  const next = pages.find(page => page.id === id);
  if (!next || next === current) return;
  // Keep a single reader entry so browser Back always leaves the article view.
  if (current) location.replace('#' + id);
  else {
    openedFromGrid = true;
    location.hash = id;
  }
  transition(next);
}

function closeReader() {
  if (!current) return;
  if (openedFromGrid) history.back();
  else location.replace('#');
}

function followLocation() {
  transition(pages.find(page => '#' + page.id === location.hash) ?? null);
}

function navigate(key) {
  if (!current) return;
  if (key === 'Escape') return closeReader();
  if (key !== 'ArrowRight' && key !== 'ArrowLeft') return;
  const delta = key === 'ArrowRight' ? 1 : -1;
  const next = pages[pages.indexOf(current) + delta];
  if (next) showPage(next.id);
  else closeReader();
}

window.addEventListener('keydown', event => {
  if (!event.defaultPrevented && !event.altKey && !event.ctrlKey && !event.metaKey) navigate(event.key);
});

window.addEventListener('message', event => {
  if (!current || event.source !== current.frame.contentWindow) return;
  if (event.data?.type === 'reader-key') navigate(event.data.key);
  if (event.data?.type === 'reader-link') showPage(event.data.id);
});

document.querySelector('#previous').onclick = () => navigate('ArrowLeft');
document.querySelector('#next').onclick = () => navigate('ArrowRight');
closeButton.onclick = shade.onclick = closeReader;
window.addEventListener('hashchange', followLocation);
window.addEventListener('resize', resize);
visualViewport?.addEventListener('resize', resize);
resize();
followLocation();
