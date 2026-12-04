(() => {
  'use strict';
  function initializeComparisons() {
    document.querySelectorAll('[data-ewp-comparison]').forEach((comparison) => {
      if (comparison.dataset.ewpReady) return;
      const range = comparison.querySelector('input[type="range"]');
      const stage = comparison.querySelector('[data-ewp-stage]');
      const output = comparison.querySelector('[data-ewp-output]');
      if (!range || !stage) return;
      comparison.dataset.ewpReady = 'true';
      const update = () => {
        const position = Math.max(0, Math.min(100, Number(range.value) || 0));
        stage.style.setProperty('--ewp-position', `${position}%`);
        range.setAttribute('aria-valuetext', `${position}% before image, ${100 - position}% after image`);
        if (output) output.textContent = `${position}% before / ${100 - position}% after`;
      };
      range.addEventListener('input', update);
      range.addEventListener('change', update);
      update();

      // Native range controls retain keyboard and touch support. The image also
      // accepts horizontal dragging while allowing vertical page scrolling.
      let gesture = null;
      const moveTo = (clientX) => {
        const rect = stage.getBoundingClientRect();
        if (!rect.width) return;
        range.value = String(Math.round(100 * Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))));
        update();
      };
      stage.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: event.pointerType === 'mouse' };
        if (gesture.dragging) moveTo(event.clientX);
        stage.setPointerCapture?.(event.pointerId);
      });
      stage.addEventListener('pointermove', (event) => {
        if (!gesture || gesture.id !== event.pointerId) return;
        const dx = Math.abs(event.clientX - gesture.x);
        const dy = Math.abs(event.clientY - gesture.y);
        if (!gesture.dragging && dx > 8 && dx > dy) gesture.dragging = true;
        if (gesture.dragging) moveTo(event.clientX);
      });
      stage.addEventListener('pointerup', (event) => {
        if (!gesture || gesture.id !== event.pointerId) return;
        if (gesture.dragging || Math.abs(event.clientY - gesture.y) < 8) moveTo(event.clientX);
        gesture = null;
      });
      stage.addEventListener('pointercancel', () => { gesture = null; });
      stage.addEventListener('lostpointercapture', () => { gesture = null; });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeComparisons, { once: true });
  else initializeComparisons();
})();
