import fs from 'node:fs/promises';
import syncFs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import * as cheerio from 'cheerio';

const site=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const workspace=path.resolve(site,'../..');
const inventory=path.join(workspace,'outputs/pdx-cloudflare-source-2026-11-11/inventory');
const output=path.join(site,'dist/assets/migrated');
const manifestFile=path.join(site,'content/asset-manifest.json');
const reportFile=path.join(site,'content/asset-localization-report.json');
await fs.mkdir(output,{recursive:true});
await fs.mkdir(path.dirname(manifestFile),{recursive:true});
const pages=JSON.parse(await fs.readFile(path.join(inventory,'pages.json'),'utf8'));
const entries=new Map(), aliases=new Map(), jobs=new Map();
const manifest={};
const counts={requests:0,completed:0,failed:0,downloadedBytes:0};
const bannerOnly=process.argv.includes('--hearth-banner-only');
let active=0, waiting=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const decode=s=>String(s).replace(/&amp;/g,'&').replace(/&#38;/g,'&').replace(/&#x26;/gi,'&');
const extensions={'text/css':'.css','image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','image/gif':'.gif','image/svg+xml':'.svg','image/avif':'.avif','font/woff2':'.woff2','font/woff':'.woff','application/font-woff':'.woff','application/x-font-ttf':'.ttf','font/ttf':'.ttf','font/otf':'.otf'};
const hostAllowed=h=>/(?:^|\.)(?:squarespace\.com|squarespace-cdn\.com|sqspcdn\.com|elfsightcdn\.com|gstatic\.com|googleapis\.com|typekit\.net)$/.test(h)||h==='app.gethearth.com';
function normalize(raw,base,kind){
 if(/^(?:data:|#|%23)/i.test(String(raw).trim()))return null;
 let u;try{u=new URL(decode(raw).trim(),base);}catch{return null;}
 if(!['https:','http:'].includes(u.protocol)||!hostAllowed(u.hostname))return null;
 if(u.hostname==='app.gethearth.com'&&(kind!=='image'||!u.pathname.startsWith('/contractor_images/')))return null;
 u.protocol='https:';u.hash='';
 if(kind==='image'&&/(?:squarespace\.com|squarespace-cdn\.com)$/.test(u.hostname)&&!u.pathname.endsWith('.svg')){
  u.searchParams.delete('format');u.searchParams.delete('width');u.searchParams.set('format','1500w');
 }
 return u.href;
}
function addAlias(key,canonical){if(!key)return;let set=aliases.get(canonical);if(!set){set=new Set();aliases.set(canonical,set);}set.add(key);set.add(decode(key));set.add(canonical);if(entries.has(canonical))for(const alias of set)manifest[alias]=entries.get(canonical);}
function checkpoint(){syncFs.writeFileSync(manifestFile,JSON.stringify(manifest,null,2));syncFs.writeFileSync(reportFile,JSON.stringify({updatedAt:new Date().toISOString(),...counts,uniqueAssets:jobs.size,activeNetworkRequests:active,failures:[...entries.values()].filter(e=>e.status==='failed')},null,2));}
async function network(url){while(active>=4)await new Promise(r=>waiting.push(r));active++;try{counts.requests++;const response=await fetch(url,{signal:AbortSignal.timeout(45000),headers:{'User-Agent':'Mozilla/5.0 (compatible; owner-authorized public website archive)'}});if(!response.ok)throw new Error('HTTP '+response.status);const len=Number(response.headers.get('content-length'));if(len>26000000)throw new Error('Asset exceeds 26 MB bound');const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>26000000)throw new Error('Asset exceeds 26 MB bound');return {bytes,mime:(response.headers.get('content-type')||'application/octet-stream').split(';')[0].trim(),fetched_url:response.url};}finally{active--;waiting.shift()?.();}}
function imageSize(b,mime){try{
 if(mime==='image/png')return {width:b.readUInt32BE(16),height:b.readUInt32BE(20)};
 if(mime==='image/gif')return {width:b.readUInt16LE(6),height:b.readUInt16LE(8)};
 if(mime==='image/jpeg'){let i=2;while(i<b.length-9){if(b[i++]!==255)continue;const marker=b[i++];if(marker===216||marker===217)continue;const size=b.readUInt16BE(i);if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker))return {height:b.readUInt16BE(i+3),width:b.readUInt16BE(i+5)};if(size<2)break;i+=size;}}
 if(mime==='image/webp'&&b.subarray(12,16).toString()==='VP8X')return {width:1+b.readUIntLE(24,3),height:1+b.readUIntLE(27,3)};
 }catch{}return {};
}
async function localize(raw,base,kind='image',parents=[]){
 const canonical=normalize(raw,base,kind);if(!canonical)return null;addAlias(raw,canonical);
 if(jobs.has(canonical)){if(parents.includes(canonical))return entries.get(canonical);return jobs.get(canonical);}
 const pathname=new URL(canonical).pathname;
 let ext=kind==='css'?'.css':path.extname(pathname).toLowerCase();if(!/^\.[a-z0-9]{2,5}$/.test(ext))ext=kind==='image'?'.jpg':'.asset';
 const record={local_path:'/assets/migrated/'+hash(canonical).slice(0,20)+ext,source_url:canonical,observed_url:raw,status:'pending',kind};entries.set(canonical,record);for(const alias of aliases.get(canonical))manifest[alias]=record;
 const task=(async()=>{try{
  let got;for(let attempt=0;attempt<2;attempt++){try{got=await network(canonical);break;}catch(e){if(attempt)throw e;await sleep(250);}}
  if(got.mime==='text/html')throw new Error('Unexpected HTML instead of asset');
  const actualExt=extensions[got.mime]||ext;record.local_path='/assets/migrated/'+hash(canonical).slice(0,20)+actualExt;
  let bytes=got.bytes;
  if(kind==='css'||got.mime==='text/css'){
   let css=bytes.toString('utf8');const references=[];
   for(const m of css.matchAll(/url\(\s*(['"]?)([^'"\)]+)\1\s*\)/g)){if(!/^(?:data:|#)/.test(m[2].trim()))references.push({raw:m[2].trim(),whole:m[0]});}
   for(const m of css.matchAll(/@import\s+(['"])([^'"]+)\1/g))references.push({raw:m[2],whole:m[0],import:true});
   const replacement=await Promise.all(references.map(async ref=>{
    const refKind=ref.import||/\.css(?:[?#]|$)/i.test(ref.raw)?'css':/\.(?:woff2?|ttf|otf|eot)(?:[?#]|$)/i.test(ref.raw)?'font':'image';
    const resource=await localize(ref.raw,canonical,refKind,[...parents,canonical]);return {ref,resource};}));
   for(const {ref,resource} of replacement){if(resource?.status==='failed'||!resource?.local_path)continue;css=css.split(ref.whole).join(ref.import?'@import "'+resource.local_path+'"':'url("'+resource.local_path+'")');}
   bytes=Buffer.from(css);record.localized_references=replacement.filter(r=>r.resource?.status!=='failed'&&r.resource?.local_path).length;
  }
  await fs.writeFile(path.join(site,'dist',record.local_path),bytes);
  Object.assign(record,{status:'downloaded',mime:got.mime,bytes:bytes.length,sha256:hash(bytes),original_sha256:hash(got.bytes),fetched_url:got.fetched_url,...imageSize(bytes,got.mime)});
  if(kind==='image'&&canonical.includes('format=1500w'))record.transform='Squarespace public CDN format=1500w; original observation retained in manifest aliases';
  counts.completed++;counts.downloadedBytes+=bytes.length;
 }catch(e){record.status='failed';record.error=String(e);counts.failed++;}
  if((counts.completed+counts.failed)%15===0){checkpoint();console.log(JSON.stringify({...counts,uniqueAssets:jobs.size}));}return record;})();
 jobs.set(canonical,task);return task;
}
const requested=[];
function request(raw,base,kind){if(raw&&normalize(raw,base,kind))requested.push({raw,base,kind});}
// This narrow mode extends the existing manifest without refetching its assets.
if(bannerOnly){
 const existing=JSON.parse(await fs.readFile(manifestFile,'utf8'));
 for(const [alias,entry]of Object.entries(existing)){
  manifest[alias]=entry;
  if(entry.status==='downloaded'){
   if(!entries.has(entry.source_url)){entries.set(entry.source_url,entry);jobs.set(entry.source_url,Promise.resolve(entry));counts.completed++;counts.downloadedBytes+=entry.bytes;}
   addAlias(alias,entry.source_url);
  }
 }
}
for(const page of pages){
 if(bannerOnly&&page.path!=='/financing-options')continue;
 const raw=await fs.readFile(path.join(inventory,page.htmlFile),'utf8');const $=cheerio.load(raw);
 if(bannerOnly){$('img[src]').each((_,el)=>{const src=$(el).attr('src');if(src?.startsWith('https://app.gethearth.com/contractor_images/'))request(src,page.url,'image');});continue;}
 $('link[rel="stylesheet"]').each((_,el)=>request($(el).attr('href'),page.url,'css'));
 $('img,source,video').each((_,el)=>{const e=$(el);for(const key of ['src','data-src','data-image','poster','data-poster']){const value=e.attr(key);if(value&&(!['video','source'].includes(el.tagName)||!/\.(mp4|webm|m3u8)(?:[?#]|$)/i.test(value)))request(value,page.url,'image');}for(const key of ['srcset','data-srcset']){for(const candidate of (e.attr(key)||'').split(',')){request(candidate.trim().split(/\s+/)[0],page.url,'image');}}});
 $('[data-image],[data-src],[data-image-url]').each((_,el)=>{for(const key of ['data-image','data-src','data-image-url'])request($(el).attr(key),page.url,'image');});
 $('meta[property="og:image"],meta[name="twitter:image"]').each((_,el)=>request($(el).attr('content'),page.url,'image'));
 $('[style]').each((_,el)=>{for(const m of ($(el).attr('style')||'').matchAll(/url\(\s*['"]?([^'"\)]+)['"]?\s*\)/g))request(m[1],page.url,'image');});
 $('style').each((_,el)=>{for(const m of ($(el).html()||'').matchAll(/url\(\s*['"]?([^'"\)]+)['"]?\s*\)/g))request(m[1],page.url,'image');});
 for(const script of $('script[type="application/ld+json"]').toArray()){for(const m of ($(script).html()||'').matchAll(/https?:[^"\s]+\.(?:jpe?g|png|webp|gif|svg)(?:\?[^"\s]*)?/gi))request(m[0],page.url,'image');}
}
console.log('Observed asset references: '+requested.length);
await Promise.allSettled(requested.map(r=>localize(r.raw,r.base,r.kind)));
// Ensure every observed image format variant is present as an exact lookup key.
for(const req of requested){const canonical=normalize(req.raw,req.base,req.kind);if(canonical&&entries.has(canonical))addAlias(req.raw,canonical);}
checkpoint();
console.log('COMPLETE '+JSON.stringify({...counts,uniqueAssets:jobs.size,manifestAliases:Object.keys(manifest).length,manifest:manifestFile}));
