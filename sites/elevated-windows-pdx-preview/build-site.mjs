import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {load} from 'cheerio';
import {createWindowPreviewPage} from './window-preview-page.mjs';
import {createPrivacyPolicyPage} from './privacy-policy-page.mjs';
import {applyHomepageClarity} from './scripts/homepage-clarity.mjs';
import {applyWarrantyClarity} from './scripts/warranty-clarity.mjs';
import {applyAuthoredPortfolio} from './scripts/authored-portfolio.mjs';
import {addPdxBookingSection,routePdxBookingLinks,pdxBookingCSS,pdxBookingScript} from './scripts/pdx-booking.mjs';

const root=path.dirname(fileURLToPath(import.meta.url));
const dist=path.join(root,'dist');
const content=path.join(root,'content');
fs.copyFileSync(path.join(content,'website-clarity.css'),path.join(dist,'website-clarity.css'));
fs.copyFileSync(path.join(content,'privacy-policy.css'),path.join(dist,'privacy-policy.css'));
const horizontalBrandPath='/assets/brand/elevated-windows-horizontal.png';
const socialBrandPath='/assets/brand/elevated-windows-social.png';
const brandAssetAliases=new Map([
  ['/assets/migrated/a922256088a256eb639e.webp',horizontalBrandPath],
  ['/assets/migrated/21c429a8f4b3760a43c7.webp',horizontalBrandPath],
  ['/assets/migrated/50e0d5f3d2efd7753081.webp',socialBrandPath],
]);
fs.mkdirSync(path.join(dist,'assets/brand'),{recursive:true});
for(const filename of ['elevated-windows-horizontal.png','elevated-windows-social.png']){
  fs.copyFileSync(path.join(content,'brand',filename),path.join(dist,'assets/brand',filename));
}
const horizontalBrand=fs.readFileSync(path.join(content,'brand/elevated-windows-horizontal.png'));
if(horizontalBrand.length<24||!horizontalBrand.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('The reviewed horizontal business logo must be a PNG.');
const brandLogoDimensions={width:horizontalBrand.readUInt32BE(16),height:horizontalBrand.readUInt32BE(20)};
if(!brandLogoDimensions.width||!brandLogoDimensions.height)throw Error('The reviewed horizontal logo needs valid dimensions.');
const evidence=path.resolve(root,'../../outputs/pdx-cloudflare-source-2026-11-11/inventory');
const sourceOrigin='https://www.elevatedwindowspdx.com';
const previewOrigin='https://elevated-windows-pdx-preview.qua-van-nguyen.workers.dev';
const catalogOrigin='https://elevated-windows-catalogs.qua-van-nguyen.workers.dev';
const rows=JSON.parse(fs.readFileSync(path.join(evidence,'pages.json')));
const assets=JSON.parse(fs.readFileSync(path.join(content,'asset-manifest.json')));
const widgets=JSON.parse(fs.readFileSync(path.join(content,'widget-replacements.json')));
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize=v=>String(v||'').replaceAll('&amp;','&');
const assetByBase=new Map();
for(const [url,entry] of Object.entries(assets)){
  if(entry.status!=='downloaded')continue;
  try{const u=new URL(url,sourceOrigin);u.protocol='https:';u.search='';assetByBase.set(u.href,entry);}catch{}
}
const missingAssets=new Map();
function localAsset(value,pageURL){
  if(!value||/^(?:data:|blob:|#)/i.test(value))return value;
  const raw=normalize(value);let url;try{url=new URL(raw,pageURL);}catch{return value;}
  if(url.origin===sourceOrigin&&brandAssetAliases.has(url.pathname))return brandAssetAliases.get(url.pathname);
  const exact=assets[value]||assets[raw]||assets[url.href]||assets[url.href.replace(/^http:/,'https:')];
  const base=new URL(url);base.protocol='https:';base.search='';
  const entry=exact?.status==='downloaded'?exact:assetByBase.get(base.href);
  if(entry)return brandAssetAliases.get(entry.local_path)||entry.local_path;
  if(/squarespace|sqspcdn|elfsightcdn/.test(url.hostname))missingAssets.set(url.href,{page:pageURL});
  return value;
}
const pagePath=url=>new URL(url,sourceOrigin).pathname.replace(/\/$/,'')||'/';
const homeRow=rows.find(r=>r.path==='/');
const home$=load(fs.readFileSync(path.join(evidence,homeRow.htmlFile),'utf8'));
const logoSource=home$('header img').first().attr('src');
const customerResources=home$('.ewp-footer .ewp-footer-column').filter((i,e)=>home$(e).find('h3').first().text().trim()==='Customer Resources').find('ul').first();
if(customerResources.length!==1)throw Error('Expected authored Customer Resources footer links.');
if(!customerResources.find('a[href="/window-preview"]').length)customerResources.append('<li><a href="/window-preview">Try treatments on your photo</a></li>');
if(!customerResources.find('a[href="/privacy-policy"]').length)customerResources.append('<li><a href="/privacy-policy">Privacy Policy</a></li>');
const footerTagline=home$('.ewp-footer-brand h2');
if(footerTagline.length!==1)throw Error('Expected one authored business footer tagline.');
footerTagline.text('Custom blinds, shades, curtains & motorized window treatments.');
const footer=home$('.ewp-footer').prop('outerHTML');
if(!logoSource||!footer)throw Error('Expected original brand and authored footer.');
const footerStyles=home$('style').filter((i,e)=>home$(e).text().includes('.ewp-footer')).map((i,e)=>home$(e).text()).get().join('\n');
const nav=[['Home','/'],['About','/about'],['Services','/services'],['Products','/products'],['Portfolio','/portfolio'],['Book a Consultation','/book-a-consultation'],['FAQs','/faqs'],['Blog','/blog']];
const header=current=>`<a class="migration-skip" href="#page">Skip to content</a><header class="migration-header"><a href="/" class="migration-brand" aria-label="Elevated Windows PDX home"><img src="${localAsset(logoSource,sourceOrigin)}" alt="Elevated Windows PDX — Blinds, Shades &amp; Curtains" width="${brandLogoDimensions.width}" height="${brandLogoDimensions.height}" style="object-fit:cover;object-position:50% 50%"></a><button class="migration-menu" type="button" aria-label="Menu" aria-expanded="false" aria-controls="migration-nav">☰ <span>Menu</span></button><nav id="migration-nav" aria-label="Main navigation">${nav.map(([name,url])=>`<a href="${url}"${url===current?' aria-current="page"':''}>${name}</a>`).join('')}</nav></header>`;
const windowPreviewPromoRoutes=new Set(['/','/home','/products','/product-catalogs']);
const windowPreviewCallout='<section class="window-preview-callout" aria-labelledby="window-preview-promo-title"><div><h2 id="window-preview-promo-title">Your window. Your style.</h2><p>Explore shade styles and catalog colors on your own window photo, then plan the details with Qua.</p></div><a class="migration-button" href="/window-preview">Preview on your photo</a></section>';
const catalogManifest=JSON.parse(fs.readFileSync(path.resolve(root,'../elevated-windows-catalogs/source-manifest.json')));
const catalogRows=catalogManifest.catalogs;
const defaultCatalogNames={'elevated-windows-curtains':'New Catalog with Curtains','curtain-rod-options':'Curtains Rod Options','curtain-rail-options':'Curtains Rail Options'};
const catalogHTML=`<section class="migration-catalogs" aria-labelledby="catalog-title"><div class="migration-section-heading"><p>PRODUCT REFERENCES</p><h2 id="catalog-title">Product catalogs</h2><p>Browse the fabrics and hardware, then discuss your selections with Qua.</p></div><div class="migration-catalog-grid">${catalogRows.map(c=>{
  const title=c.display_title||c.title||defaultCatalogNames[c.name]||c.name.replaceAll('-',' ');
  const size=((c.served_bytes||c.bytes)/1048576).toFixed(1)+' MiB';
  const versionQuery=c.content_version?'?v='+encodeURIComponent(c.content_version):'';
  const viewPath=c.public_path+versionQuery;
  const downloadPath=(c.download_public_path||c.public_path.replace('/catalogs/','/downloads/'))+versionQuery;
  let cover='';
  if(c.cover_public_path){const from=path.resolve(root,'../elevated-windows-catalogs/dist'+c.cover_public_path);if(fs.existsSync(from)){const local='/assets/catalog-covers/'+path.basename(c.cover_public_path);fs.mkdirSync(path.join(dist,'assets/catalog-covers'),{recursive:true});fs.copyFileSync(from,path.join(dist,local));cover=`<img src="${local}" alt="${esc(title)} cover" loading="lazy" width="400" height="520">`;}}
  return `<article>${cover}<span>PDF · ${size}</span><h3>${esc(title)}</h3><div><a class="migration-button" href="${catalogOrigin+viewPath}" target="_blank" rel="noopener">Open catalog ↗</a><a href="${catalogOrigin+downloadPath}" download>Download PDF</a></div></article>`;
}).join('')}</div></section>`;

const schema=JSON.stringify({'@context':'https://schema.org','@graph':[
  {'@type':'Organization','@id':sourceOrigin+'/#business',name:'Elevated Windows PDX',url:sourceOrigin+'/',telephone:'+15039984348',email:'info@elevatedwindowspdx.com',logo:sourceOrigin+localAsset(logoSource,sourceOrigin),areaServed:['Portland metro, Oregon','Southwest Washington']},
  {'@type':'WebSite','@id':sourceOrigin+'/#website',url:sourceOrigin+'/',name:'Elevated Windows PDX',publisher:{'@id':sourceOrigin+'/#business'}}
]}).replaceAll('<','\\u003c');
const inlineHashes=new Set([createHash('sha256').update(schema).digest('base64')]);
const buildLog=[];
const correctedTitles={
  '/':'Portland Blinds, Shades & Curtains',
  '/home':'Portland Blinds, Shades & Curtains',
  '/honeycomb-shades':'Honeycomb Cellular Shades',
  '/zebra-shades':'Zebra Shades',
  '/roman-shades':'Roman Shades',
  '/sheer-shades':'Sheer Shades',
  '/roller-shades':'Roller Shades',
  '/aluminum-venetian-blinds':'Aluminum Venetian Blinds',
  '/faux-wood-blinds':'Faux Wood Blinds',
  '/curtains':'Custom Curtains',
  '/cleaning-instructions':'Window Treatment Care & Cleaning',
  '/terms-of-service':'Warranty & Terms of Service',
  '/products':'Custom Blinds, Shades & Curtains',
  '/blog/compare-custom-blind-shade-quotes-portland':'Compare Blind & Shade Quotes in Portland',
  '/cleaning-honeycomb-blinds':'How to Clean Honeycomb Blinds',
  '/cleaning-zebra-shades':'How to Clean Zebra Shades',
  '/cleanrollershades':'How to Clean Roller Shades',
  '/cleaning-roman-shades':'How to Clean Roman Shades',
  '/cleaning-shangri-la':'How to Clean Shangri-La Shades',
  '/cleaning-faux-blinds':'How to Clean Faux Wood Blinds',
  '/product-catalogs':'Window Treatment Product Catalogs',
  '/areas-we-serve':'Portland Metro & SW Washington Service Areas',
  '/portfolio/project-four-bej97-snr6k-9sbfl-mhazw':'Whole-Home Motorized Zebra Shades in Vancouver',
  '/portfolio/project-four-bej97-snr6k':'Drapes to Motorized Zebra Shades, Vancouver'
};
// Describe each page's actual content rather than repeating a site-wide fallback.
const correctedDescriptions={
  '/':'Custom blinds, shades and curtains in Portland metro and Vancouver, WA. Explore fabrics, motorized controls, professional measuring and installation.',
  '/home':'Custom blinds, shades and curtains in Portland metro and Vancouver, WA. Explore fabrics, motorized controls, professional measuring and installation.',
  '/honeycomb-shades':'Explore custom honeycomb cellular shades, cell sizes, light-control fabrics and cordless or motorized options for Portland metro and Southwest Washington.',
  '/zebra-shades':'Compare custom zebra shades with alternating sheer and solid fabric bands, flexible privacy control, and corded, cordless or motorized operation.',
  '/roman-shades':'Explore custom Roman shades with tailored fabric folds, patterns and textures, plus corded, cordless or motorized controls for your room.',
  '/sheer-shades':'Discover Shangri-La sheer shades that combine soft, filtered daylight with adjustable privacy. Explore fabrics and corded or motorized controls.',
  '/roller-shades':'Explore custom roller shades with light-filtering or blackout fabrics, a wide color selection, and corded, cordless or motorized controls.',
  '/terms-of-service':'Read Elevated Windows PDX terms for custom window treatments, including deposits, payments, cancellations, warranty, installation and product care.',
  '/cleaning-instructions':'Find product-specific cleaning and care instructions for roller, zebra, honeycomb, sheer and Roman shades, plus faux wood blinds.',
  '/aluminum-venetian-blinds':'Explore 26mm aluminum Venetian blinds with adjustable slats, moisture-resistant finishes and easy-care options for homes and commercial spaces.',
  '/faux-wood-blinds':'Discover custom faux wood blinds with a classic wood-look finish, moisture-resistant materials and adjustable slats for privacy and light control.',
  '/financing-options':'Explore financing options for custom window treatments and estimated monthly payments through Elevated Windows PDX\'s financing partner.',
  '/curtains':'Explore custom curtains and drapery with tailored sizing, fabric choices, and sheer, light-filtering or blackout options for your windows.',
  '/thank-you':'Your Elevated Windows PDX consultation is booked. Review what to expect, how to prepare and how to contact us with questions about your appointment.',
  '/cleaning-honeycomb-blinds':'Learn how to dust and care for honeycomb cellular shades while protecting their fabric, cell shape and operation. Read product-specific cleaning tips.',
  '/cleaning-zebra-shades':'Learn how to dust and care for zebra shades, including their alternating fabric bands, with gentle maintenance and deeper-cleaning guidance.',
  '/cleanrollershades':'Read roller shade care instructions for routine dusting, gentle spot cleaning and fabric maintenance. Follow the guidance for your shade material.',
  '/cleaning-roman-shades':'Find Roman shade care tips for dusting, fabric maintenance and careful cleaning. Keep the fabric and folds looking their best with regular upkeep.',
  '/cleaning-shangri-la':'Read care instructions for Shangri-La sheer shades, including gentle dusting and cleaning guidance for delicate sheer fabrics and vanes.',
  '/cleaning-faux-blinds':'Learn how to dust and clean faux wood blinds with product-specific care steps for slats, everyday maintenance and preserving their finish.',
  '/portfolio/project-three-8zgh7-xaks8-fx6w4-6awmp':'See commercial blackout roller shade installations at Monster Tea House and Nami Sushi and Ramen in Milwaukie, Oregon, designed to reduce sunset glare.',
  '/portfolio/project-three-8zgh7-xaks8':'View a roller shade installation in Tigard, Oregon, including a motorized shade with a solar panel connected to its charging port.',
  '/portfolio/project-three-8zgh7-xaks8-fx6w4':'See cordless zebra shades in Oregon City, Oregon, replacing top-down cellular shades with semi-blackout fabric for daylight and privacy.',
  '/portfolio/project-four-bej97-snr6k-9sbfl':'View six custom roller shades installed at Pho KT in Puyallup, Washington, using semi-blackout fabric to manage afternoon sun and glare.',
  '/portfolio/project-four-bej97-snr6k-9sbfl-mhazw':'See a whole-home motorized zebra shade installation in Vancouver, Washington, with custom shades for adjustable daylight and privacy throughout the home.',
  '/portfolio/project-four-bej97-snr6k-9sbfl-mhazw-ewtgs':'View custom zebra shades installed throughout a new construction home in West Linn, Oregon, combining filtered daylight, privacy and a modern finish.',
  '/portfolio/project-four-bej97-snr6k':'See before-and-after photos of heavy drapes replaced with motorized zebra shades in Vancouver, Washington, including sliding-door and bedroom solutions.',
  '/portfolio/project-four-bej97':'View a custom motorized roller shade installation in Vancouver, Washington, with a clean, minimal look and practical everyday light control.',
  '/portfolio/project-four':'See 25mm top-down, bottom-up honeycomb shades fitted to shallow window frames during a Portland, Oregon, home renovation.',
  '/portfolio/project-one-ephnc-x9tf6':'View motorized zebra shades installed in a Gresham, Oregon, living room and dining room to replace daily manual blind adjustments.',
  '/portfolio/project-two-llrgk-gjzdw':'See cordless zebra shades replacing outdated faux wood blinds in a Vancouver, Washington, home for a cleaner, more streamlined window treatment.',
  '/portfolio/project-four-bej97-snr6k-9sbfl-mhazw-ewtgs-tfhsc':'View 38mm top-down, bottom-up honeycomb shades installed in Troutdale, Oregon, for flexible privacy, natural light and an insulating cellular design.'
};
// Keep visible headings stable when a page's search-result title is revised.
const preservedPageHeadings={
  '/product-catalogs':'Product Catalogs',
  '/cleaning-shangri-la':'Cleaning Shangri-La',
  '/portfolio/project-four-bej97-snr6k-9sbfl-mhazw':'Motorized Zebra Shades - Vancouver, WA',
  '/portfolio/project-four-bej97-snr6k':'Motorized Zebra Shades - Vancouver, WA'
};

function carryAnchors($,element){return $(element).find('[id]').addBack('[id]').map((i,e)=>`<span id="${esc($(e).attr('id'))}" class="migration-anchor" aria-hidden="true"></span>`).get().join('');}
function imageSource($,image){return $(image).attr('data-src')||$(image).attr('data-image')||$(image).attr('src');}
function replaceGallery($,section,isHome){
  const seen=new Set();const cards=[];
  $(section).find('img').each((i,image)=>{
    const source=imageSource($,image);if(!source||source.startsWith('data:'))return;
    const key=source.split('?')[0];if(seen.has(key))return;seen.add(key);
    const figure=$(image).closest('figure');
    const rawCaption=figure.find('figcaption').text().trim()||$(image).attr('alt')||'';
    const caption=/\.(?:jpe?g|png|webp)$/i.test(rawCaption)?'':rawCaption;
    const link=$(image).closest('a').attr('href');
    const imageHTML=`<img src="${esc(source)}" alt="${esc(caption||'Window treatment detail')}" loading="lazy" decoding="async">`;
    const visual=link&&!/\.(?:jpe?g|png|webp)(?:\?|$)/i.test(link)?`<a href="${esc(link)}">${imageHTML}</a>`:`<button type="button" data-lightbox-src="${esc(source)}" data-lightbox-caption="${esc(caption)}" aria-label="Enlarge ${esc(caption||'project photo')}">${imageHTML}<span>View photo ↗</span></button>`;
    cards.push(`<figure>${visual}${caption?`<figcaption>${esc(caption)}</figcaption>`:''}</figure>`);
  });
  if(cards.length)$(section).replaceWith(`${carryAnchors($,section)}<section class="migration-gallery">${isHome?'<div class="migration-section-heading"><p>REAL PROJECTS</p><h2>Recent installations</h2><a href="/portfolio">View the portfolio ↗</a></div>':''}<div class="migration-photo-grid">${cards.join('')}</div></section>`);
}

function normalizeHomePhotoSections($,main){
  main.find('.page-section').each((i,element)=>{
    const section=$(element);
    const border=section.children('.section-border');
    const clipID=border.attr('style')?.match(/clip-path:\s*url\(["']?#([^"')]+)["']?\)/)?.[1];
    if(clipID){
      const clipPaths=main.find('[id]').filter((j,clip)=>$(clip).attr('id')===clipID).find('path');
      if(clipPaths.length&&clipPaths.toArray().every(clip=>/^M\s*0\s*,?\s*0\s*$/i.test($(clip).attr('d')||''))){
        // The hosted runtime generated divider geometry. Its initial zero-area
        // path must not hide the authored background in this static build.
        border.css('clip-path','none');
      }
    }
    const wrapper=section.children('.content-wrapper');
    const contentOnly=wrapper.clone();
    contentOnly.find('script,style,noscript,svg').remove();
    const hasContent=contentOnly.text().trim()||contentOnly.find('.fe-block,.sqs-block,img,video,iframe,audio,form,button,a[href],table').length;
    if(border.find('.section-background img').length&&wrapper.find('.fluid-engine').length&&!hasContent){
      section.addClass('migration-photo-panel');
    }
  });
}

function addHorizontalRows($,main,route){
  let count=0;
  const selectors=['.ewp-reviews__grid','.ewp-comparisons__grid','.portfolio-grid-basic'];
  if(route==='/'||route==='/home'||route.startsWith('/portfolio/'))selectors.push('.migration-photo-grid');
  main.find(selectors.join(',')).each((i,element)=>{
    const track=$(element);
    const itemCount=track.children().length;
    if(itemCount<2)return;
    const isReview=track.hasClass('ewp-reviews__grid');
    const isComparison=track.hasClass('ewp-comparisons__grid');
    const label=isReview?'customer reviews':isComparison?'before and after projects':'project photos';
    const id=track.attr('id')||`ewp-carousel-${++count}`;
    if(track.attr('id'))count++;
    track.attr({id,'data-ewp-carousel-track':'',tabindex:'0','aria-label':`${label}, browse left or right`}).addClass('ewp-carousel__track');
    track.wrap(`<div class="ewp-carousel${isComparison?' ewp-carousel--comparisons':''}" data-ewp-carousel></div>`);
    track.after(`<div class="ewp-carousel__controls"><button type="button" data-ewp-carousel-prev aria-label="Previous ${label}" aria-controls="${esc(id)}" disabled><span aria-hidden="true">←</span></button><span class="ewp-carousel__status" data-ewp-carousel-status aria-live="polite" aria-atomic="true">1 of ${itemCount}</span><button type="button" data-ewp-carousel-next aria-label="Next ${label}" aria-controls="${esc(id)}"><span aria-hidden="true">→</span></button></div>`);
  });
  return count;
}

for(const row of rows){
  const route=pagePath(row.url);const original=fs.readFileSync(path.join(evidence,row.htmlFile),'utf8');
  const $=load(original);
  applyHomepageClarity($,route);
  applyWarrantyClarity($,route);
  const originalMain=$('#page');
  if(!originalMain.length)throw Error('Missing main content '+row.url);
  const headStyles=$('head>style').filter((i,e)=>!$(e).text().includes('fonts-loading')).map((i,e)=>$(e).prop('outerHTML')).get().join('');
  const stylesheets=$('link[rel="stylesheet"]').map((i,e)=>$(e).attr('href')).get();
  const title=correctedTitles[route]?correctedTitles[route]+' — Elevated Windows PDX':$('title').text();
  const description=correctedDescriptions[route]||$('meta[name="description"]').attr('content')||$('meta[property="og:description"]').attr('content')||'Custom blinds, shades, curtains and installation in Portland metro and Southwest Washington.';
  const canonical=normalize($('link[rel="canonical"]').attr('href')||sourceOrigin+route).replace(/^http:/,'https:');
  const ogType=$('meta[property="og:type"]').attr('content')||'website';
  const ogSource=$('meta[property="og:image"]').attr('content')||logoSource;
  const ogLocal=localAsset(ogSource,row.url);
  const ogImage=ogLocal.startsWith('/')?sourceOrigin+ogLocal:ogLocal;
  const bodyClass=$('body').attr('class')||'';
  const bodyId=$('body').attr('id')||'';
  const extraMetadata=$('meta').filter((i,e)=>/^(?:google-site-verification|msvalidate\.01|author|article:|og:updated_time|twitter:)/.test($(e).attr('name')||$(e).attr('property')||'')).map((i,e)=>$(e).prop('outerHTML')).get().join('');
  const sourceSchemas=[];
  $('script[type="application/ld+json"]').each((i,e)=>{
    let value;try{value=JSON.parse($(e).text());}catch{return;}
    const type=value['@type'];
    if(!['Article','BlogPosting'].includes(type)&&!(route==='/faqs'&&type==='FAQPage'))return;
    const migrate=value=>{
      if(Array.isArray(value))return value.map(migrate);
      if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,migrate(v)]));
      if(typeof value==='string'&&/squarespace|sqspcdn/.test(value)){const local=localAsset(value,row.url);return local.startsWith('/')?sourceOrigin+local:value;}
      return value;
    };
    const payload=JSON.stringify(migrate(value)).replaceAll('<','\\u003c');
    inlineHashes.add(createHash('sha256').update(payload).digest('base64'));
    sourceSchemas.push(`<script type="application/ld+json">${payload}</script>`);
  });
  let hearthScript=null;
  originalMain.find('script').each((i,e)=>{const src=$(e).attr('src');if(src&&src.includes('widget.gethearth.com'))hearthScript=$(e).prop('outerHTML');});
  // Preserve the authored HTML/CSS, but replace external widget services.
  for(const [id,html] of Object.entries(widgets))originalMain.find(`.elfsight-app-${id}`).replaceWith(html);
  originalMain.find('.elfsight-app-d5aee60f-ebe7-404b-b693-f2d71686ca5b').replaceWith(catalogHTML);
  originalMain.find('.gallery-section').each((i,e)=>replaceGallery($,e,route==='/'||route==='/home'));
  originalMain.find('.user-items-list').each((i,section)=>{
    const items=$(section).find('.list-item').map((j,item)=>{
      const img=$(item).find('img').first();const link=$(item).find('a[href]').last();
      const name=$(item).find('.list-item-content__title').text().trim()||link.text().trim();
      if(!name||!link.attr('href'))return '';
      return `<article><a href="${esc(link.attr('href'))}">${img.length?`<img src="${esc(imageSource($,img))}" alt="${esc(img.attr('alt')||name)}" loading="lazy">`:''}<h3>${esc(name)}</h3><span>Explore options ↗</span></a></article>`;
    }).get().filter(Boolean);
    if(items.length)$(section).replaceWith(`${carryAnchors($,section)}<section class="migration-products"><div class="migration-section-heading"><p>CUSTOM WINDOW TREATMENTS</p><h2><a href="/products">Our Products ↗</a></h2></div><div class="migration-product-grid">${items.join('')}</div></section>`);
  });
  originalMain.find('script,noscript').remove();
  addPdxBookingSection($,originalMain,route);
  originalMain.find('img[src="YOUR-TOP-FINISH-IMAGE-URL"]').replaceWith('<p class="migration-product-note">Ask Qua to confirm the top finish options for your shade selection.</p>');
  if(route==='/'||route==='/home')normalizeHomePhotoSections($,originalMain);
  // The replacement header is in document flow, so no overlay-header spacer is needed.
  originalMain.find('.page-section').first().css('padding-top','0');
  if(!originalMain.find('h1').length){
    const displayTitle=preservedPageHeadings[route]||(route==='/'?'Elevated Windows PDX':title.replace(/\s*[—|].*$/,'').replace(/FAQs 1/,'Frequently Asked Questions').replace(/General 5/,route.split('/').at(-1).replaceAll('-',' ')));
    originalMain.prepend(`<div class="migration-page-title"><h1>${esc(displayTitle)}</h1></div>`);
  }
  const windowPreviewPromo=windowPreviewPromoRoutes.has(route);
  if(windowPreviewPromo){
    const catalogIntro=originalMain.find('.migration-catalogs .migration-section-heading').first();
    const firstSection=originalMain.find('.page-section').first();
    if(route==='/product-catalogs'&&catalogIntro.length)catalogIntro.after(windowPreviewCallout);
    else if(firstSection.length)firstSection.after(windowPreviewCallout);
    else originalMain.prepend(windowPreviewCallout);
  }
  const horizontalRows=addHorizontalRows($,originalMain,route);
  const mainHTML=originalMain.prop('outerHTML');
  const head=`<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="index,follow"><link rel="canonical" href="${esc(canonical)}"><meta property="og:site_name" content="Elevated Windows PDX"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="${esc(ogType)}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:image" content="${esc(ogImage)}"><link rel="icon" href="/favicon.svg" type="image/svg+xml">${stylesheets.map(url=>`<link rel="stylesheet" href="${localAsset(url,row.url)}">`).join('')}${headStyles}<style>${footerStyles}</style><link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/widgets.css">${windowPreviewPromo?'<link rel="stylesheet" href="/window-preview-promo.css">':''}${horizontalRows?'<link rel="stylesheet" href="/carousels.css"><script src="/carousels.js" defer></script>':''}${route==='/'?`<script type="application/ld+json">${schema}</script>`:''}<script src="/analytics.js" defer></script><script src="/site.js" defer></script><script src="/widgets.js" defer></script>`;
  const compiled=load(`<!doctype html><html lang="en"><head>${head}${extraMetadata}${sourceSchemas.join('')}</head><body id="${esc(bodyId)}" class="${esc(bodyClass)} migration-static">${header(route)}${mainHTML}${footer}<dialog id="migration-photo-dialog" aria-label="Project photograph"><button type="button" class="migration-dialog-close" aria-label="Close photo">Close ×</button><img alt=""><p></p></dialog>${hearthScript||''}</body></html>`);
  if(route==='/book-a-consultation')compiled('head').append('<link rel="stylesheet" href="/pdx-booking.css"><script src="/pdx-booking.js" defer></script>');
  compiled('img').each((i,e)=>{
    const img=compiled(e);const source=img.attr('data-src')||img.attr('data-image')||img.attr('src');
    if(source)img.attr('src',localAsset(source,row.url));
    img.removeAttr('srcset data-src data-image data-load data-parent-ratio data-image-resolution onload');
    if(!img.attr('alt'))img.attr('alt','');
    img.attr('decoding','async');
    if(!img.closest('.migration-header').length)img.attr('loading','lazy');
    img.addClass('loaded sqs-image-content-loaded');
  });
  compiled('[data-lightbox-src]').each((i,e)=>compiled(e).attr('data-lightbox-src',localAsset(compiled(e).attr('data-lightbox-src'),row.url)));
  compiled('meta[content]').each((i,e)=>{const node=compiled(e);const key=node.attr('name')||node.attr('property')||'';if(/image$/i.test(key)){const local=localAsset(node.attr('content'),row.url);if(local?.startsWith('/'))node.attr('content',sourceOrigin+local);}});
  compiled('meta[name="twitter:title"],meta[property="twitter:title"]').attr('content',title);
  compiled('meta[name="twitter:description"],meta[property="twitter:description"]').attr('content',description);
  compiled('[style],style').each((i,e)=>{
    const node=compiled(e);const attr=e.tagName==='style'?null:'style';let css=attr?node.attr(attr):node.text();
    css=css.replace(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/g,(whole,q,url)=>`url("${localAsset(url,row.url)}")`);
    if(attr)node.attr(attr,css);else node.text(css);
  });
  compiled('a[href]').each((i,e)=>{
    const a=compiled(e);const raw=a.attr('href');
    if(!raw||raw.startsWith('#')||/^(?:mailto:|tel:|sms:|javascript:)/i.test(raw))return;
    try{
      const u=new URL(normalize(raw),row.url);
      if(['www.elevatedwindowspdx.com','elevatedwindowspdx.com'].includes(u.hostname))a.attr('href',u.pathname+u.search+u.hash);
      // Hearth retired the original partner slug; retain the same organization.
      if(u.hostname==='app.gethearth.com'&&u.pathname==='/partners/elevated-windows-coverings')a.attr('href','https://app.gethearth.com/financing/58468');
    }catch{}
  });
  // Native static galleries and blog assets must not retain proprietary event code.
  compiled('*').each((i,e)=>{for(const key of Object.keys(e.attribs||{}))if(/^on[a-z]+$/i.test(key))compiled(e).removeAttr(key);});
  compiled('.sqs-announcement-bar-dropzone,.sqs-announcement-bar').remove();
  if(['/', '/home', '/about', '/faqs'].includes(route))compiled('head').append('<link rel="stylesheet" href="/website-clarity.css">');
  const html=compiled.html();
  const dest=path.join(dist,route==='/'?'index.html':route.slice(1)+'/index.html');fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,html);
  buildLog.push({route,canonical,title,description,source:row.url,source_sha256:row.sha256,output_bytes:Buffer.byteLength(html),sha256:createHash('sha256').update(html).digest('hex'),has_financing_script:Boolean(hearthScript)});
}
applyAuthoredPortfolio({root,dist,sourceOrigin,pages:buildLog});
const windowPreviewRoute='/window-preview';
const windowPreviewCanonical=sourceOrigin+windowPreviewRoute;
const windowPreviewHTML=createWindowPreviewPage({header:header(windowPreviewRoute),footer,footerStyles,origin:sourceOrigin});
const windowPreview$=load(windowPreviewHTML);
const windowPreviewTitle=windowPreview$('title').text().trim();
const windowPreviewDescription=windowPreview$('meta[name="description"]').attr('content')||'';
if(windowPreviewTitle!=='Window Photo Preview | Elevated Windows PDX'||windowPreview$('link[rel="canonical"]').attr('href')!==windowPreviewCanonical||!windowPreviewDescription||buildLog.some(page=>page.description===windowPreviewDescription))throw Error('Expected unique authored window preview SEO metadata.');
const windowPreviewDirectory=path.join(dist,'window-preview');
fs.mkdirSync(windowPreviewDirectory,{recursive:true});
fs.writeFileSync(path.join(windowPreviewDirectory,'index.html'),windowPreviewHTML);
buildLog.push({route:windowPreviewRoute,canonical:windowPreviewCanonical,title:windowPreviewTitle,description:windowPreviewDescription,source:'authored:window-preview-page.mjs',source_sha256:createHash('sha256').update(fs.readFileSync(path.join(root,'window-preview-page.mjs'))).digest('hex'),output_bytes:Buffer.byteLength(windowPreviewHTML),sha256:createHash('sha256').update(windowPreviewHTML).digest('hex'),has_financing_script:false});
const privacyRoute='/privacy-policy';
const privacyHTML=createPrivacyPolicyPage({header:header(privacyRoute),footer,footerStyles,origin:sourceOrigin});
const privacy$=load(privacyHTML);
fs.mkdirSync(path.join(dist,'privacy-policy'),{recursive:true});
fs.writeFileSync(path.join(dist,'privacy-policy/index.html'),privacyHTML);
buildLog.push({route:privacyRoute,canonical:sourceOrigin+privacyRoute,title:privacy$('title').text().trim(),description:privacy$('meta[name="description"]').attr('content'),source:'authored:privacy-policy-page.mjs',source_sha256:createHash('sha256').update(fs.readFileSync(path.join(root,'privacy-policy-page.mjs'))).digest('hex'),output_bytes:Buffer.byteLength(privacyHTML),sha256:createHash('sha256').update(privacyHTML).digest('hex'),has_financing_script:false});
fs.writeFileSync(path.join(dist,'pdx-booking.css'),pdxBookingCSS);
fs.writeFileSync(path.join(dist,'pdx-booking.js'),pdxBookingScript);
// Route only this exact PDX booking type through its measurable on-site embed.
// The explicit external fallback and every other regional destination stay intact.
for(const page of buildLog){
  const file=path.join(dist,page.route==='/'?'index.html':page.route.slice(1)+'/index.html');
  const $=load(fs.readFileSync(file,'utf8'));
  const routed=routePdxBookingLinks($);
  if(!routed)continue;
  const html=$.html();fs.writeFileSync(file,html);
  page.output_bytes=Buffer.byteLength(html);page.sha256=createHash('sha256').update(html).digest('hex');
  page.pdx_booking_links_routed=routed;
}
// Keep the existing Analytics loader and use the provider's Ads GTM bootstrap.
// Production-only; the local photo preview remains excluded from measurement.
fs.writeFileSync(path.join(dist,'analytics.js'),`(() => {
  if (!['www.elevatedwindowspdx.com', 'elevatedwindowspdx.com'].includes(window.location.hostname)) return;
  if (document.body.classList.contains('window-preview-page')) return;
  if (window.__ewpMeasurementLoaded) return;
  // A booking-confirmation URL is measurable only once after a verified
  // embedded booking. Direct visits and reloads must not become URL goals.
  if (window.location.pathname.replace(/\\/+$/, '') === '/thank-you') {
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
      const phoneNumber = destination.pathname.replace(/[().\\s-]/g, '');
      if (!['5039984348', '15039984348', '+15039984348'].includes(phoneNumber) || destination.search || destination.hash) return;
      conversionDestination = destinations.quaPhoneClick;
    } else {
      if (destination.origin !== bookingOrigin || destination.pathname.replace(/\\/$/, '') !== bookingPath || destination.username || destination.password) return;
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
`);
fs.writeFileSync(path.join(content,'page-manifest.json'),JSON.stringify({built_at_utc:new Date().toISOString(),origin:sourceOrigin,preview_origin:previewOrigin,pages:buildLog,missing_assets:[...missingAssets].map(([url,detail])=>({url,...detail}))},null,2)+'\n');
fs.writeFileSync(path.join(dist,'robots.txt'),`User-agent: *\nAllow: /\n\nSitemap: ${sourceOrigin}/sitemap.xml\n`);
const sitemapURLs=[...new Set(buildLog.map(p=>p.canonical))];
fs.writeFileSync(path.join(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+sitemapURLs.map(url=>`<url><loc>${esc(url)}</loc></url>`).join('\n')+'\n</urlset>\n');
fs.writeFileSync(path.join(dist,'_redirects'),'/honeycomb /honeycomb-shades 301\n/zebra /zebra-shades 301\n/roman /roman-shades 301\n/portfolio-1/project-four-bej97-snr6k-9sbfl-mhazw /portfolio/project-four-bej97-snr6k-9sbfl-mhazw 301\n/faqs-1 /faqs 301\n/-our-warranty-promise /terms-of-service 301\n');
fs.writeFileSync(path.join(dist,'_headers'),`/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: default-src 'self'; script-src 'self' ${[...inlineHashes].map(h=>`'sha256-${h}'`).join(' ')} https://widget.gethearth.com https://www.googletagmanager.com https://www.googleadservices.com https://www.google.com https://asset-tidycal.b-cdn.net; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: https://*.google-analytics.com https://*.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://pagead2.googlesyndication.com https://www.google.com; connect-src 'self' https://*.gethearth.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://pagead2.googlesyndication.com https://www.google.com https://ad.doubleclick.net; frame-src https://*.gethearth.com ${catalogOrigin} https://www.googletagmanager.com https://tidycal.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'none'\n${previewOrigin}/*\n  X-Robots-Tag: noindex, follow\nhttps://:version.elevated-windows-pdx-preview.qua-van-nguyen.workers.dev/*\n  X-Robots-Tag: noindex, follow\n/assets/*\n  Cache-Control: public, max-age=604800\n`);
fs.writeFileSync(path.join(dist,'404.html'),`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | Elevated Windows PDX</title><link rel="stylesheet" href="/site.css"></head><body><main class="migration-page-title"><h1>Page not found</h1><p><a href="/">Return to Elevated Windows PDX</a></p><p><a href="tel:5039984348">Call Qua: (503) 998-4348</a></p></main></body></html>`);
console.log(JSON.stringify({pages:buildLog.length,missing_assets:missingAssets.size,preview:previewOrigin}));
