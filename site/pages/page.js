// Forward unhandled reader shortcuts even when the iframe has keyboard focus.
window.addEventListener('keydown', event => {
  if (window === parent || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.target.closest('input, textarea, select, [contenteditable]')) return;
  if (['Escape', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    parent.postMessage({ type: 'reader-key', key: event.key }, '*');
  }
});
document.addEventListener('click', event => {
  const link = event.target.closest('a.hotspot');
  if (!link || window === parent || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  const id = link.pathname.split('/').pop().replace(/\.html$/, '');
  if (id === 'index') parent.postMessage({type: 'reader-key', key: 'Escape'}, '*');
  else parent.postMessage({type: 'reader-link', id}, '*');
});

