// 3D flip cards: tap any [data-flip] inside a card to toggle .flipped (CSS does the rotateY).
export function initFlip(card = '.flip-card', onFlip?: (card: HTMLElement, flipped: boolean) => void): void {
  let dx = 0, dy = 0;
  document.addEventListener('pointerdown', (e) => { dx = e.clientX; dy = e.clientY; }, { passive: true });
  document.addEventListener('click', (e) => {
    if (Math.abs(e.clientX - dx) > 8 || Math.abs(e.clientY - dy) > 8) return;
    const f = (e.target as Element).closest('[data-flip]'); if (!f) return;
    const c = f.closest(card) as HTMLElement | null; if (!c) return;
    const on = c.classList.toggle('flipped'); onFlip?.(c, on);
  });
}
