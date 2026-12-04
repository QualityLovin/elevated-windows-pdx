/** Focused, repeatable improvements to the authored homepage and its /home alias. */
export function applyHomepageClarity($, route) {
  if (!['/', '/home'].includes(route)) return;
  const hero = $('.ewp-home-hero .ewp-hero-copy');
  if (hero.length !== 1) throw Error('Expected one homepage introduction: ' + route);
  const buttons = hero.find('.ewp-hero-buttons');
  if (buttons.length !== 1 || buttons.find('a[href="https://tidycal.com/elevatedwindows/free-in-home-consultation"]').length !== 1) throw Error('The existing consultation button must be preserved.');
  if (!hero.find('.ewp-hero-contact').length) buttons.after(`<div class="ewp-hero-contact" aria-label="Contact Qua"><p><strong>Call or text Qua: <a href="tel:5039984348">503-998-4348</a></strong></p><div><a href="tel:5039984348" aria-label="Call Qua">Call</a><a href="sms:5039984348" aria-label="Text Qua">Text</a><a href="mailto:info@elevatedwindowspdx.com" aria-label="Email Qua">Email</a></div><p>Text is best while I’m measuring or installing.</p></div>`);
  const groups = $('.ewp-trust-row, .ewp-why-badges');
  if (groups.length !== 2) throw Error('Expected both homepage warranty badge groups.');
  groups.each((_, group) => {
    const badge = $(group).children('span, a').filter((_, item) => /^(Limited Lifetime Warranty|Limited Lifetime Product Warranty)$/.test($(item).text().trim()));
    if (badge.length !== 1) throw Error('Expected one warranty badge in each homepage group.');
    badge.replaceWith('<a class="ewp-warranty-badge" href="/terms-of-service#warranty-repairs">Limited Lifetime Product Warranty</a>');
    if (!$(group).next('.ewp-warranty-summary').length) $(group).after('<p class="ewp-warranty-summary">For qualifying residential products in Oregon &amp; Washington. Motors: 5 years. Installation workmanship: 1 year. <a href="/terms-of-service#warranty-repairs">View warranty coverage and exclusions</a>.</p>');
  });
}
