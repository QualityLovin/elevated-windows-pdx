import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {load} from 'cheerio';
import {pdxBookingURL,pdxBookingAnchor} from './pdx-booking.mjs';
import {createAnalyticsHarness} from './verify-analytics.mjs';

const label='AW-18609555227/QksGCKvr_sMdEJuO3alF';
const redirectMarkerKey='ewp-pdx-booking-redirect-v1';
const dedupeKey='ewp-pdx-confirmed-booking-ids-v1';
function harness(source,{hostname='www.elevatedwindowspdx.com',photoPreview=false,containerPresent=true,frameURL=pdxBookingURL+'?embed=1',gtagAvailable=true,storage={local:new Map(),session:new Map()},blockedStorage=[],now=1700000000000}={}){
  const commands=[],scripts=[],listeners=[];let frameLive=false;
  const frameWindow={};const placeholder={};const frame={src:frameURL,contentWindow:frameWindow};
  const calendar={querySelector:selector=>selector==='iframe.tidycal-embed'?(frameLive?frame:null):selector.startsWith('div.tidycal-embed')?(!frameLive?placeholder:null):null};
  const window={location:{hostname},addEventListener:(name,handler)=>listeners.push({name,handler})};
  if(gtagAvailable)window.gtag=(...args)=>commands.push(args);
  for(const [name,mapName] of [['localStorage','local'],['sessionStorage','session']])window[name]={getItem:key=>{if(blockedStorage.includes(name))throw Error('Storage unavailable');return storage[mapName].get(key)||null;},setItem:(key,value)=>{if(blockedStorage.includes(name))throw Error('Storage unavailable');storage[mapName].set(key,value);}};
  const document={body:{classList:{contains:name=>name==='window-preview-page'&&photoPreview}},getElementById:id=>id==='pdx-booking-calendar'&&containerPresent?calendar:null,createElement:()=>({}),head:{append:script=>scripts.push({...script,listener_registered_first:listeners.some(listener=>listener.name==='message')})}};
  class TestDate extends Date {static now(){return now;}}
  const context=vm.createContext({window,document,URL,Date:TestDate});vm.runInContext(source,context);
  const payload=(booking={})=>({event:'bookingComplete',data:{booking:{id:12345,booking_type_id:1312947,starts_at:'private-time',ends_at:'private-time',timezone:'private-timezone',email:'private-customer@example.com',name:'private-customer',...booking}}});
  const dispatch=(data=payload(),overrides={})=>{const event={origin:'https://tidycal.com',source:frameWindow,data,...overrides};listeners.filter(listener=>listener.name==='message').forEach(listener=>listener.handler(event));};
  return {window,commands,scripts,listeners,storage,payload,dispatch,loadEmbed:()=>{frameLive=true;},unloadEmbed:()=>{frameLive=false;},repeat:()=>vm.runInContext(source,context)};
}

