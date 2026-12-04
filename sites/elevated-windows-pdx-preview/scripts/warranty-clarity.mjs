const WARRANTY_HREF = '/terms-of-service#warranty-repairs';
const normal = value => String(value || '').replace(/\s+/g, ' ').trim();
const exactlyOne = (selection, description) => {
  if (selection.length !== 1) throw new Error(`Warranty clarity expected one ${description}; found ${selection.length}.`);
  return selection;
};

const coverageHtml = '<p>Yes. For custom window treatments installed in Oregon and Washington under normal residential use, we offer a limited lifetime product warranty for the original purchaser while they own the home at the original installation address. Motors and motorized components are covered for 5 years; installation workmanship is covered for 1 year.</p>'
  + `<p class="ewp-policy-clarity">Texas and California have separate regional coverage. <a class="ewp-policy-clarity-link" href="${WARRANTY_HREF}">Read the full warranty terms, exclusions and claim instructions.</a></p>`;
const exclusionsHtml = '<p>The warranty does not cover damage caused by misuse, accidents, improper cleaning, excessive moisture, pets, unauthorized repairs, or other conditions outside normal residential use.</p>'
  + `<p class="ewp-policy-clarity">Products installed in commercial or high-use environments are excluded unless coverage is otherwise stated in writing. <a class="ewp-policy-clarity-link" href="${WARRANTY_HREF}">See the full warranty exclusions.</a></p>`;
const repairsHtml = '<p>Repair service is available only for window treatments purchased through Elevated Windows PDX. If you purchased your products from us, contact Qua with photos and a brief description of the issue. Include your order details so we can identify the product. Coverage depends on the product, the issue and the applicable warranty terms; please check with us before assuming a repair or service visit is included.</p>'
  + `<p class="ewp-policy-clarity">Qualifying warranty repairs or replacements include parts and labor. Removal, reinstallation or shipping charges may apply; travel charges may apply for service calls beyond 30 miles of Portland, Oregon. <a class="ewp-policy-clarity-link" href="${WARRANTY_HREF}">Review the warranty terms before arranging service.</a></p>`;

function replaceTextNodes(node, pattern, replacement) {
  let count = 0;
  if (node.type === 'text') {
    const before = node.data;
    node.data = before.replace(pattern, replacement);
    return before === node.data ? 0 : 1;
  }
  for (const child of node.children || []) count += replaceTextNodes(child, pattern, replacement);
  return count;
}

