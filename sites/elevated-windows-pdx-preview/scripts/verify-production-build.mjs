import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {load} from 'cheerio';
import {verifyAnalyticsSource} from './verify-analytics.mjs';
import {verifyBookingSource} from './verify-booking.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.join(root,'dist');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'content/page-manifest.json')));
const headers=fs.readFileSync(path.join(dist,'_headers'),'utf8');
const issues=[];
const checks=[];
const localFile=url=>path.join(dist,new URL(url,'https://www.elevatedwindowspdx.com').pathname);
let resourceChecks=0,inlineScripts=0,sourceVerificationMeta=0;
for(const page of manifest.pages){
  const file=path.join(dist,page.route==='/'?'index.html':page.route.slice(1)+'/index.html');
  const html=fs.readFileSync(file,'utf8');const $=load(html);
  const check={route:page.route,hash_matches:crypto.createHash('sha256').update(html).digest('hex')===page.sha256,canonical:$('link[rel="canonical"]').attr('href'),indexable:!(/noindex/i.test($('meta[name="robots"]').attr('content')||'')),analytics_loader:$('script[src="/analytics.js"]').length===1,preview_head_references:/elevated-windows-pdx-preview\.qua-van-nguyen\.workers\.dev/.test($('head').html())};
  if(!check.hash_matches||check.canonical!==page.canonical||!check.indexable||!check.analytics_loader||check.preview_head_references)issues.push(check);
  for(const node of $('script:not([src])').toArray()){
    inlineScripts++;
    const hash=crypto.createHash('sha256').update($(node).text()).digest('base64');
    if(!headers.includes("'sha256-"+hash+"'"))issues.push({route:page.route,inline_csp_hash_missing:hash});
  }
  for(const node of $('script[src],link[rel="stylesheet"],img[src]').toArray()){
    const src=$(node).attr('src')||$(node).attr('href');
    if(!src.startsWith('/'))continue;
    resourceChecks++;
    if(!fs.existsSync(localFile(src)))issues.push({route:page.route,missing_resource:src});
  }
  sourceVerificationMeta+=$('meta[name="google-site-verification"],meta[name="msvalidate.01"]').length;
  if($('[onload],[onclick],[onerror]').length)issues.push({route:page.route,inline_handlers:true});
  checks.push(check);
}
const sitemap=fs.readFileSync(path.join(dist,'sitemap.xml'),'utf8');
const sitemapURLs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
const expectedURLs=[...new Set(manifest.pages.map(p=>p.canonical))];
if(sitemapURLs.length!==expectedURLs.length||expectedURLs.some(u=>!sitemapURLs.includes(u)))issues.push({sitemap_mismatch:true});
const robots=fs.readFileSync(path.join(dist,'robots.txt'),'utf8');
if(!robots.includes('Sitemap: https://www.elevatedwindowspdx.com/sitemap.xml')||/Disallow:\s*\//i.test(robots))issues.push({robots_invalid:true});
if(!headers.includes('https://elevated-windows-pdx-preview.qua-van-nguyen.workers.dev/*\n  X-Robots-Tag: noindex, follow'))issues.push({preview_noindex_missing:true});
const headerRules=headers.split(/\n(?=[^\s])/);
if(headerRules.some(rule=>rule.startsWith('/*\n')&&/X-Robots-Tag/i.test(rule)))issues.push({global_noindex_header:true});
const gaSource=fs.readFileSync(path.join(dist,'analytics.js'),'utf8');
const analyticsChecks=verifyAnalyticsSource(gaSource,headers);
issues.push(...analyticsChecks.issues);
const bookingChecks=verifyBookingSource(fs.readFileSync(path.join(dist,'pdx-booking.js'),'utf8'),headers,manifest.pages.map(page=>({route:page.route,html:fs.readFileSync(path.join(dist,page.route==='/'?'index.html':page.route.slice(1)+'/index.html'),'utf8')})),gaSource);
issues.push(...bookingChecks.issues);
const report={checked_at_utc:new Date().toISOString(),pages:checks.length,sitemap_canonical_urls:sitemapURLs.length,duplicate_canonical_routes:manifest.pages.filter(p=>p.route==='/home').map(p=>({route:p.route,canonical:p.canonical})),local_resource_checks:resourceChecks,inline_script_hashes_verified:inlineScripts,source_verification_meta_tags_preserved:sourceVerificationMeta,search_console_note:'Source capture contains no Google/MS verification meta tags; preserve DNS verification records during domain cutover.',analytics:analyticsChecks,booking:bookingChecks,pages_checked:checks,issues};
const out=process.argv[2]?path.resolve(process.argv[2]):path.resolve(root,'../../outputs/pdx-cloudflare-cutover-2026-11-11/production-build-verification.json');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({pages:checks.length,sitemap_canonical_urls:sitemapURLs.length,local_resource_checks:resourceChecks,analytics_cases_verified:analyticsChecks.cases.length,booking_cases_verified:bookingChecks.cases.length,issues}));
if(issues.length)process.exitCode=1;
