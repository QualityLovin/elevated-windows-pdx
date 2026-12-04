(() => {
  if (!['www.elevatedwindowspdx.com', 'elevatedwindowspdx.com'].includes(window.location.hostname)) return;
  if (document.body.classList.contains('window-preview-page')) return;
  if (window.__ewpMeasurementLoaded) return;
  // A booking-confirmation URL is measurable only once after a verified
  // embedded booking. Direct visits and reloads must not become URL goals.
  if (window.location.pathname.replace(/\/+$/, '') === '/thank-you') {
    const markerKey = 'ewp-pdx-booking-redirect-v1';
    let marker;
    try {
      const raw = window.sessionStorage.getItem(markerKey);
      window.sessionStorage.removeItem(markerKey);
      if (!raw || raw.length > 256) return;
      marker = JSON.parse(raw);
    } catch { return; }
    const age = Date.now() - marker?.issuedAt;
    if (!marker || typeof marker.id !== 'string' || !/^pdx-[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/.test(marker.id)
      || !Number.isSafeInteger(marker.issuedAt) || age < 0 || age > 10 * 60 * 1000) return;
  }
  window.__ewpMeasurementLoaded = true;

  const destinations = {
    analytics: 'G-735LM7KV7L',
    ads: 'AW-18609555227',
    adsContainer: 'GTM-NCNB7PLK',
    consultationBookingClick: 'AW-18609555227/G8h8CI-i_sMdEJuO3alF',
    quaPhoneClick: 'AW-18609555227/tMDrCKfP_sMdEJuO3alF'
  };
  const bookingOrigin = 'https://tidycal.com';
  const bookingPath = '/elevatedwindows/free-in-home-consultation';
  // Keep bounded campaign identifiers while dropping unrelated URL parameters.
  const sourceURL = new URL(window.location.href);
  const measurementURL = new URL(sourceURL.origin + sourceURL.pathname);
  const clickParameters = ['gclid', 'dclid', 'gbraid', 'wbraid', 'gclsrc'];
  const googleParameters = ['gad_source', 'gad_campaignid', 'gad_adgroupid'];
  const campaignParameters = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_id', 'utm_term', 'utm_content', 'utm_source_platform', 'utm_creative_format', 'utm_marketing_tactic'];
  for (const name of [...clickParameters, ...googleParameters, ...campaignParameters]) {
    const value = sourceURL.searchParams.get(name);
    if (!value) continue;
    const valid = clickParameters.includes(name) ? /^[A-Za-z0-9._~-]{1,256}$/.test(value)
      : googleParameters.includes(name) ? /^[0-9]{1,32}$/.test(value)
      : /^[A-Za-z0-9_.~ +:-]{1,128}$/.test(value);
    if (valid) measurementURL.searchParams.set(name, value);
  }
  const pageLocation = measurementURL.href;
  let pageReferrer = '';
  try {
    if (document.referrer) pageReferrer = new URL(document.referrer).origin;
  } catch {}
  const settings = {
    allow_ad_personalization_signals: false,
    allow_google_signals: false,
    page_location: pageLocation,
    page_referrer: pageReferrer
  };
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  // No enhanced-conversion contact data or personalized-advertising consent.
  window.gtag('consent', 'default', {ad_user_data: 'denied', ad_personalization: 'denied'});
  // The Ads container initializes immediately, so set shared privacy and URL
  // defaults before either vendor loader runs instead of relying on Ads config.
  window.gtag('set', settings);
  window.gtag('js', new Date());
  window.gtag('config', destinations.analytics, settings);
  window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + destinations.analytics;
  document.head.append(tag);
  const adsTag = document.createElement('script');
  adsTag.async = true;
  adsTag.src = 'https://www.googletagmanager.com/gtm.js?id=' + destinations.adsContainer;
  document.head.append(adsTag);

  // These measure booking-link or Qua phone-number clicks, not completed leads.
  // Do not intercept navigation or include link queries, text, or customer data.
  document.addEventListener('click', event => {
    if (event.isTrusted === false || (event.button !== undefined && event.button !== 0)) return;
    const link = event.target?.closest?.('a[href]');
    if (!link) return;
    let destination;
    try { destination = new URL(link.href, window.location.href); } catch { return; }
    let conversionDestination;
    if (destination.protocol === 'tel:') {
      const phoneNumber = destination.pathname.replace(/[().\s-]/g, '');
      if (!['5039984348', '15039984348', '+15039984348'].includes(phoneNumber) || destination.search || destination.hash) return;
      conversionDestination = destinations.quaPhoneClick;
    } else {
      if (destination.origin !== bookingOrigin || destination.pathname.replace(/\/$/, '') !== bookingPath || destination.username || destination.password) return;
      conversionDestination = destinations.consultationBookingClick;
    }
    window.gtag('event', 'conversion', {
      send_to: conversionDestination,
      value: 0,
      currency: 'USD',
      page_location: pageLocation,
      page_referrer: pageReferrer,
      transport_type: 'beacon'
    });
  }, {capture: true, passive: true});
})();
