import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root = process.cwd();
const out = path.join(root, 'outputs/pdx-cloudflare-source-2026-11-11/inventory');
const origin = 'https://www.elevatedwindowspdx.com';
await fs.mkdir(path.join(out, 'html'), {recursive:true});
const pages = new Map(), queue = [], queued = new Set(), sitemapDocs = [];
const decode = s => s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const strip = s => decode(s.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim());
const attr = (tag, key) => { const m = tag.match(new RegExp('\\b'+key+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i')); return m ? decode(m[1]??m[2]??m[3]??'') : ''; };
const privatePath = /(?:^|\/)(?:app|login|signin|sign-in|auth|account|api|admin|config|checkout|cart|customer-accounts)(?:\/|$)/i;
const normalize = raw => { try {const u = new URL(decode(raw), origin); if(!['www.elevatedwindowspdx.com','elevatedwindowspdx.com'].includes(u.hostname)||privatePath.test(u.pathname))return null; u.protocol='https:';u.hostname='www.elevatedwindowspdx.com';u.hash='';u.search='';return u.href;}catch{return null;} };
const enqueue = (url, source) => { const n=normalize(url);if(!n||queued.has(n)||queued.size>=180)return; const p=new URL(n).pathname; if(/\.[a-z0-9]+$/i.test(p)&&!p.endsWith('.html'))return;queued.add(n);queue.push({url:n,source}); };
async function fetchPublic(url){for(let i=0;i<2;i++){try{const r=await fetch(url,{signal:AbortSignal.timeout(40000),headers:{'User-Agent':'Mozilla/5.0 (compatible; public website migration inventory)'}});return {url,status:r.status,finalUrl:r.url,headers:Object.fromEntries(r.headers),body:await r.text()};}catch(e){if(i)return {url,status:0,error:String(e)};}}}
async function sitemap(url){if(sitemapDocs.some(x=>x.url===url))return;const r=await fetchPublic(url);sitemapDocs.push({...r,body:undefined});if(r.body){const name=new URL(url).pathname.replace(/[^a-z0-9.]/gi,'_')||'sitemap.xml';await fs.writeFile(path.join(out,name),r.body);const locs=[...r.body.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map(m=>decode(m[1]));if(/<sitemapindex/i.test(r.body)){for(const loc of locs){if(normalize(loc)&&loc.endsWith('.xml'))await sitemap(loc);}}else{for(const loc of locs)enqueue(loc,'current sitemap');}}}
const robots = await fetchPublic(origin+'/robots.txt');
if(robots.body) await fs.writeFile(path.join(out,'robots.txt'),robots.body);
await sitemap(origin+'/sitemap.xml');
const saved=JSON.parse(await fs.readFile(path.join(root,'outputs/shade-photo-library/staging/website/page-manifest.json'),'utf8'));
for(const p of saved)enqueue(p.url,'saved public-page manifest');
const areas=JSON.parse(await fs.readFile(path.join(root,'outputs/local-service-areas-2026-10-24/area-pages-ready.json'),'utf8'));
function scanObject(v){if(!v)return;if(typeof v==='string'){for(const m of v.matchAll(/https:\/\/www\.elevatedwindowspdx\.com[^\s"'<>]*/g))enqueue(m[0],'saved service-area record');}else if(Array.isArray(v))v.forEach(scanObject);else if(typeof v==='object'){if(typeof v.slug==='string')enqueue('/'+v.slug.replace(/^\//,''),'saved service-area slug');Object.values(v).forEach(scanObject);}}
scanObject(areas);
const publication=JSON.parse(await fs.readFile(path.join(root,'outputs/website-update-2026-10-24/publication-log.json'),'utf8'));scanObject(publication);
enqueue(origin,'homepage');
await fs.copyFile(path.join(root,'outputs/website-update-2026-10-24/redirects-after.txt'),path.join(out,'known-301-redirects.txt'));
await fs.writeFile(path.join(out,'capture-progress.json'),JSON.stringify({startedAt:new Date().toISOString(),queued:queue},null,2));
console.log('Initial public URL queue: '+queue.length);
async function processPage(item){
 const r=await fetchPublic(item.url), p=new URL(item.url).pathname;
 const rec={url:item.url,path:p,discoveredFrom:item.source,status:r.status,finalUrl:r.finalUrl,error:r.error};
 if(r.body&&/text\/html/i.test(r.headers['content-type']||'')){
  const html=r.body, id=crypto.createHash('sha256').update(item.url).digest('hex').slice(0,12), filename='html/'+id+'.html';
  await fs.writeFile(path.join(out,filename),html);rec.htmlFile=filename;rec.bytes=Buffer.byteLength(html);rec.sha256=crypto.createHash('sha256').update(html).digest('hex');
  rec.title=strip(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'');rec.meta={};
  for(const m of html.matchAll(/<meta\b[^>]*>/gi)){const key=attr(m[0],'name')||attr(m[0],'property');if(key)rec.meta[key]=attr(m[0],'content');}
  rec.canonical=[...html.matchAll(/<link\b[^>]*>/gi)].filter(m=>attr(m[0],'rel')==='canonical').map(m=>attr(m[0],'href'));
  rec.headings=[...html.matchAll(/<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m=>({level:m[1],text:strip(m[2])}));
  rec.anchors=[...new Set([...html.matchAll(/\bid\s*=\s*['"]([^'"]+)['"]/gi)].map(m=>decode(m[1])))];
  rec.links=[...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)].map(m=>({href:attr(m[0],'href'),label:strip(m[0])})).filter(x=>x.href);
  rec.scripts=[...new Set([...html.matchAll(/<script\b[^>]*>/gi)].map(m=>attr(m[0],'src')).filter(Boolean))];
  rec.stylesheets=[...html.matchAll(/<link\b[^>]*>/gi)].filter(m=>/stylesheet/i.test(attr(m[0],'rel'))).map(m=>attr(m[0],'href'));
  rec.iframes=[...html.matchAll(/<iframe\b[^>]*>/gi)].map(m=>({src:attr(m[0],'src'),title:attr(m[0],'title')}));
  rec.forms=[...html.matchAll(/<form\b[^>]*>/gi)].map(m=>({id:attr(m[0],'id'),action:attr(m[0],'action'),method:attr(m[0],'method'),class:attr(m[0],'class')}));
  rec.elfsight=[...html.matchAll(/<!--\s*Elfsight\s+([\s\S]*?)-->/gi)].map(m=>strip(m[1]));
  rec.elfsightIds=[...new Set([...html.matchAll(/elfsight-app-([a-f0-9-]{36})/gi)].map(m=>m[1]))];
  rec.images=[...html.matchAll(/<img\b[^>]*>/gi)].map(m=>({src:attr(m[0],'data-src')||attr(m[0],'src'),alt:attr(m[0],'alt'),srcset:attr(m[0],'srcset')||attr(m[0],'data-srcset')}));
  rec.externalLinks=[...new Set(rec.links.map(x=>x.href).filter(x=>/^https?:/i.test(x)&&!normalize(x)))];
  rec.jsonLd=[...html.matchAll(/<script\b[^>]*type=['"]application\/ld\+json['"][^>]*>([\s\S]*?)<\/script>/gi)].map(m=>{try{return JSON.parse(m[1]);}catch{return {parseError:true,text:m[1].slice(0,150)};}});
  if(r.status===200){for(const link of rec.links){const n=normalize(new URL(link.href,item.url).href);if(n)enqueue(n,'link from '+p);}}
 }
 pages.set(item.url,rec);console.log(`${r.status} ${p} (${rec.bytes||0} bytes)`);
}
while(queue.length){const batch=queue.splice(0,6);await Promise.allSettled(batch.map(processPage));await fs.writeFile(path.join(out,'pages.json'),JSON.stringify([...pages.values()],null,2));await fs.writeFile(path.join(out,'capture-progress.json'),JSON.stringify({updatedAt:new Date().toISOString(),captured:pages.size,remaining:queue},null,2));}
const records=[...pages.values()];
const summary={capturedAt:new Date().toISOString(),origin,total:records.length,statusCounts:records.reduce((a,p)=>(a[p.status]=(a[p.status]||0)+1,a),{}),pages:records.map(p=>({url:p.url,status:p.status,finalUrl:p.finalUrl,title:p.title,htmlFile:p.htmlFile})),widgetPages:records.filter(p=>p.elfsight?.length||p.elfsightIds?.length).map(p=>({url:p.url,types:p.elfsight,ids:p.elfsightIds})),formPages:records.filter(p=>p.forms?.length).map(p=>({url:p.url,forms:p.forms})),iframePages:records.filter(p=>p.iframes?.length).map(p=>({url:p.url,iframes:p.iframes})),externalServices:[...new Set(records.flatMap(p=>[...(p.externalLinks||[]),...(p.scripts||[]),...(p.iframes||[]).map(x=>x.src)]).map(x=>{try{return new URL(x).hostname}catch{return null}}).filter(Boolean))],sitemapDocs,robotsStatus:robots.status};
await fs.writeFile(path.join(out,'summary.json'),JSON.stringify(summary,null,2));
await fs.writeFile(path.join(out,'url-inventory.txt'),records.map(p=>`${p.status}\t${p.url}\t${p.title||''}\t${p.htmlFile||''}`).join('\n')+'\n');
console.log('COMPLETE '+JSON.stringify({total:summary.total,statusCounts:summary.statusCounts,widgetPages:summary.widgetPages,formPages:summary.formPages,iframePages:summary.iframePages,externalServices:summary.externalServices}));
