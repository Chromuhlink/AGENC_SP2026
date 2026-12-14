'use strict';

let active = false;
let cover;
let model;
let loading;
let navigation;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function fit() {
  if (cover) cover.style.transform = 'scale(' + Math.min(innerWidth / 1032, innerHeight / 1376) + ')';
}

function advance(event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const arrow = event.currentTarget;
  if (navigation) return;
  arrow.classList.add('pressed');
  navigation = setTimeout(() => {
    navigation = null;
    arrow.classList.remove('pressed');
    if (window === parent) location.href = arrow.href;
    else parent.postMessage({type: 'reader-link', id: 'manifesto'}, '*');
  }, reducedMotion.matches ? 0 : 145);
}

function update() {
  const visible = active && !document.hidden;
  if (visible && !cover) {
    document.body.append(document.querySelector('template').content.cloneNode(true));
    cover = document.querySelector('main');
    cover.querySelector('.go').addEventListener('click', advance);
    fit();
  }
  if (!cover) return;
  cover.hidden = !visible;
  if (!visible) {
    clearTimeout(navigation);
    navigation = null;
    cover.querySelector('.go').classList.remove('pressed');
  }
  if (model) {
    model.setActive(visible);
  } else if (visible && !loading) {
    loading = import('./cover-splat.js')
      .then(module => module.createScan(cover.querySelector('canvas'), reducedMotion))
      .then(scan => {
        model = scan;
        model.setActive(active && !document.hidden);
      })
      .catch(error => {
        console.warn('Using the Figma cover still. The 3D scan could not start.', error);
      });
  }
}

window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.type !== 'reader-active') return;
  active = event.data.active;
  update();
});
window.addEventListener('resize', fit);
document.addEventListener('visibilitychange', update);
if (window === parent) {
  active = true;
  update();
}
