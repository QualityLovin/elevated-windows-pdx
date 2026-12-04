import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {load} from 'cheerio';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const sha=value=>createHash('sha256').update(value).digest('hex');
const outputFile=(dist,route)=>path.join(dist,route==='/'?'index.html':route.slice(1)+'/index.html');
const image=photo=>`<img src="${esc(photo.publicPath)}" alt="${esc(photo.alt)}" width="${photo.width}" height="${photo.height}" loading="lazy" decoding="async" class="loaded sqs-image-content-loaded">`;
const photoFigure=(photo,hero=false)=>`<figure${hero?' class="portfolio-project-hero"':''}><button type="button" class="portfolio-project-photo" data-lightbox-src="${esc(photo.publicPath)}" data-lightbox-caption="${esc(photo.caption)}" aria-label="Enlarge ${esc(photo.alt)}">${image(photo)}<span>Enlarge photo</span></button><figcaption>${esc(photo.caption)}</figcaption></figure>`;

function carousel(photos,project){
 const id='portfolio-photos-'+project.id;
 return `<section class="migration-gallery portfolio-project-gallery" aria-labelledby="project-gallery-title"><h2 id="project-gallery-title">Rooms and installation detail</h2><p>See the curtain layers in each room and a closer look at the ceiling-mounted tracks.</p><div class="ewp-carousel" data-ewp-carousel><div class="migration-photo-grid ewp-carousel__track" id="${esc(id)}" data-ewp-carousel-track tabindex="0" aria-label="project photos, browse left or right">${photos.map(photo=>photoFigure(photo)).join('')}</div><div class="ewp-carousel__controls"><button type="button" data-ewp-carousel-prev aria-label="Previous project photos" aria-controls="${esc(id)}" disabled>Previous</button><span class="ewp-carousel__status" data-ewp-carousel-status aria-live="polite" aria-atomic="true">1 of ${photos.length}</span><button type="button" data-ewp-carousel-next aria-label="Next project photos" aria-controls="${esc(id)}">Next</button></div></div></section>`;
}

function renderProject(template,project,origin){
 const $=load(template),canonical=origin+project.route,hero=project.photos.find(photo=>photo.id===project.heroPhotoId);
 const cta=project.callToAction||{title:'Planning curtains for your home?',description:'Talk with Qua about curtain layers, tracks and installation for your space.',label:'Request a consultation',href:'/book-a-consultation'};
 assert(['/services','/book-a-consultation'].includes(cta.href)&&['title','description','label'].every(key=>typeof cta[key]==='string'),'Use an existing relevant service or consultation destination.');
 assert(hero,'The project needs its reviewed hero photograph.');
 const setMeta=(key,value)=>{const selector=key.startsWith('og:')?`meta[property="${key}"]`:`meta[name="${key}"]`;const node=$(selector);if(node.length)node.attr('content',value);else $('head').append(`<meta ${key.startsWith('og:')?'property':'name'}="${esc(key)}" content="${esc(value)}">`)};
 $('title').text(project.title+' | Elevated Windows PDX');
 $('link[rel="canonical"]').attr('href',canonical);
 for(const [key,value] of Object.entries({description:project.description,'og:title':project.title+' | Elevated Windows PDX','og:description':project.description,'og:url':canonical,'og:type':'website','og:image':origin+hero.publicPath,'og:image:width':String(hero.width),'og:image:height':String(hero.height),'twitter:title':project.title+' | Elevated Windows PDX','twitter:description':project.description,'twitter:url':canonical,'twitter:image':origin+hero.publicPath,'twitter:card':'summary_large_image'}))setMeta(key,value);
 $('link[href^="/portfolio-projects.css"]').remove();$('head').append('<link rel="stylesheet" href="/portfolio-projects.css">');
 $('body').addClass('authored-portfolio-project');
 const main=$('main#page');assert.equal(main.length,1,'Expected one existing main landmark.');
  main.attr('class','portfolio-project-page').html(`<article><header class="portfolio-project-intro"><a class="portfolio-project-back" href="/portfolio">Back to portfolio</a><p class="portfolio-project-location">${esc(project.city)}</p><h1>${esc(project.title)}</h1>${project.paragraphs.map(paragraph=>`<p>${esc(paragraph)}</p>`).join('')}</header>${photoFigure(hero,true)}${carousel(project.photos.filter(photo=>photo.id!==hero.id),project)}<section class="portfolio-project-cta"><h2>${esc(cta.title)}</h2><p>${esc(cta.description)}</p><div><a class="migration-button" href="${esc(cta.href)}">${esc(cta.label)}</a><a href="/portfolio">Explore more projects</a></div></section></article>`);
 return $.html();
}

