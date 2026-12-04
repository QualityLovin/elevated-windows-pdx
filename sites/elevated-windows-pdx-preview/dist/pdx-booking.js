(() => {
  'use strict';
  const calendar = document.getElementById('pdx-booking-calendar');
  if (!calendar || window.__ewpPdxBookingLoaded) return;
  window.__ewpPdxBookingLoaded = true;
  const origin = 'https://tidycal.com';
  const path = '/elevatedwindows/free-in-home-consultation';
  const bookingType = '1312947';
  const completionLabel = 'AW-18609555227/QksGCKvr_sMdEJuO3alF';
  const storageKey = 'ewp-pdx-confirmed-booking-ids-v1';
  const redirectMarkerKey = 'ewp-pdx-booking-redirect-v1';
  const transactionPattern = /^pdx-[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/;
  const seen = new Set();
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      const raw = window[name]?.getItem(storageKey);
      if (!raw || raw.length > 8192) continue;
      const saved = JSON.parse(raw);
      if (Array.isArray(saved)) saved.slice(-50).forEach(id => {
        if (typeof id === 'string' && transactionPattern.test(id)) seen.add(id);
      });
    } catch {}
  }
  function remember(id) {
    seen.add(id);
    const ids = Array.from(seen).slice(-50);
    for (const name of ['localStorage', 'sessionStorage']) {
      try { window[name]?.setItem(storageKey, JSON.stringify(ids)); } catch {}
    }
  }
  // Register before loading the vendor embed; never inspect or transmit its
  // appointment times, customer details, answers, or complete message payload.
  window.addEventListener('message', event => {
    if (event.origin !== origin || event.data?.event !== 'bookingComplete') return;
    const frame = calendar.querySelector('iframe.tidycal-embed');
    if (!frame || event.source !== frame.contentWindow) return;
    let frameURL;
    try { frameURL = new URL(frame.src); } catch { return; }
    if (frameURL.origin !== origin || frameURL.pathname.replace(/\/$/, '') !== path) return;
    const booking = event.data?.data?.booking;
    if (!booking || String(booking.booking_type_id) !== bookingType) return;
    const rawId = booking.id;
    const id = typeof rawId === 'number' && Number.isSafeInteger(rawId) && rawId > 0 ? String(rawId)
      : typeof rawId === 'string' && rawId !== '0' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/.test(rawId) ? rawId : '';
    if (!id) return;
    const transactionId = 'pdx-' + id;
    if (seen.has(transactionId)) return;
    if (!['www.elevatedwindowspdx.com', 'elevatedwindowspdx.com'].includes(window.location.hostname)
      || document.body.classList.contains('window-preview-page') || typeof window.gtag !== 'function') return;
    try {
      window.gtag('event', 'conversion', {send_to: completionLabel, value: 0, currency: 'USD', transaction_id: transactionId});
      // Authorize only this booking's subsequent confirmation-page redirect.
      // No customer or appointment details are stored in this short-lived marker.
      try { window.sessionStorage.setItem(redirectMarkerKey, JSON.stringify({id: transactionId, issuedAt: Date.now()})); } catch {}
      // Consume the ID only after the conversion command was successfully queued.
      remember(transactionId);
    } catch {}
  });
  const placeholder = calendar.querySelector('div.tidycal-embed[data-path="elevatedwindows/free-in-home-consultation"]');
  if (!placeholder) return;
  if (typeof window.TidyCal?.init === 'function') {
    window.TidyCal.init(placeholder);
  } else {
    const embed = document.createElement('script');
    embed.src = 'https://asset-tidycal.b-cdn.net/js/embed.js';
    embed.async = true;
    document.head.append(embed);
  }
})();