export function verifyBookingSource(source,headers='',pages=[],analyticsSource=''){
  const cases=[],issues=[];
  const check=(name,valid)=>{cases.push({name,valid});if(!valid)issues.push({booking_check:name});};
  const test=harness(source);
  check('completion listener precedes official asynchronous embed',test.scripts.length===1&&test.scripts[0].src==='https://asset-tidycal.b-cdn.net/js/embed.js'&&test.scripts[0].async===true&&test.scripts[0].listener_registered_first);
  check('no completion on page load',test.commands.length===0);
  test.dispatch();check('message without loaded iframe does not convert',test.commands.length===0);
  test.loadEmbed();
  test.dispatch(test.payload(),{origin:'https://tidycal.com.evil.example'});
  test.dispatch(test.payload(),{origin:'https://www.tidycal.com'});
  test.dispatch(test.payload(),{source:{}});
  test.dispatch(test.payload({booking_type_id:99999}));
  test.dispatch({event:'bookingComplete',data:{}});
  test.dispatch({event:'bookingCanceled',data:{booking:{id:12345,booking_type_id:1312947}}});
  check('wrong origin, source, type and payload do not convert',test.commands.length===0);
  for(const id of [null,{},[],0,-1,1.5,'0','private@example.com','invalid id','x'.repeat(61)])test.dispatch(test.payload({id}));
  check('invalid booking IDs do not convert',test.commands.length===0);
  check('unverified messages never authorize a confirmation page',!test.storage.session.has(redirectMarkerKey));
  test.dispatch();
  const params=test.commands[0]?.[2];
  check('verified completion uses the exact Primary label and opaque ID',test.commands.length===1&&test.commands[0][0]==='event'&&test.commands[0][1]==='conversion'&&params.send_to===label&&params.value===0&&params.currency==='USD'&&params.transaction_id==='pdx-12345');
  check('only label, zero value, currency and transaction ID are emitted',params&&Object.keys(params).sort().join(',')==='currency,send_to,transaction_id,value'&&!JSON.stringify(test.commands).includes('private-'));
  const marker=JSON.parse(test.storage.session.get(redirectMarkerKey)||'null');
  check('verified booking stages only its opaque ID and marker creation time in session',marker?.id==='pdx-12345'&&marker?.issuedAt===1700000000000&&Object.keys(marker).sort().join(',')==='id,issuedAt'&&!test.storage.local.has(redirectMarkerKey));
  test.storage.session.delete(redirectMarkerKey);
  test.dispatch();check('repeated completion does not double-count',test.commands.length===1);
  check('duplicate completion cannot re-arm a consumed confirmation marker',!test.storage.session.has(redirectMarkerKey));
  const savedValues=[test.storage.local.get(dedupeKey),test.storage.session.get(dedupeKey)];
  check('browser storage contains only opaque booking IDs',savedValues.length===2&&savedValues.every(value=>JSON.stringify(JSON.parse(value))==='["pdx-12345"]'));
  const reloaded=harness(source,{storage:test.storage});reloaded.loadEmbed();reloaded.dispatch();
  check('reloaded page does not count an already recorded booking',reloaded.commands.length===0);
  check('replayed booking after module reload cannot authorize another confirmation',!reloaded.storage.session.has(redirectMarkerKey));
  test.repeat();check('module reinitialization does not duplicate listeners or scripts',test.listeners.length===1&&test.scripts.length===1);
  const stringIds=harness(source);stringIds.loadEmbed();stringIds.dispatch(stringIds.payload({id:'booking_67890',booking_type_id:'1312947'}));
  check('validated opaque string IDs and numeric-string type work',stringIds.commands[0]?.[2]?.transaction_id==='pdx-booking_67890');
  const wrongFrame=harness(source,{frameURL:'https://tidycal.com/windowquotestudio/guided-setup?embed=1'});wrongFrame.loadEmbed();wrongFrame.dispatch();
  check('different calendar iframe cannot create PDX conversions',wrongFrame.commands.length===0);
  for(const options of [{hostname:'localhost'},{hostname:'elevated-windows-pdx-preview.qua-van-nguyen.workers.dev'},{photoPreview:true}]){const excluded=harness(source,options);excluded.loadEmbed();excluded.dispatch();check('non-production/photo-preview measurement excluded: '+JSON.stringify(options),excluded.commands.length===0);}
  const missing=harness(source,{containerPresent:false});missing.dispatch();check('no calendar means no embed or tracking listener',missing.commands.length===0&&missing.scripts.length===0&&missing.listeners.length===0);
  const unavailable=harness(source,{gtagAvailable:false});unavailable.loadEmbed();unavailable.dispatch();
  check('missing tag does not consume a booking ID',unavailable.commands.length===0&&unavailable.storage.local.size===0&&unavailable.storage.session.size===0);
  unavailable.window.gtag=(...args)=>unavailable.commands.push(args);unavailable.dispatch();
  check('booking can be measured if tag becomes available after missed command',unavailable.commands.length===1);
  const blocked=harness(source,{blockedStorage:['localStorage','sessionStorage']});blocked.loadEmbed();blocked.dispatch();blocked.dispatch();
  check('memory dedupe works when browser storage is unavailable',blocked.commands.length===1);
  check('blocked session writes do not create a confirmation marker',!blocked.storage.session.has(redirectMarkerKey));
  const failed=harness(source);failed.loadEmbed();failed.window.gtag=()=>{throw Error('Queue unavailable');};failed.dispatch();
  check('failed conversion queue cannot authorize a confirmation page',!failed.storage.session.has(redirectMarkerKey));
  failed.window.gtag=(...args)=>failed.commands.push(args);failed.dispatch();
  check('failed tag queue does not consume the booking ID',failed.commands.length===1);
  if(analyticsSource){
    const integrated=harness(source);integrated.loadEmbed();integrated.dispatch();
    const first=createAnalyticsHarness(analyticsSource,{pathname:'/thank-you',session:integrated.storage.session});
    check('actual booking handler marker permits one real confirmation initialization',first.tags.length===2&&!integrated.storage.session.has(redirectMarkerKey));
    const firstReload=createAnalyticsHarness(analyticsSource,{pathname:'/thank-you',session:integrated.storage.session});
    check('real confirmation initialization consumes the actual booking marker',firstReload.tags.length===0);
    integrated.dispatch();
    check('duplicate vendor message after confirmation cannot authorize another visit',!integrated.storage.session.has(redirectMarkerKey)&&integrated.commands.length===1);
    integrated.dispatch(integrated.payload({id:67890}));
    const secondMarker=JSON.parse(integrated.storage.session.get(redirectMarkerKey)||'null');
    const second=createAnalyticsHarness(analyticsSource,{pathname:'/thank-you/',session:integrated.storage.session});
    const secondReload=createAnalyticsHarness(analyticsSource,{pathname:'/thank-you',session:integrated.storage.session});
    check('two distinct verified bookings each permit one confirmation',secondMarker?.id==='pdx-67890'&&integrated.commands.length===2&&second.tags.length===2&&secondReload.tags.length===0);
  }
  if(headers){check('CSP permits the official TidyCal script',headers.includes('https://asset-tidycal.b-cdn.net'));check('CSP permits the TidyCal frame',headers.includes('https://tidycal.com'));}
  if(pages.length){
    let remainingExternal=0,internalLinks=0;let bookingPage;
    for(const page of pages){const $=load(page.html);$('a[href]').each((i,e)=>{if($(e).attr('href')===pdxBookingURL){remainingExternal++;if(page.route!=='/book-a-consultation'||!$(e).is('[data-pdx-booking-fallback]'))issues.push({booking_check:'unexpected external PDX booking link',route:page.route});}if($(e).attr('href')===pdxBookingAnchor)internalLinks++;});if(page.route==='/book-a-consultation')bookingPage=$;else if($('[id="pdx-booking"],script[src="/pdx-booking.js"]').length)issues.push({booking_check:'embed appears outside consultation page',route:page.route});}
    check('all PDX calls to action use the internal booking page except one fallback',remainingExternal===1&&internalLinks>50);
    check('one exact PDX embed and accessible external fallback',Boolean(bookingPage&&bookingPage('#pdx-booking-calendar > .tidycal-embed[data-path="elevatedwindows/free-in-home-consultation"]').length===1&&bookingPage('a[data-pdx-booking-fallback]').text()==='Open booking calendar in a new tab'&&bookingPage('a[data-pdx-booking-fallback]').attr('target')==='_blank'));
    check('measurement initializes before the booking enhancement',Boolean(bookingPage&&bookingPage('script[src="/analytics.js"]').index()<bookingPage('script[src="/pdx-booking.js"]').index()));
    check('partner contacts remain on the consultation page',Boolean(bookingPage&&bookingPage('a[href="tel:2149400279"]').length&&bookingPage('a[href="tel:4158162296"]').length));
  }
  return {cases,issues,network_requests_performed:0};
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const dist=path.join(root,'dist');const manifest=JSON.parse(fs.readFileSync(path.join(root,'content/page-manifest.json')));
  const pages=manifest.pages.map(page=>({route:page.route,html:fs.readFileSync(path.join(dist,page.route==='/'?'index.html':page.route.slice(1)+'/index.html'),'utf8')}));
  const result=verifyBookingSource(fs.readFileSync(path.join(dist,'pdx-booking.js'),'utf8'),fs.readFileSync(path.join(dist,'_headers'),'utf8'),pages,fs.readFileSync(path.join(dist,'analytics.js'),'utf8'));
  if(process.argv[2])fs.writeFileSync(path.resolve(process.argv[2]),JSON.stringify({checked_at_utc:new Date().toISOString(),...result},null,2)+'\n');
  console.log(JSON.stringify({cases:result.cases.length,issues:result.issues,network_requests_performed:0}));if(result.issues.length)process.exitCode=1;
}
