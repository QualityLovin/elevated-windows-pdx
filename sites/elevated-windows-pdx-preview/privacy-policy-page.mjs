const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));

export function createPrivacyPolicyPage({header, footer, footerStyles, origin}) {
  const title = 'Privacy Policy | Elevated Windows PDX';
  const description = 'How Elevated Windows PDX LLC handles contact information, Google Ads inquiries, consultation bookings, website analytics and your privacy choices.';
  const canonical = escapeHTML(origin + '/privacy-policy');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta name="robots" content="index,follow">
  <link rel="canonical" href="${canonical}">
  <meta property="og:site_name" content="Elevated Windows PDX">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${escapeHTML(origin)}/assets/brand/elevated-windows-social.png">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/site.css">
  <link rel="stylesheet" href="/privacy-policy.css">
  <style>${footerStyles}</style>
  <script src="/site.js" defer></script>
  <script src="/analytics.js" defer></script>
</head>
<body class="migration-static privacy-policy-page">
${header}
<main id="page" class="privacy-policy">
  <article aria-labelledby="privacy-title">
    <header class="privacy-policy-intro">
      <p class="privacy-policy-eyebrow">ELEVATED WINDOWS PDX LLC</p>
      <h1 id="privacy-title">Privacy Policy</h1>
      <p class="privacy-policy-date">Effective date: <time datetime="2026-12-02">December 2, 2026</time></p>
      <p>This policy explains how Elevated Windows PDX LLC ("we," "us," or "our") handles personal information when you visit elevatedwindowspdx.com, contact us, request a quote or consultation, or submit an inquiry through our advertising.</p>
    </header>

    <nav class="privacy-policy-nav" aria-label="Privacy policy contents">
      <a href="#information">Information we collect</a>
      <a href="#google-leads">Google Ads inquiries</a>
      <a href="#cookies">Cookies &amp; analytics</a>
      <a href="#choices">Your choices</a>
      <a href="#contact">Contact us</a>
    </nav>

    <section aria-labelledby="information">
      <h2 id="information">Information we collect</h2>
      <p>When you call, text, email, book a consultation, or submit an advertising lead form, we receive the information you provide. This may include your name, phone number, email address, service address or ZIP code, appointment preferences, and details about your window treatment project. If you send us project photos or measurements directly, those become part of your inquiry.</p>
      <p>Our hosting and analytics providers also process technical information when you browse the site, such as network and device information, pages visited, referral sources, and interactions. See "Cookies and website analytics" below.</p>
    </section>

    <section aria-labelledby="use">
      <h2 id="use">How we use information</h2>
      <p>We use information to respond to inquiries, discuss products and pricing, prepare estimates, schedule consultations and installation, fulfill orders, provide customer support and warranty service, and maintain related business records. We also use website activity information to understand how visitors find and use our site and to improve our website and advertising.</p>
    </section>

    <section aria-labelledby="google-leads">
      <h2 id="google-leads">Google Ads lead forms</h2>
      <p>If you submit a lead form through one of our Google ads, Google shares the information you choose to submit with Elevated Windows PDX LLC. Depending on the form, this may include your name, email address, phone number, ZIP code, and answers about your project.</p>
      <p>We use those details to follow up by phone, text, or email about your request, answer questions, provide an estimate, and arrange a consultation. You can ask us to stop further inquiry follow-up using the contact details below. Google's handling of information on its services is described in <a href="https://policies.google.com/privacy">Google's Privacy Policy</a>.</p>
    </section>

    <section aria-labelledby="sharing">
      <h2 id="sharing">Service providers and information sharing</h2>
      <p>Information may be shared with service providers and the team members helping with your request, to the extent needed for scheduling, communications, estimates, order fulfillment, installation, hosting, analytics, or other business support. For a project outside our primary service area, this may include the regional contact assisting with your project.</p>
      <p>We may also disclose information when required by law or to protect legal rights, safety, or the security of our services.</p>
      <ul>
        <li><strong>Online booking:</strong> Our Portland-area consultation page embeds Qua's specific TidyCal booking calendar, with an external-calendar link as a fallback. TidyCal processes information you enter there and makes it available to us for your appointment. Its embedded calendar can notify our page that a booking was completed.</li>
        <li><strong>Financing:</strong> Our financing page includes Hearth's tools and links. Hearth and participating lenders handle information you enter into their financing services under their own policies.</li>
        <li><strong>Other websites:</strong> Catalogs, review sites, social platforms, and other external destinations may have their own privacy practices. Review the provider's policy before submitting information.</li>
      </ul>
    </section>

    <section aria-labelledby="cookies">
      <h2 id="cookies">Cookies, analytics and ad measurement</h2>
      <p>The website is hosted through Cloudflare, which processes technical request information to deliver and protect the site. We use Google Analytics to understand website activity and Google Ads measurement to understand whether advertising leads to consultation booking-link clicks, clicks to call Qua, or completed bookings for Portland-area consultations through the embedded calendar. These services can use cookies and similar identifiers to measure visits, pages viewed, referral sources, ad interactions, device and browser details, general location, and interactions. A booking-link click is not a confirmed appointment, and a phone-number click is not a connected call.</p>
      <p>Our website tracking configuration disables personalized-advertising signals and enhanced conversion contact-data collection. Our conversion events do not include your name, email address, phone number, project details, appointment time, or photo. For a completed embedded booking, we use an opaque booking identifier to avoid counting it twice; a short list of those identifiers can be kept in your browser's local or session storage. A temporary session marker containing only that identifier and its creation time allows one confirmation-page measurement within ten minutes of the verified booking. Direct visits and reloads do not qualify. We remove unrelated query parameters and fragments from the page address supplied by this tracking configuration, retain limited campaign and advertising identifiers for attribution, and use only the referring website's origin.</p>
      <p>Learn <a href="https://policies.google.com/technologies/partner-sites">how Google uses information from sites that use its services</a>. You can manage or delete cookies in your browser, use <a href="https://tools.google.com/dlpage/gaoptout">Google's Analytics opt-out browser add-on</a> where supported, and review advertising preferences in <a href="https://myadcenter.google.com/">Google My Ad Center</a>. Browser settings may affect some third-party features.</p>
    </section>

    <section aria-labelledby="photos">
      <h2 id="photos">Your window photo preview</h2>
      <p>Photos you select in our <a href="/window-preview">window photo preview</a> are processed locally on your device. The preview tool does not upload your selected photo to us or an AI service. Downloading a preview saves the image to your device. If you separately send us a photo by email, text, or another service, we receive it through that channel.</p>
    </section>

    <section aria-labelledby="retention">
      <h2 id="retention">Retention and security</h2>
      <p>We retain information as needed to handle your request, provide services and warranty support, maintain business records, and meet applicable legal obligations or resolve disputes. Retention depends on the type of information and the reason it is held. No internet transmission or storage method can be guaranteed completely secure. Please avoid sending sensitive financial or identity documents by ordinary email or text.</p>
    </section>

    <section aria-labelledby="choices">
      <h2 id="choices">Your choices and privacy requests</h2>
      <p>You can contact us to update your details, ask about the information you have provided, request deletion, or ask us to stop follow-up or marketing communications. Depending on applicable law, you may have additional rights to access, correct, or delete personal information or opt out of certain uses. We may need to verify your identity and retain records required for legal, transaction, or warranty purposes.</p>
      <p>For text or email follow-up, you can reply asking us to stop. Privacy requests can also be sent to <a href="mailto:info@elevatedwindowspdx.com?subject=Privacy%20request">info@elevatedwindowspdx.com</a> or made by phone at <a href="tel:+15039984348">(503) 998-4348</a>.</p>
    </section>

    <section aria-labelledby="updates">
      <h2 id="updates">Policy updates</h2>
      <p>We may update this policy as our services or practices change. The effective date above identifies the current version.</p>
    </section>

    <section class="privacy-policy-contact" aria-labelledby="contact">
      <h2 id="contact">Contact us</h2>
      <p><strong>Elevated Windows PDX LLC</strong><br>Qua Nguyen<br>Serving the Portland metro and Southwest Washington</p>
      <p><a href="mailto:info@elevatedwindowspdx.com">info@elevatedwindowspdx.com</a><br><a href="tel:+15039984348">(503) 998-4348</a></p>
    </section>
  </article>
</main>
${footer}
</body>
</html>`;
}