/** Extend the migrated portfolio without editing its immutable source capture. */
export function applyAuthoredPortfolio({root,dist,sourceOrigin,pages}){
 const manifestFile=path.join(root,'content/portfolio-projects.json');
 if(!fs.existsSync(manifestFile))return {projects:[],portfolioCardCount:null};
 const manifest=JSON.parse(fs.readFileSync(manifestFile,'utf8'));
 assert.equal(manifest.schemaVersion,1);assert(Array.isArray(manifest.projects));
 const portfolioFile=outputFile(dist,'/portfolio'),template=fs.readFileSync(portfolioFile,'utf8'),index=load(template),grid=index('#gridThumbs.portfolio-grid-basic');
 assert.equal(grid.length,1,'Expected the existing portfolio card carousel.');
 fs.copyFileSync(path.join(root,'content/portfolio-projects.css'),path.join(dist,'portfolio-projects.css'));
 const routes=new Set(),results=[];
 for(const project of manifest.projects){
  assert(/^\/portfolio\/[a-z0-9-]+$/.test(project.route)&&!routes.has(project.route),'Use one unique authored portfolio route.');routes.add(project.route);
  const prior=pages.find(page=>page.route===project.route);assert(!prior||prior.source?.startsWith('authored:'),'Do not replace an existing migrated project.');
  assert(typeof project.title==='string'&&typeof project.description==='string'&&typeof project.city==='string'&&Array.isArray(project.paragraphs)&&project.paragraphs.every(p=>typeof p==='string'));
  assert(Array.isArray(project.photos)&&project.photos.length>=2&&new Set(project.photos.map(photo=>photo.id)).size===project.photos.length);
  for(const photo of project.photos){
   assert(/^content\/portfolio\/[a-z0-9/-]+\.webp$/.test(photo.sourceFile)&&!photo.sourceFile.includes('..'));
   assert(/^\/assets\/portfolio\/[a-z0-9/-]+\.webp$/.test(photo.publicPath)&&!photo.publicPath.includes('..'));
   assert(typeof photo.alt==='string'&&photo.alt.trim()&&typeof photo.caption==='string'&&Number.isSafeInteger(photo.width)&&photo.width>0&&Number.isSafeInteger(photo.height)&&photo.height>0);
   const bytes=fs.readFileSync(path.join(root,photo.sourceFile));assert.equal(sha(bytes),photo.sha256,'Reviewed photo bytes changed.');
   const destination=path.join(dist,photo.publicPath);fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,bytes);
  }
  const html=renderProject(template,project,sourceOrigin),destination=outputFile(dist,project.route);fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,html);
  const row={route:project.route,canonical:sourceOrigin+project.route,title:project.title+' | Elevated Windows PDX',description:project.description,source:'authored:content/portfolio-projects.json#'+project.id,source_sha256:sha(JSON.stringify(project)),output_bytes:Buffer.byteLength(html),sha256:sha(html),has_financing_script:false};
  if(prior)Object.assign(prior,row);else pages.push(row);
  // The card keeps the existing portfolio grid's established shape and class names.
  grid.children('a').filter((i,element)=>index(element).attr('href')===project.route).remove();
  const hero=project.photos.find(photo=>photo.id===project.heroPhotoId);assert(hero);
  grid.prepend(`<a class="grid-item" href="${esc(project.route)}" data-authored-project="${esc(project.id)}"><div class="grid-image"><div class="grid-image-inner-wrapper">${image(hero)}</div></div><div class="portfolio-text"><h3 class="portfolio-title">${esc(project.title)}</h3></div></a>`);
  results.push({route:project.route,photos:project.photos.length,assetIds:project.photos.map(photo=>photo.assetId)});
 }
 const intro=index('main p').filter((i,element)=>index(element).text().trim().startsWith('Explore recent installs featuring')).first();
 if(manifest.projects.length&&intro.length)intro.text('Explore recent installs featuring curtains, zebra shades, roller shades, honeycomb blinds, faux wood blinds, motorized solutions, and commercial projects for homes and businesses.');
 const count=grid.children().length,controls=grid.parent('[data-ewp-carousel]').find('.ewp-carousel__controls');controls.find('[data-ewp-carousel-status]').text('1 of '+count);controls.find('[data-ewp-carousel-prev]').attr('disabled','');controls.find('[data-ewp-carousel-next]').removeAttr('disabled');
 const portfolioHtml=index.html();fs.writeFileSync(portfolioFile,portfolioHtml);
 const row=pages.find(page=>page.route==='/portfolio');assert(row);row.output_bytes=Buffer.byteLength(portfolioHtml);row.sha256=sha(portfolioHtml);
 return {projects:results,portfolioCardCount:count};
}

// A bounded incremental build is also available when existing deployed pages must stay byte-identical.
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dist=path.join(root,'dist'),file=path.join(root,'content/page-manifest.json'),manifest=JSON.parse(fs.readFileSync(file,'utf8'));
 const reconciled=[];
 for(const page of manifest.pages){const bytes=fs.readFileSync(outputFile(dist,page.route)),hash=sha(bytes);if(hash!==page.sha256)reconciled.push({route:page.route,previous_manifest_sha256:page.sha256,preserved_deployed_sha256:hash});page.output_bytes=bytes.length;page.sha256=hash;}
 const result=applyAuthoredPortfolio({root,dist,sourceOrigin:manifest.origin,pages:manifest.pages});manifest.built_at_utc=new Date().toISOString();fs.writeFileSync(file,JSON.stringify(manifest,null,2)+'\n');
 fs.writeFileSync(path.join(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...new Set(manifest.pages.map(page=>page.canonical))].map(url=>`<url><loc>${esc(url)}</loc></url>`).join('\n')+'\n</urlset>\n');
 const report={preparedAt:new Date().toISOString(),...result,pages:manifest.pages.length,reconciled_metadata_for_preserved_pages:reconciled,deployed:false};
 const reportIndex=process.argv.indexOf('--report');if(reportIndex>=0){assert(process.argv[reportIndex+1]);fs.writeFileSync(path.resolve(process.argv[reportIndex+1]),JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify(report));
}
