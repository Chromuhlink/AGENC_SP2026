'use strict';

const board = document.querySelector('#board');
const reader = document.querySelector('#reader');
const shade = document.querySelector('#shade');
const controls = reader.querySelector('nav');
const closeButton = document.querySelector('#close');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Spatial Deck positions. Reader arrows follow Layout V3 issue numbers.
const layout = [
  ['intro', 'USB / App Loading Screen', 1, 0],
  ['cover', 'Cover', 2, 0],
  ['manifesto', 'Manifesto', 3, 0],
  ['contents', 'Web of Contents', 4, 0],
  ['openai', 'OpenAI', 0, 1, 'Ad'],
  ['gas', 'G.A.S.', 4, 1, 'Lifestyle Article'],
  ['headbangers', 'Headbangers', 1, 1, 'Article'],
  ['andboth', 'AND/BOTH Studios', 2, 1, 'Ad'],
  ['amir', 'Is Amir Even Online?', 3, 1, 'Feature'],
  ['end', 'End / Back', 0, 2],
];

const pages = layout.map(([id, title, column, row, category]) => {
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
  button.append(label);
  board.append(button);

  const frame = document.createElement('iframe');
  frame.className = 'sheet';
  frame.title = readerTitle;
  frame.src = 'pages/' + id + '.html';
  frame.inert = true;
  // A deep link or a live reload can finish loading after the deck transition.
  frame.addEventListener('load', () => {
    if (current?.frame === frame && animation?.progress() === 1) notifyReader(current, true);
  });
  reader.append(frame);
  button.addEventListener('click', () => showPage(id));
  return {id, title: readerTitle, button, frame};
});

let current = null;
let animation;
let openedFromGrid = false;

function gridPosition(page) {
  const rect = page.button.getBoundingClientRect();
  return {
    x: rect.left, y: rect.top,
    scaleX: rect.width / page.frame.offsetWidth,
    scaleY: rect.height / page.frame.offsetHeight
  };
}

function readerPosition() {
  const width = Math.min(innerHeight * 0.75, Math.max(innerWidth - 112, innerWidth * 0.68));
  return {
    x: (innerWidth - width) / 2,
    y: (innerHeight - width * 4 / 3) / 2,
    scale: width / 900
  };
}

function resize() {
  animation?.progress(1);
  const scale = Math.min(innerWidth / board.offsetWidth, innerHeight / board.offsetHeight);
  gsap.set(board, {
    x: (innerWidth - board.offsetWidth * scale) / 2,
    y: (innerHeight - board.offsetHeight * scale) / 2,
    scale
  });
  for (const page of pages) {
    gsap.set(page.frame, page === current ? readerPosition() : gridPosition(page));
  }
}

function notifyReader(page, active) {
  page.frame.contentWindow.postMessage({type: 'reader-active', active}, '*');
}

function setActive(page, active) {
  page.frame.classList.toggle('active', active);
  page.frame.inert = !active;
  if (!active) gsap.set(page.frame, {...gridPosition(page), opacity: 1});
}

function transition(next) {
  if (next === current) return;
  // Finish any outgoing transition before taking a new origin or changing focus.
  animation?.progress(1);
  const last = current;
  current = next;
  if (last) notifyReader(last, false);
  board.inert = Boolean(next);
  if (next) {
    shade.hidden = controls.hidden = false;
    setActive(next, true);
    reader.setAttribute('role', 'dialog');
    reader.setAttribute('aria-modal', 'true');
    reader.setAttribute('aria-label', next.title);
    closeButton.focus({preventScroll: true});
  }
  const duration = reducedMotion.matches ? 0 : 0.62;
  animation = gsap.timeline({defaults: {duration, ease: 'power3.inOut'}});
  if (!last) {
    animation.to(shade, {opacity: 1}, 0)
      .to(next.frame, readerPosition(), 0);
  } else if (!next) {
    controls.hidden = true;
    last.frame.inert = true;
    reader.removeAttribute('role');
    reader.removeAttribute('aria-modal');
    reader.removeAttribute('aria-label');
    animation.to(last.frame, gridPosition(last), 0)
      .to(shade, {opacity: 0}, 0)
      .call(() => {
        setActive(last, false);
        shade.hidden = true;
        last.button.focus({preventScroll: true});
      });
  } else {
    const target = readerPosition();
    const shift = Math.sign(pages.indexOf(next) - pages.indexOf(last)) * innerHeight * 0.05;
    last.frame.inert = true;
    animation.to(last.frame, {x: target.x - shift, opacity: 0, duration: duration * 0.65}, 0)
      .fromTo(next.frame, {...target, x: target.x + shift, opacity: 0},
        {...target, opacity: 1, duration: duration * 0.65}, 0)
      .call(() => setActive(last, false));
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
resize();
followLocation();
