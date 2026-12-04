import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {load} from 'cheerio';
import {verifyAnalyticsSource} from './verify-analytics.mjs';
import {verifyBookingSource} from './verify-booking.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const origin=process.argv[2]||'https://elevated-windows-pdx-preview.qua-van-nguyen.workers.dev';
const production=['www.elevatedwindowspdx.com','elevatedwindowspdx.com'].includes(new URL(origin).hostname);
const manifest=JSON.parse(fs.readFileSync(path.join(root,'content/page-manifest.json')));
const results=[];const failures=[];let cursor=0;
await Promise.all(Array.from({length:6},async()=>{
  while(cursor<manifest.pages.length){
    const page=manifest.pages[cursor++];
    try{
      const response=await fetch(origin+page.route);const html=await response.text();const $=load(html);
      const result={route:page.route,status:response.status,sha256:crypto.createHash('sha256').update(html).digest('hex'),matches_local:crypto.createHash('sha256').update(html).digest('hex')===page.sha256,canonical:$('link[rel="canonical"]').attr('href'),noindex:/noindex/i.test((response.headers.get('x-robots-tag')||'')+' '+($('meta[name="robots"]').attr('content')||'')),h1_count:$('h1').length,title:$('title').text(),external_widget_scripts:$('script[src]').map((i,e)=>$(e).attr('src')).get().filter(v=>/elfsight|squarespace|sqspcdn/.test(v)),analytics_loader:$('script[src="/analytics.js"]').length===1,preview_metadata_references:/elevated-windows-pdx-preview\.qua-van-nguyen\.workers\.dev/.test($('head').html())};
      results.push(result);if(result.status!==200||!result.matches_local||result.noindex===production||!result.canonical?.startsWith('https://www.elevatedwindowspdx.com')||!result.h1_count||result.external_widget_scripts.length||!result.analytics_loader||result.preview_metadata_references)failures.push(result);
    }catch(error){failures.push({route:page.route,error:String(error)});}
  }
}));
const redirects=[];
for(const [from,to] of [['/honeycomb','/honeycomb-shades'],['/zebra','/zebra-shades'],['/roman','/roman-shades']]){const r=await fetch(origin+from,{redirect:'manual'});const location=r.headers.get('location');const valid=r.status===301&&new URL(location,origin).pathname.replace(/\/$/,'')===to;redirects.push({from,status:r.status,location,valid});if(!valid)failures.push({redirect:from,status:r.status,location});}
const notFound=await fetch(origin+'/missing-page-migration-check');if(notFound.status!==404)failures.push({missing_page_status:notFound.status});
const robots=await fetch(origin+'/robots.txt');const robotsText=await robots.text();if(robots.status!==200||!robotsText.includes('Sitemap: https://www.elevatedwindowspdx.com/sitemap.xml')||/Disallow:\s*\//i.test(robotsText))failures.push({robots_status:robots.status,robots_text:robotsText});
const sitemap=await fetch(origin+'/sitemap.xml');const xml=await sitemap.text();const expectedURLs=[...new Set(manifest.pages.map(p=>p.canonical))];const publishedURLs=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);if(sitemap.status!==200||expectedURLs.length!==publishedURLs.length||expectedURLs.some(u=>!publishedURLs.includes(u)))failures.push({sitemap_status:sitemap.status,expected_urls:expectedURLs.length,published_urls:publishedURLs.length});
const analytics=await fetch(origin+'/analytics.js');const analyticsText=await analytics.text();const localAnalytics=fs.readFileSync(path.join(root,'dist/analytics.js'),'utf8');const analyticsHashMatches=crypto.createHash('sha256').update(analyticsText).digest('hex')===crypto.createHash('sha256').update(localAnalytics).digest('hex');if(analytics.status!==200||!analyticsHashMatches||!analyticsText.includes("'G-735LM7KV7L'")||!analyticsText.includes("'AW-18609555227'")||!analyticsText.includes("'AW-18609555227/G8h8CI-i_sMdEJuO3alF'")||!analyticsText.includes("'AW-18609555227/tMDrCKfP_sMdEJuO3alF'")||!analyticsText.includes("'www.elevatedwindowspdx.com', 'elevatedwindowspdx.com'"))failures.push({analytics_status:analytics.status,hash_matches_local:analyticsHashMatches,expected_ids_and_host_guard:false});
if(!analyticsText.includes("'GTM-NCNB7PLK'")||!analyticsText.includes("https://www.googletagmanager.com/gtm.js?id=")||!analyticsText.includes("window.gtag('set', settings)")||analyticsText.includes("window.gtag('config', destinations.ads"))failures.push({ads_provider_bootstrap_missing_or_legacy_config_present:true});
const liveCsp=analytics.headers.get('content-security-policy')||'';for(const required of ['https://www.googleadservices.com','https://googleads.g.doubleclick.net','https://pagead2.googlesyndication.com','https://www.google.com','https://ad.doubleclick.net'])if(!liveCsp.includes(required))failures.push({csp_missing_ads_origin:required});
// Execute only local VM mocks against the fetched code; no Google hits or bookings.
const analyticsBehavior=verifyAnalyticsSource(analyticsText,'Content-Security-Policy: '+liveCsp);failures.push(...analyticsBehavior.issues);
const bookingAssets=await Promise.all(['pdx-booking.js','pdx-booking.css'].map(async file=>{
  const response=await fetch(origin+'/'+file);const body=await response.text();const local=fs.readFileSync(path.join(root,'dist',file),'utf8');const matches=crypto.createHash('sha256').update(body).digest('hex')===crypto.createHash('sha256').update(local).digest('hex');
  const result={asset:'/'+file,status:response.status,hash_matches_local:matches};
  if(response.status!==200||!matches)failures.push(result);
  if(file.endsWith('.js')&&!body.includes("'AW-18609555227/QksGCKvr_sMdEJuO3alF'"))failures.push({booking_completion_label_missing:true});
  if(file.endsWith('.js')){const behavior=verifyBookingSource(body,'Content-Security-Policy: '+liveCsp,[],analyticsText);result.verification_cases=behavior.cases.length;failures.push(...behavior.issues);}
  return result;
}));
for(const required of ['https://asset-tidycal.b-cdn.net','https://tidycal.com'])if(!liveCsp.includes(required))failures.push({csp_missing_booking_origin:required});
const report={checked_at_utc:new Date().toISOString(),origin,production,pages:results.sort((a,b)=>a.route.localeCompare(b.route)),redirects,not_found_status:notFound.status,robots_status:robots.status,sitemap_status:sitemap.status,sitemap_urls:publishedURLs.length,analytics_loader_status:analytics.status,analytics_hash_matches_local:analyticsHashMatches,analytics_behavior_cases:analyticsBehavior.cases.length,booking_assets:bookingAssets,failures};
const out=process.argv[3]?path.resolve(process.argv[3]):path.resolve(root,production?'../../outputs/pdx-cloudflare-cutover-2026-11-11/live-verification-www.json':'../../outputs/pdx-cloudflare-build-2026-11-11/live-verification.json');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({origin,pages:results.length,redirects:redirects.length,not_found_status:notFound.status,failures}));if(failures.length)process.exitCode=1;
