'use strict';

// Inspired by Codrops’ Autocomplete. The intended word is suggested in gray
// ahead of the caret. Keep the final text in place while the characters fill in.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  for (const target of document.querySelectorAll('[data-autocomplete]')) {
    const text = target.innerText;
    target.setAttribute('aria-label', text.replaceAll('\n', ' '));
    target.setAttribute('role', 'img');
    const letters = [];
    const output = text.split('\n').map(line => {
      const row = document.createElement('span');
      row.className = 'autocomplete-line';
      row.setAttribute('aria-hidden', 'true');
      for (const char of line) {
        const letter = document.createElement('span');
        letter.className = 'autocomplete-char';
        letter.dataset.stage = 'waiting';
        letter.textContent = char;
        row.append(letter);
        letters.push(letter);
      }
      return row;
    });
    target.replaceChildren(...output);
    let start;
    function reveal(now) {
      start ??= now;
      const count = Math.min(Math.floor((now - start) / 30) + 1, letters.length);
      let suggestion = count;
      while (suggestion < letters.length && (letters[suggestion].textContent === ' ' || suggestion === count)) suggestion++;
      while (suggestion < letters.length && letters[suggestion].textContent !== ' ' && suggestion < count + 10) suggestion++;
      letters.forEach((letter, i) => {
        const stage = i < count ? 'written' : i < suggestion ? 'suggestion' : 'waiting';
        if (letter.dataset.stage !== stage) letter.dataset.stage = stage;
        letter.toggleAttribute('data-caret', i === count - 1 && count < letters.length);
      });
      if (count < letters.length) requestAnimationFrame(reveal);
    }
    setTimeout(() => requestAnimationFrame(reveal), 140);
  }
}
