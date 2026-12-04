(() => {
  'use strict';
  function initializeCarousels() {
    document.querySelectorAll('[data-ewp-carousel]').forEach((carousel) => {
      if (carousel.dataset.ewpCarouselReady) return;
      const track = carousel.querySelector('[data-ewp-carousel-track]');
      const previous = carousel.querySelector('[data-ewp-carousel-prev]');
      const next = carousel.querySelector('[data-ewp-carousel-next]');
      const status = carousel.querySelector('[data-ewp-carousel-status]');
      if (!track || !previous || !next || !status) return;
      const cards = Array.from(track.children);
      if (!cards.length) return;
      carousel.dataset.ewpCarouselReady = 'true';
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      let frame = null;
      let statusTimer = null;
      const update = () => {
        frame = null;
        const max = Math.max(0, track.scrollWidth - track.clientWidth);
        previous.disabled = track.scrollLeft <= 2;
        next.disabled = track.scrollLeft >= max - 2;
        const bounds = track.getBoundingClientRect();
        const visible = cards.map((card, index) => {
          const rect = card.getBoundingClientRect();
          return rect.left >= bounds.left - 3 && rect.right <= bounds.right + 3 ? index : -1;
        }).filter(index => index >= 0);
        // A partially shown card is a hint that more content is available.
        // Announce the fully visible range without reading every scroll frame.
        if (!visible.length) {
          const closest = cards.reduce((best, card, index) => {
            const distance = Math.abs(card.getBoundingClientRect().left - bounds.left);
            return distance < best.distance ? { index, distance } : best;
          }, { index: 0, distance: Infinity });
          visible.push(closest.index);
        }
        const first = visible[0] + 1;
        const last = visible[visible.length - 1] + 1;
        const message = `${first === last ? first : `${first}–${last}`} of ${cards.length}`;
        window.clearTimeout(statusTimer);
        statusTimer = window.setTimeout(() => {
          if (status.textContent !== message) status.textContent = message;
        }, 120);
      };
      const schedule = () => {
        if (frame === null) frame = window.requestAnimationFrame(update);
      };
      const behavior = () => reducedMotion.matches ? 'instant' : 'smooth';
      const step = direction => {
        const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 0;
        const width = cards[0].getBoundingClientRect().width + gap;
        track.scrollBy({ left: direction * width, behavior: behavior() });
      };
      previous.addEventListener('click', () => step(-1));
      next.addEventListener('click', () => step(1));
      track.addEventListener('scroll', schedule, { passive: true });
      track.addEventListener('keydown', event => {
        // Keep arrows inside comparison sliders, links and other controls native.
        if (event.target !== track || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          step(event.key === 'ArrowLeft' ? -1 : 1);
        } else if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault();
          track.scrollTo({ left: event.key === 'Home' ? 0 : track.scrollWidth, behavior: behavior() });
        }
      });
      if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(track);
      else window.addEventListener('resize', schedule, { passive: true });
      track.querySelectorAll('img').forEach(image => image.addEventListener('load', schedule, { once: true }));
      update();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeCarousels, { once: true });
  else initializeCarousels();
})();
