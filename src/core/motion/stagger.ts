// Split text into words or letters; CSS (.m-stagger) animates them in with --i delays.
export function splitText(el: HTMLElement, by: 'word' | 'char' = 'word'): void {
  const text = el.textContent ?? '';
  el.setAttribute('aria-label', text);
  const parts = by === 'word' ? text.split(/(\s+)/) : [...text];
  let i = 0;
  el.innerHTML = parts.map((p) => /^\s+$/.test(p) ? p : '<span class="st-u" aria-hidden="true" style="--i:' + (i++) + '">' + p.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>').join('');
  el.classList.add('m-stagger');
}
