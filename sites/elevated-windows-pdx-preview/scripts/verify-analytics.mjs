import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath,pathToFileURL} from 'node:url';

const analyticsId='G-735LM7KV7L';
const adsId='AW-18609555227';
const adsContainerId='GTM-NCNB7PLK';
const bookingLabel=adsId+'/G8h8CI-i_sMdEJuO3alF';
const phoneLabel=adsId+'/tMDrCKfP_sMdEJuO3alF';
const bookingURL='https://tidycal.com/elevatedwindows/free-in-home-consultation';
const redirectMarkerKey='ewp-pdx-booking-redirect-v1';

export function createAnalyticsHarness(source,{hostname='www.elevatedwindowspdx.com',pathname='/services',photoPreview=false,session=new Map(),storageErrors=[],now=1700000000000,query='?email=private-query@example.com&gclid=sampleGclid_123&gbraid=sampleGbraid_123&wbraid=sampleWbraid_123&gad_source=1&gad_campaignid=123456789&utm_source=google&utm_medium=cpc&utm_campaign=portland%20blinds&utm_id=pdx-01&utm_term=custom%20shades&utm_content=local-ad#private-fragment'}={}){
  const tags=[];const listeners=[];const startupQueues=[];const storageOperations=[];
  const window={location:{hostname,origin:'https://'+hostname,pathname,href:'https://'+hostname+pathname+query}};
  window.sessionStorage={getItem:key=>{storageOperations.push({operation:'get',key});if(storageErrors.includes('get'))throw Error('Storage unavailable');return session.get(key)||null;},removeItem:key=>{storageOperations.push({operation:'remove',key});if(storageErrors.includes('remove'))throw Error('Storage unavailable');session.delete(key);}};
  const document={
    referrer:'https://search.example/results?email=private-referrer@example.com#private-referrer',
    body:{classList:{contains:name=>name==='window-preview-page'&&photoPreview}},
    createElement:()=>({}),head:{append:tag=>{tags.push(tag);startupQueues.push(Array.from(window.dataLayer||[]));storageOperations.push({operation:'vendor-load',marker_present:session.has(redirectMarkerKey)});}},
    addEventListener:(name,handler,options)=>listeners.push({name,handler,options})
  };
  class TestDate extends Date {constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
  const context=vm.createContext({window,document,URL,Date:TestDate});
  vm.runInContext(source,context);
  const commands=()=>Array.from(window.dataLayer||[],command=>Array.from(command));
  const conversions=()=>commands().filter(command=>command[0]==='event'&&command[1]==='conversion');
  function click(href,{trusted=true,button=0,nested=false}={}){
    const link=href===null?null:{href};let prevented=false;
    const target={closest:selector=>selector==='a[href]'?link:null};
    const event={isTrusted:trusted,button,target:nested?{closest:target.closest}:target,preventDefault:()=>{prevented=true;}};
    for(const listener of listeners.filter(listener=>listener.name==='click'))listener.handler(event);
    return {prevented};
  }
  return {window,document,tags,startupQueues,session,storageOperations,listeners,commands,conversions,click,repeat:()=>vm.runInContext(source,context)};
}
const harness=createAnalyticsHarness;

export function verifyAnalyticsSource(source,headers=''){
  const cases=[];const issues=[];
  const check=(name,valid,detail={})=>{cases.push({name,valid,...detail});if(!valid)issues.push({analytics_check:name,...detail});};
  for(const hostname of ['www.elevatedwindowspdx.com','elevatedwindowspdx.com','elevated-windows-pdx-preview.qua-van-nguyen.workers.dev','localhost','www.elevatedwindowspdx.com.example']){
    const test=harness(source,{hostname});const enabled=['www.elevatedwindowspdx.com','elevatedwindowspdx.com'].includes(hostname);
    const configs=test.commands().filter(command=>command[0]==='config');
    check('production host guard: '+hostname,enabled?(test.tags.length===2&&configs.length===1&&configs[0][1]===analyticsId):(test.tags.length===0&&test.commands().length===0&&test.listeners.length===0));
  }
  const photo=harness(source,{pathname:'/window-preview',photoPreview:true});
  photo.click(bookingURL);
  check('photo preview stays unmeasured',photo.tags.length===0&&photo.commands().length===0&&photo.listeners.length===0);
  const test=harness(source);const initial=test.commands();
  const consent=initial.find(command=>command[0]==='consent'&&command[1]==='default');
  const globalSettings=initial.find(command=>command[0]==='set')?.[1];
  const measurementSettings=[globalSettings,...initial.filter(command=>command[0]==='config').map(command=>command[2])];
  check('no personalized ads or enhanced contact data',consent?.[2]?.ad_user_data==='denied'&&consent?.[2]?.ad_personalization==='denied'&&measurementSettings.every(settings=>settings?.allow_ad_personalization_signals===false&&settings?.allow_google_signals===false));
  check('one existing GA4 loader and one provider Ads GTM loader',test.tags.length===2&&test.tags.filter(tag=>tag.src==='https://www.googletagmanager.com/gtag/js?id='+analyticsId&&tag.async===true).length===1&&test.tags.filter(tag=>tag.src==='https://www.googletagmanager.com/gtm.js?id='+adsContainerId&&tag.async===true).length===1);
  check('legacy Ads config is removed while GA4 config remains once',initial.filter(command=>command[0]==='config').length===1&&initial.filter(command=>command[0]==='config')[0][1]===analyticsId&&!initial.some(command=>command[0]==='config'&&command[1]===adsId));
  check('consent and global settings precede both vendor loaders',test.startupQueues.length===2&&test.startupQueues.every(queue=>{const consentIndex=queue.findIndex(command=>command[0]==='consent'&&command[1]==='default');const settingsIndex=queue.findIndex(command=>command[0]==='set'&&command[1]===globalSettings);const jsIndex=queue.findIndex(command=>command[0]==='js');return consentIndex===0&&settingsIndex>consentIndex&&jsIndex>settingsIndex;}));
  check('standard GTM startup event is queued once before vendor loading',test.window.dataLayer.filter(item=>item.event==='gtm.js'&&typeof item['gtm.start']==='number').length===1&&test.startupQueues.every(queue=>queue.some(item=>item.event==='gtm.js'&&typeof item['gtm.start']==='number')));
  check('no conversion on page load',test.conversions().length===0);
  check('global and GA4 URLs retain attribution while excluding private parameters',measurementSettings.every(settings=>{const url=new URL(settings.page_location);return url.origin+url.pathname==='https://www.elevatedwindowspdx.com/services'&&url.searchParams.get('gclid')==='sampleGclid_123'&&url.searchParams.get('gbraid')==='sampleGbraid_123'&&url.searchParams.get('wbraid')==='sampleWbraid_123'&&url.searchParams.get('gad_source')==='1'&&url.searchParams.get('gad_campaignid')==='123456789'&&url.searchParams.get('utm_source')==='google'&&url.searchParams.get('utm_medium')==='cpc'&&url.searchParams.get('utm_campaign')==='portland blinds'&&url.searchParams.get('utm_id')==='pdx-01'&&url.searchParams.get('utm_term')==='custom shades'&&url.searchParams.get('utm_content')==='local-ad'&&!url.searchParams.has('email')&&!url.hash&&settings.page_referrer==='https://search.example';}));
  const unsafeCampaign=harness(source,{query:'?utm_campaign=private-query%40example.com&gclid='+('a'.repeat(257))+'&gad_campaignid=bad-value&name=private-name#private-fragment'});
  check('unsafe or oversized campaign values are removed',unsafeCampaign.commands().filter(command=>command[0]==='config'||command[0]==='set').every(command=>(command[0]==='set'?command[1]:command[2]).page_location==='https://www.elevatedwindowspdx.com/services'));
  test.repeat();
  check('duplicate initialization does not duplicate tracking',test.tags.length===2&&test.listeners.length===1&&test.commands().length===initial.length&&test.window.dataLayer.filter(item=>item.event==='gtm.js').length===1);
  const nav=test.click(bookingURL,{nested:true});
  let events=test.conversions();
  check('booking click uses only its verified destination',events.length===1&&events[0][2].send_to===bookingLabel&&events[0][2].value===0&&events[0][2].currency==='USD');
  check('booking navigation is never intercepted',!nav.prevented&&test.listeners[0].options.passive===true);
  const withQuery=test.click(bookingURL+'?email=private-click@example.com#private-click');
  events=test.conversions();
  check('booking query data is not sent',events.length===2&&!JSON.stringify(test.commands()).includes('private-')&&!JSON.stringify(test.commands()).includes('"user_data"')&&!withQuery.prevented);
  const beforeIgnored=test.conversions().length;
  for(const href of [
    'https://tidycal.com/elevatedwindows/other-service',
    'https://tidycal.com/windowquotestudio/guided-setup',
    'https://tidycal.com.evil.example/elevatedwindows/free-in-home-consultation',
    'http://tidycal.com/elevatedwindows/free-in-home-consultation',
    'https://person:password@tidycal.com/elevatedwindows/free-in-home-consultation',
    '/book-a-consultation','/thank-you','tel:+12149400279','tel:+14158162296',
    'tel:contact5039984348','tel:+15039984348;ext=12','tel:+15039984348?email=private-phone@example.com',
    'tel:+15039984348#private-phone',
    'mailto:info@elevatedwindowspdx.com','sms:+15039984348',null,'javascript:void(0)'
  ])test.click(href);
  test.click(bookingURL,{trusted:false});test.click(bookingURL,{button:1});
  test.click('tel:+15039984348',{trusted:false});test.click('tel:+15039984348',{button:1});
  check('unrelated links and synthetic clicks do not convert',test.conversions().length===beforeIgnored);
  let phoneNavPreserved=true;
  for(const phoneURL of ['tel:5039984348','tel:+15039984348','tel:1-503-998-4348','tel:(503) 998-4348']){
    const phoneNav=test.click(phoneURL);phoneNavPreserved=phoneNavPreserved&&!phoneNav.prevented;
  }
  const phoneEvents=test.conversions().slice(beforeIgnored);
  check('only normalized Qua phone variants use the phone label',phoneEvents.length===4&&phoneEvents.every(command=>command[2].send_to===phoneLabel&&command[2].value===0&&command[2].currency==='USD'));
  check('phone dial navigation is never intercepted',phoneNavPreserved);
  const thankYou=harness(source,{pathname:'/thank-you'});
  check('direct thank-you visit loads no Google tags or conversion events',thankYou.tags.length===0&&thankYou.commands().length===0&&thankYou.listeners.length===0);
  const now=1700000000000;
  for(const [name,value] of [['malformed JSON','{'],['null','null'],['wrong ID',JSON.stringify({id:'private@example.com',issuedAt:now})],['wrong timestamp type',JSON.stringify({id:'pdx-12345',issuedAt:String(now)})],['expired',JSON.stringify({id:'pdx-12345',issuedAt:now-600001})],['future',JSON.stringify({id:'pdx-12345',issuedAt:now+1})],['oversized','x'.repeat(257)]]){
    const session=new Map([[redirectMarkerKey,value]]);const denied=harness(source,{pathname:'/thank-you/',session,now});
    check('thank-you rejects '+name,denied.tags.length===0&&denied.commands().length===0&&!session.has(redirectMarkerKey));
  }
  const session=new Map([[redirectMarkerKey,JSON.stringify({id:'pdx-12345',issuedAt:now-1000})]]);
  const confirmed=harness(source,{pathname:'/thank-you/',session,now});
  check('fresh confirmed booking permits the normal tags once',confirmed.tags.length===2&&confirmed.commands().filter(command=>command[0]==='config'&&command[1]===analyticsId).length===1&&confirmed.conversions().length===0&&!confirmed.commands().some(command=>command[0]==='event'&&command[1]==='page_view'));
  check('confirmation marker is consumed before either Google loader',!session.has(redirectMarkerKey)&&confirmed.storageOperations[0]?.operation==='get'&&confirmed.storageOperations[1]?.operation==='remove'&&confirmed.storageOperations.filter(item=>item.operation==='vendor-load').every(item=>item.marker_present===false));
  confirmed.repeat();
  check('same document initialization does not duplicate a valid confirmation',confirmed.tags.length===2&&confirmed.window.dataLayer.filter(item=>item.event==='gtm.js').length===1);
  const reload=harness(source,{pathname:'/thank-you',session,now:now+1000});
  check('confirmation reload cannot initialize tags again',reload.tags.length===0&&reload.commands().length===0);
  const boundary=harness(source,{pathname:'/thank-you',session:new Map([[redirectMarkerKey,JSON.stringify({id:'pdx-12345',issuedAt:now-600000})]]),now});
  check('ten-minute inclusive boundary remains valid',boundary.tags.length===2);
  for(const operation of ['get','remove']){const blocked=harness(source,{pathname:'/thank-you',session:new Map([[redirectMarkerKey,JSON.stringify({id:'pdx-12345',issuedAt:now})]]),storageErrors:[operation],now});check('thank-you loads no tags when session '+operation+' fails',blocked.tags.length===0&&blocked.commands().length===0);}
  const ordinary=harness(source,{pathname:'/services',storageErrors:['get','remove']});
  check('other pages do not read or consume confirmation state',ordinary.tags.length===2&&!ordinary.storageOperations.some(item=>item.operation==='get'||item.operation==='remove'));
  if(headers){
    const csp=headers.split('\n').find(line=>line.includes('Content-Security-Policy:'))||'';
    const directives=new Map(csp.replace(/^.*?Content-Security-Policy:\s*/,'').split(';').map(part=>{const [name,...values]=part.trim().split(/\s+/);return [name,values];}));
    for(const [directive,origins] of Object.entries({
      'script-src':['https://www.googletagmanager.com','https://www.googleadservices.com','https://www.google.com'],
      'img-src':['https://www.googleadservices.com','https://googleads.g.doubleclick.net','https://pagead2.googlesyndication.com','https://www.google.com'],
      'connect-src':['https://www.googleadservices.com','https://googleads.g.doubleclick.net','https://pagead2.googlesyndication.com','https://www.google.com','https://ad.doubleclick.net'],
      'frame-src':['https://www.googletagmanager.com']
    }))check('CSP allows necessary Ads '+directive,origins.every(origin=>directives.get(directive)?.includes(origin)));
    check('CSP keeps existing protections',!directives.get('script-src')?.includes("'unsafe-inline'")&&!directives.get('script-src')?.includes("'unsafe-eval'")&&['object-src','base-uri','frame-ancestors','form-action'].every(directive=>directives.get(directive)?.includes(directive==='base-uri'?"'self'":"'none'")));
  }
  return {cases,issues,network_requests_performed:0};
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
  const result=verifyAnalyticsSource(fs.readFileSync(path.join(root,'dist/analytics.js'),'utf8'),fs.readFileSync(path.join(root,'dist/_headers'),'utf8'));
  const report={checked_at_utc:new Date().toISOString(),...result};
  if(process.argv[2])fs.writeFileSync(path.resolve(process.argv[2]),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({cases:result.cases.length,issues:result.issues,network_requests_performed:0}));
  if(result.issues.length)process.exitCode=1;
}