/** Clarify summaries using the existing policy; the actual Terms route is never changed. */
export function applyWarrantyClarity($, route) {
  const report = {route, changed: false, warrantyLink: WARRANTY_HREF, aboutCards: 0, faqAnswers: 0, schemaAnswersUpdated: 0, schemaAnswersAdded: 0, correctedNameTextNodes: 0};
  if (route !== '/about' && route !== '/faqs') return report;

  if (route === '/about') {
    const wrap = exactlyOne($('#page .ewp-warranty-wrap'), 'About warranty section');
    const cards = wrap.find('.ewp-warranty-card');
    const primary = exactlyOne(cards.filter((i, element) => normal($(element).find('h3').first().text()) === 'Oregon & Washington'), 'Oregon/Washington warranty card');
    exactlyOne(primary.find('.ewp-warranty-sub'), 'product warranty label').text('Limited Lifetime Product Warranty');
    const bullets = primary.find('li');
    if (bullets.length !== 4) throw new Error('Warranty clarity expected the four existing Oregon/Washington coverage bullets.');
    bullets.first().text('Covers product defects in materials or workmanship under normal residential use');
    if (!/5 years/.test(bullets.eq(1).text()) || !/1 year/.test(bullets.eq(2).text())) throw new Error('Review the existing motor and installation warranty periods before rebuilding.');
    const other = exactlyOne(cards.filter((i, element) => normal($(element).find('h3').first().text()) === 'Texas & California'), 'Texas/California warranty card');
    if (normal(other.find('.ewp-warranty-sub').text()) !== '3-Year Limited Warranty') throw new Error('Review the existing Texas/California warranty before rebuilding.');
    const grid = exactlyOne(wrap.find('.ewp-warranty-grid'), 'regional warranty grid');
    const summaryHtml = '<div id="pdx-warranty-summary-note" class="ewp-warranty-summary-note ewp-policy-clarity" role="note">'
      + '<p>For Oregon and Washington, lifetime product coverage applies while the original purchaser owns the home at the original installation address. Commercial or high-use coverage must be stated in writing.</p>'
      + `<p>Removal, reinstallation, shipping or travel charges may apply to warranty service. <a class="ewp-policy-clarity-link" href="${WARRANTY_HREF}">View full warranty terms and claim instructions.</a></p></div>`;
    const oldNote = wrap.find('#pdx-warranty-summary-note');
    if (oldNote.length > 1) throw new Error('Duplicate About warranty summary note.');
    if (oldNote.length) oldNote.replaceWith(summaryHtml); else grid.after(summaryHtml);
    exactlyOne(wrap.find('.ewp-reorder-box > p'), 'About reorder explanation').text('If you are not fully satisfied with your custom order, we offer a one-time 40% discount on a replacement order of the same product type within 30 days of the original installation date. This allows changes to color, size or style and may require new measurements.');
    const texas = exactlyOne($('#page .ewp-region-card').filter((i, element) => normal($(element).find('.ewp-region-label').text()) === 'TEXAS'), 'Texas regional team card');
    report.correctedNameTextNodes = replaceTextNodes(texas[0], /\bDominic\b/g, 'Dominik');
    report.aboutCards = cards.length;
    report.changed = true;
    return report;
  }

  const answers = new Map([
    ['Do your products come with a warranty?', coverageHtml],
    ['What is not covered under the warranty?', exclusionsHtml],
    ['Do you offer window-treatment repairs?', repairsHtml],
  ]);
  const plainAnswers = new Map();
  for (const [question, html] of answers) {
    const item = exactlyOne($('#page .ewp-faq-item').filter((i, element) => normal($(element).find('.ewp-faq-question span').first().text()) === question), `FAQ question: ${question}`);
    const answer = exactlyOne(item.find('.ewp-faq-answer'), `FAQ answer: ${question}`);
    answer.html(html).attr('data-warranty-clarity', '2026-11-24');
    plainAnswers.set(question, answer.find('p').map((i, element) => normal($(element).text())).get().join(' '));
    report.faqAnswers++;
  }

  let faqPageCount = 0;
  const visit = value => {
    if (Array.isArray(value)) { for (const child of value) visit(child); return; }
    if (!value || typeof value !== 'object') return;
    if (value['@type'] === 'FAQPage' || Array.isArray(value['@type']) && value['@type'].includes('FAQPage')) {
      faqPageCount++;
      if (!Array.isArray(value.mainEntity)) throw new Error('FAQ warranty schema must contain the existing question list.');
      for (const [question, text] of plainAnswers) {
        const matches = value.mainEntity.filter(entry => normal(entry.name) === question);
        if (matches.length > 1) throw new Error(`Duplicate FAQ schema question: ${question}`);
        if (matches.length) {
          const entry = matches[0];
          if (!entry.acceptedAnswer || typeof entry.acceptedAnswer !== 'object' || Array.isArray(entry.acceptedAnswer)) throw new Error(`Unexpected FAQ answer schema: ${question}`);
          entry.acceptedAnswer.text = text;
          report.schemaAnswersUpdated++;
        } else {
          value.mainEntity.push({'@type': 'Question', name: question, acceptedAnswer: {'@type': 'Answer', text}});
          report.schemaAnswersAdded++;
        }
      }
      return;
    }
    for (const child of Object.values(value)) visit(child);
  };
  $('script[type="application/ld+json"]').each((i, element) => {
    const original = $(element).text();
    let value;
    try { value = JSON.parse(original); } catch {
      if (/FAQPage/.test(original)) throw new Error('Review invalid FAQ structured data before rebuilding.');
      return;
    }
    const before = faqPageCount;
    visit(value);
    if (faqPageCount !== before) $(element).text(JSON.stringify(value).replaceAll('<', '\\u003c'));
  });
  if (faqPageCount !== 1) throw new Error(`Warranty clarity expected one FAQPage schema; found ${faqPageCount}.`);
  report.changed = true;
  return report;
}
