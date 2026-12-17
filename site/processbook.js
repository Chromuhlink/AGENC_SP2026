'use strict';

const book = document.querySelector('#book');
const viewer = document.querySelector('#image-viewer');
const spreads = Array.from(book.querySelectorAll('.spread'));
const caption = document.querySelector('#image-caption');
const image = document.querySelector('#expanded-image');
let current = 0;

const compactQuery = matchMedia('(max-width: 900px), (max-width: 1024px) and (orientation: portrait)');

function fitBook() {
  if (compactQuery.matches) {
    book.style.transform = '';
    return;
  }
  const scale = Math.min(innerWidth / 1440, innerHeight / 1024);
  book.style.transform = 'translate(' + (innerWidth - 1440 * scale) / 2 + 'px,' +
    (innerHeight - 1024 * scale) / 2 + 'px) scale(' + scale + ')';
}

function showSpread(index) {
  current = (index + spreads.length) % spreads.length;
  const spread = spreads[current];
  image.src = spread.href;
  image.alt = spread.querySelector('img').alt;
  const section = spread.closest('section').querySelector('h2').textContent;
  caption.textContent = section + ' · ' + image.alt + ' · ' + (current + 1) + ' / ' + spreads.length;
}

for (const [index, spread] of spreads.entries()) {
  spread.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    showSpread(index);
    viewer.showModal();
  });
}
document.querySelector('#close-image').addEventListener('click', () => viewer.close());
document.querySelector('#previous-image').addEventListener('click', () => showSpread(current - 1));
document.querySelector('#next-image').addEventListener('click', () => showSpread(current + 1));
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showSpread(current + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
viewer.addEventListener('click', event => {
  if (event.target !== viewer) return;
  const rect = viewer.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) viewer.close();
});
window.addEventListener('resize', fitBook);
fitBook();
