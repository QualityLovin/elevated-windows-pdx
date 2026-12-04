export const pdxBookingURL='https://tidycal.com/elevatedwindows/free-in-home-consultation';
export const pdxBookingAnchor='/book-a-consultation#pdx-booking';

export function addPdxBookingSection($,main,route){
  if(route!=='/book-a-consultation')return;
  const grid=main.find('.ewp-booking-grid');
  const qua=grid.find('.ewp-booking-card-primary');
  if(grid.length!==1||qua.length!==1||!qua.text().includes('Qua Nguyen'))throw Error('Expected the existing Qua/partner consultation cards.');
  grid.after(`<section id="pdx-booking" class="ewp-pdx-booking" aria-labelledby="pdx-booking-heading">
    <p class="ewp-booking-kicker">PORTLAND METRO &amp; SOUTHWEST WASHINGTON</p>
    <h2 id="pdx-booking-heading">Book your free consultation with Qua</h2>
    <p>Choose a time for an in-home consultation for new custom blinds, shades or curtains. For installation of treatments you already own, call or text Qua for a separate quote.</p>
    <div id="pdx-booking-calendar"><div class="tidycal-embed" data-path="elevatedwindows/free-in-home-consultation"></div></div>
    <p class="ewp-pdx-booking-fallback"><a href="${pdxBookingURL}" data-pdx-booking-fallback target="_blank" rel="noopener noreferrer">Open booking calendar in a new tab</a></p>
    <noscript><p>Use the booking-calendar link above, or call/text Qua at 503-998-4348.</p></noscript>
  </section>`);
}

export function routePdxBookingLinks($){
  let changed=0;
  $('a[href]').each((i,element)=>{
    const link=$(element);
    if(link.attr('href')!==pdxBookingURL||link.is('[data-pdx-booking-fallback]'))return;
    link.attr('href',pdxBookingAnchor).removeAttr('target rel');changed++;
  });
  return changed;
}

export const pdxBookingCSS=`#pdx-booking{scroll-margin-top:100px;margin:28px 0;padding:32px;border:1px solid rgba(53,76,63,.14);border-radius:28px;background:#f8f4ec;color:#24342b}#pdx-booking h2{margin:0 0 16px;font-family:Georgia,"Times New Roman",serif;font-size:34px;line-height:1.2;color:#354c3f}#pdx-booking>p{font-size:16px;line-height:1.7}#pdx-booking-calendar{margin:24px 0;min-width:0}#pdx-booking-calendar iframe{display:block;min-height:500px;max-width:100%}#pdx-booking .ewp-pdx-booking-fallback{margin-bottom:0}#pdx-booking a{color:#354c3f;text-underline-offset:3px}#pdx-booking a:focus-visible{outline:3px solid #e0a859;outline-offset:4px}@media(max-width:640px){#pdx-booking{padding:20px 14px;border-radius:20px}#pdx-booking h2{font-size:28px}}\n`;

export const pdxBookingScript=String.raw`(() => {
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
`;
