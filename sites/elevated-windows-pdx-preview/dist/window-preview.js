import {drawTreatment,validateWindowCorners,normalizeCurtainMount,normalizeCellularPosition,resolveValanceFinish} from './window-preview-renderer.js';
import {previewMotion,zebraAlignmentLabel} from './window-preview-motion.js';
import {curtainHardwareFor,curtainHardwareSummary} from './window-preview-curtains.js';

const $=id=>document.getElementById(id);
const ui={canvas:$('wp-canvas'),frame:$('wp-photo-frame'),handles:$('wp-handles'),file:$('wp-photo'),product:$('wp-product'),description:$('wp-product-description'),search:$('wp-color-search'),swatches:$('wp-swatches'),more:$('wp-more'),count:$('wp-swatch-count'),summary:$('wp-color-summary'),card:$('wp-fabric-card'),fabricImage:$('wp-fabric-image'),code:$('wp-fabric-code'),label:$('wp-fabric-label'),source:$('wp-source'),note:$('wp-fabric-note'),openness:$('wp-openness'),opennessValue:$('wp-openness-value'),opennessLabel:$('wp-openness-label'),original:$('wp-original'),tabs:$('wp-window-tabs'),add:$('wp-add-window'),remove:$('wp-remove'),reset:$('wp-reset'),windowCount:$('wp-window-count'),download:$('wp-download'),downloadStatus:$('wp-download-status'),example:$('wp-example'),error:$('wp-error'),loading:$('wp-loading'),imageLabel:$('wp-image-label')};
const context=ui.canvas.getContext('2d');
ui.opennessHelp=$('wp-openness-help');ui.alignmentGroup=$('wp-alignment-group');ui.alignment=$('wp-alignment');ui.alignmentValue=$('wp-alignment-value');
ui.cellularModeGroup=$('wp-cellular-mode-group');ui.cellularMode=$('wp-cellular-mode');ui.cellularTopGroup=$('wp-cellular-top-group');ui.cellularTop=$('wp-cellular-top');ui.cellularTopValue=$('wp-cellular-top-value');
ui.valanceGroup=$('wp-valance-group');ui.valance=$('wp-valance-select');ui.valanceChip=$('wp-valance-chip');ui.valanceNote=$('wp-valance-note');
ui.curtainGroup=$('wp-curtain-group');ui.hardware=$('wp-curtain-hardware');ui.hardwareFinish=$('wp-hardware-finish');ui.hardwareChip=$('wp-hardware-chip');ui.hardwareSource=$('wp-hardware-source');ui.positionTitle=$('wp-position-title');ui.positionHelp=$('wp-position-help');
const curtainPlacement=['side','top','bottom'].map(key=>({key,input:$('wp-curtain-'+key),output:$('wp-curtain-'+key+'-value')}));
const MAX_WINDOWS=6,MAX_FILE=20*1024*1024,MAX_EDGE=1600,PAGE_SIZE=28;
const VALANCE_CHOICES={roller:[['black','Black'],['white','White'],['gray','Gray'],['fabric','Fabric wrapped · matches shade']],zebra:[['black','Black'],['white','White'],['gray','Gray'],['fabric','Fabric wrapped · matches shade']],sheer:[['black','Black'],['white','White'],['gray','Gray'],['fabric','Fabric wrapped · matches shade']],cellular:[['white','White'],['beige','Beige'],['black','Black'],['gray','Gray']]};
const CORNER_NAMES=['Top left','Top right','Bottom right','Bottom left'];
const backToPreview=document.createElement('button');backToPreview.type='button';backToPreview.className='wp-mobile-view';backToPreview.textContent='See preview ↑';backToPreview.addEventListener('click',()=>ui.frame.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'}));ui.summary.after(backToPreview);
let products=[],productMap=new Map(),photo=null,windows=[],active=0,visibleCount=PAGE_SIZE,photoRequest=0,renderRequested=false,texturePending=0;
const imageCache=new Map();
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const current=()=>windows[active];
const productFor=window=>productMap.get(window.product);
const swatchFor=window=>productFor(window)?.swatches.find(s=>s.id===window.swatch);
function valanceFor(window){const finish=resolveValanceFinish(window.product,window.valanceFinishes?.[window.product]);return {...finish,label:VALANCE_CHOICES[window.product]?.find(option=>option[0]===finish.finish)?.[1]||'',hex:finish.color||swatchFor(window)?.hex||'#ddd7c9'};}
const fail=message=>{ui.error.textContent=message;ui.error.hidden=!message;};
const safeAsset=path=>typeof path==='string'&&path.startsWith('/assets/window-preview/')&&!path.includes('..');
function imageAt(path){
 if(!safeAsset(path))return Promise.reject(new Error('This catalog image is unavailable.'));
 if(imageCache.has(path))return imageCache.get(path);
 const promise=new Promise((resolve,reject)=>{const image=new Image();image.decoding='async';image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('A catalog swatch could not be loaded. Please try another color.'));image.src=path;});
 imageCache.set(path,promise);promise.catch(()=>imageCache.delete(path));return promise;
}
function defaultSwatch(product){
 const target=[231,225,211];
 return [...product.swatches].sort((a,b)=>{const distance=s=>{const hex=/^#[a-f\d]{6}$/i.test(s.hex||'')?s.hex:'#ddddcc';return [1,3,5].reduce((sum,n,i)=>sum+(parseInt(hex.slice(n,n+2),16)-target[i])**2,0);};return distance(a)-distance(b);})[0];
}
function defaultCorners(example=false,index=0){
 if(example&&index===0)return [{x:.3,y:.1682},{x:.6875,y:.1682},{x:.6875,y:.7318},{x:.3,y:.7318}];
 const dx=index*.018,dy=index*.018;
 return [{x:.25+dx,y:.16+dy},{x:.75+dx,y:.16+dy},{x:.75+dx,y:.82+dy},{x:.25+dx,y:.82+dy}];
}
function makeWindow(index,example=false,copy=null){
 const product=productMap.get(copy?.product)||products[0];
 const swatch=product.swatches.find(s=>s.id===copy?.swatch)||defaultSwatch(product);
 const cellular=normalizeCellularPosition(copy?.cellularTop,copy?.cellularBottom);
 const valanceFinishes=Object.fromEntries(Object.keys(VALANCE_CHOICES).map(id=>[id,resolveValanceFinish(id,copy?.valanceFinishes?.[id]).finish]));
 return {product:product.id,swatch:swatch.id,openness:copy?.openness??0,alignment:copy?.alignment??.5,sheerTravel:copy?.sheerTravel??.8,cellularMode:copy?.cellularMode==='top-down-bottom-up'?'top-down-bottom-up':'bottom-up',cellularTop:cellular.topDown,cellularBottom:cellular.bottomUp,valanceFinishes,curtainHardware:copy?.curtainHardware||'rod',hardwareFinish:copy?.hardwareFinish||'black',curtainMount:normalizeCurtainMount(copy?.curtainMount),corners:defaultCorners(example,index),looks:new Map([[product.id,swatch.id]]),texture:null,texturePath:null};
}
function pixelCorners(window){return window.corners.map(p=>({x:p.x*ui.canvas.width,y:p.y*ui.canvas.height}));}
function ensureTexture(window){
 const swatch=swatchFor(window),path=swatch?.texture_image||swatch?.image;
 if(!path||window.texturePath===path)return;
 window.texturePath=path;window.texture=null;texturePending++;
 imageAt(path).then(image=>{if(window.texturePath===path){window.texture=image;requestRender();}}).catch(error=>{if(window.texturePath===path){window.texture=null;ui.note.textContent='The texture image is unavailable. The preview is showing its approximate catalog color. You can still view the source catalog.';}}).finally(()=>{texturePending--;syncDownload();});
}
function syncDownload(){ui.download.disabled=!photo||!products.length||texturePending>0;}
function drawScene(target,{outline=false,original=false}={}){
 if(!photo)return;
 target.clearRect(0,0,ui.canvas.width,ui.canvas.height);target.drawImage(photo,0,0);
 if(!original){windows.forEach(window=>{const swatch=swatchFor(window);if(!swatch)return;const motion=previewMotion(window),hardware=curtainHardwareFor(window.curtainHardware,window.hardwareFinish),valance=VALANCE_CHOICES[window.product]?valanceFor(window):null;const result=drawTreatment(target,{corners:pixelCorners(window),product:window.product,color:swatch.hex||'#ddd7c9',texture:window.texture,openness:motion.openness,alignment:motion.alignment,vaneOpen:motion.vaneOpen,cellularTopDown:motion.cellularTopDown,cellularBottomUp:motion.cellularBottomUp,valanceFinish:valance?.finish,curtainHardware:hardware.id,hardwareColor:hardware.finish.hex,curtainMount:window.curtainMount});if(!result.ok)console.warn('Window preview could not draw this outline.');});}
 if(outline&&!original&&current()){
  const corners=pixelCorners(current());target.save();target.strokeStyle='#244b3d';target.lineWidth=Math.max(1.4,ui.canvas.width/700);target.setLineDash([ui.canvas.width/130,ui.canvas.width/180]);target.beginPath();corners.forEach((p,i)=>i?target.lineTo(p.x,p.y):target.moveTo(p.x,p.y));target.closePath();target.stroke();target.restore();
 }
}
function requestRender(){if(renderRequested)return;renderRequested=true;requestAnimationFrame(()=>{renderRequested=false;drawScene(context,{outline:true,original:ui.original.checked});positionHandles();});}
function positionHandles(){
 ui.handles.hidden=ui.original.checked||!photo;
 if(!current())return;
 [...ui.handles.children].forEach((button,i)=>{const p=current().corners[i];button.style.left=(p.x*100)+'%';button.style.top=(p.y*100)+'%';button.setAttribute('aria-label',`${CORNER_NAMES[i]} corner of window ${active+1}. Use arrow keys to adjust.`);});
}
function updateCorner(index,point){
 const candidate=current().corners.map((p,i)=>i===index?{x:clamp(point.x,.008,.992),y:clamp(point.y,.008,.992)}:p);
 const valid=validateWindowCorners(candidate.map(p=>({x:p.x*ui.canvas.width,y:p.y*ui.canvas.height})));
 if(valid.valid){current().corners=candidate;requestRender();}
}
function setupHandles(){
 ui.handles.replaceChildren();
 CORNER_NAMES.forEach((name,index)=>{
  const button=document.createElement('button');button.type='button';button.className='wp-handle';button.title=name+' corner';
  let pointer=null;
  const point=event=>{const rect=ui.canvas.getBoundingClientRect();return {x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height};};
  button.addEventListener('pointerdown',event=>{if(event.button!==0&&event.pointerType==='mouse')return;event.preventDefault();pointer=event.pointerId;button.setPointerCapture(pointer);button.focus({preventScroll:true});});
  button.addEventListener('pointermove',event=>{if(event.pointerId===pointer)updateCorner(index,point(event));});
  const release=event=>{if(event.pointerId===pointer){pointer=null;if(button.hasPointerCapture(event.pointerId))button.releasePointerCapture(event.pointerId);}};
  button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',()=>pointer=null);
  button.addEventListener('keydown',event=>{const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(!moves[event.key])return;event.preventDefault();const [dx,dy]=moves[event.key],p=current().corners[index],step=event.shiftKey?10:1;updateCorner(index,{x:p.x+dx*step/ui.canvas.width,y:p.y+dy*step/ui.canvas.height});});
  ui.handles.append(button);
 });
}
function renderTabs(){
 ui.tabs.replaceChildren();windows.forEach((window,index)=>{const button=document.createElement('button');button.type='button';button.className='wp-window-tab';button.textContent='Window '+(index+1);button.setAttribute('aria-pressed',String(index===active));button.addEventListener('click',()=>{active=index;ui.search.value='';visibleCount=PAGE_SIZE;syncControls();requestRender();});ui.tabs.append(button);});
 ui.add.disabled=windows.length>=MAX_WINDOWS;ui.remove.hidden=windows.length<2;ui.windowCount.textContent=windows.length+' of '+MAX_WINDOWS+' windows';
}
function syncControls(){
 if(!current())return;
 const window=current(),product=productFor(window);ui.product.value=product.id;ui.description.textContent=({roller:'One continuous fabric panel. Choose a solid valance finish or a cover wrapped in matching fabric.',zebra:'Alternating fabric and mesh. Compare open bands, fully closed bands, and open bands again.',cellular:'Honeycomb pleats with a compact valance / headrail. Compare bottom-up and top-down / bottom-up positions.',roman:'Roman fabric lifts in broad overlapping folds, leaving a layered stack at the top when raised.',sheer:'Horizontal vanes stay closed while the shade lowers, then open when it reaches the bottom.',curtains:'Two curtain panels hang from a wall-mounted rod or track, above and outside the window opening.'})[product.id]||product.description||'';syncMotionControls();syncCurtainControls();renderTabs();renderSwatches();updateSwatchDetails();positionHandles();
}
function syncCurtainControls(){
 const window=current(),isCurtain=window.product==='curtains',hardware=curtainHardwareFor(window.curtainHardware,window.hardwareFinish);
 ui.curtainGroup.hidden=!isCurtain;ui.hardware.value=hardware.id;window.hardwareFinish=hardware.finish.id;
 ui.hardwareFinish.replaceChildren(...hardware.finishOptions.map(finish=>{const option=document.createElement('option');option.value=finish.id;option.textContent=finish.label;return option;}));ui.hardwareFinish.value=hardware.finish.id;ui.hardwareChip.style.backgroundColor=hardware.finish.hex;ui.hardwareSource.href=hardware.catalogURL;ui.hardwareSource.textContent=`View ${hardware.id==='rod'?'rod':'track'} ${hardware.model} in catalog ↗`;
 window.curtainMount=normalizeCurtainMount(window.curtainMount);
 curtainPlacement.forEach(({key,input,output})=>{const percent=Math.round(window.curtainMount[key]*100),text=`${percent}% of window ${key==='side'?'width':'height'}`;input.value=percent;input.setAttribute('aria-valuetext',text);output.textContent=text;});
 ui.positionTitle.textContent=isCurtain?'Mark the window opening.':'Fit it to your window.';
 ui.positionHelp.textContent=isCurtain?'Keep the dots on the window opening. The curtains and hardware extend onto the wall around it. Adjust their position under Curtain hardware.':'Drag the four corner dots. Select a dot and use arrow keys for fine adjustments.';
}
function syncMotionControls(){
 const motion=previewMotion(current());ui.openness.value=motion.sliderValue;ui.opennessLabel.textContent=motion.sliderLabel;ui.opennessValue.textContent=motion.sliderOutput;ui.openness.setAttribute('aria-valuetext',motion.sliderOutput);ui.opennessHelp.textContent=motion.sliderHelp;ui.alignmentGroup.hidden=!motion.alignmentVisible;ui.alignment.value=Math.round(motion.alignment*100);const label=zebraAlignmentLabel(motion.alignment);ui.alignmentValue.textContent=label;ui.alignment.setAttribute('aria-valuetext',label);
 const cellular=current().product==='cellular';ui.cellularModeGroup.hidden=!cellular;ui.cellularMode.value=current().cellularMode;ui.cellularTopGroup.hidden=!cellular||!motion.cellularDual;ui.cellularTop.value=motion.cellularTopValue??0;ui.cellularTopValue.textContent=motion.cellularTopOutput||'At the top';ui.cellularTop.setAttribute('aria-valuetext',motion.cellularTopOutput||'At the top');
}
function syncValanceControls(){
 const window=current(),options=VALANCE_CHOICES[window.product];ui.valanceGroup.hidden=!options;if(!options)return;
 const valance=valanceFor(window);window.valanceFinishes[window.product]=valance.finish;
 ui.valance.replaceChildren(...options.map(([id,label])=>{const option=document.createElement('option');option.value=id;option.textContent=label;return option;}));ui.valance.value=valance.finish;ui.valanceChip.style.backgroundColor=valance.hex;
 ui.valanceNote.textContent=valance.fabricWrapped?'The valance cover follows this window’s selected fabric color. Pictured end caps are light neutral.':'Solid hardware finish. Choose the shade fabric separately below; screen colors are approximate.';
}
function renderSwatches(){
 if(!current())return;
 const window=current(),product=productFor(window),query=ui.search.value.toLowerCase().trim();
 const matches=product.swatches.filter(s=>[s.code,s.label,s.id].filter(Boolean).join(' ').toLowerCase().includes(query));
 if(!query)matches.sort((a,b)=>Number(b.id===window.swatch)-Number(a.id===window.swatch));
 ui.swatches.replaceChildren();ui.count.textContent=`${matches.length} ${product.catalog_examples?'catalog examples':'catalog colors'}${query?' match your search':''}`;
 matches.slice(0,visibleCount).forEach(swatch=>{
  const button=document.createElement('button');button.type='button';button.className='wp-swatch';button.title=[swatch.code,swatch.label].filter(Boolean).join(' · ');button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(swatch.id===window.swatch));button.dataset.swatchId=swatch.id;
  const image=document.createElement('img');image.src=swatch.image;image.alt='';image.width=80;image.height=80;image.loading='lazy';image.decoding='async';button.append(image);
  button.addEventListener('click',()=>{window.swatch=swatch.id;window.looks.set(product.id,swatch.id);ui.swatches.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));updateSwatchDetails();ensureTexture(window);requestRender();});ui.swatches.append(button);
 });
 if(!matches.length){const empty=document.createElement('p');empty.className='wp-none';empty.textContent='No matching colors in this style. Try a shorter fabric code or clear your search.';ui.swatches.append(empty);}
 ui.more.hidden=matches.length<=visibleCount;
}
function updateSwatchDetails(){
 const swatch=swatchFor(current()),product=productFor(current());if(!swatch)return;
 ui.summary.textContent=[swatch.code,swatch.label].filter(Boolean).join(' · ');ui.card.hidden=false;ui.fabricImage.src=swatch.image;ui.fabricImage.alt=swatch.code?`Catalog swatch ${swatch.code}`:swatch.label;ui.code.textContent=swatch.code||'Curtain catalog example';ui.label.textContent=swatch.label||'';
 const page=swatch.source?.page;let url=product.id==='cellular'?(swatch.source?.catalog_url||product.catalog_url):product.catalog_url;
 if(page&&url)url=url.split('#')[0]+'#page='+page;
 try{const parsed=new URL(url,location.origin);ui.source.href=parsed.href;ui.source.hidden=parsed.protocol!=='https:';}catch{ui.source.hidden=true;}
 ui.note.textContent=swatch.note||(product.catalog_examples?'A color example from the curtain brochure, without a fabric code. Confirm your final fabric with Qua.':'Catalog color reference. Screen color and the rendered fabric are approximate; confirm the code, availability and final material with physical samples.');
 syncValanceControls();
}
function adoptPhoto(image,example){
 const naturalWidth=image.naturalWidth||image.width,naturalHeight=image.naturalHeight||image.height;
 if(!naturalWidth||!naturalHeight||naturalWidth*naturalHeight>80000000)throw new Error('This photo is too large to preview. Please choose a smaller copy.');
 if(naturalWidth<200||naturalHeight<150)throw new Error('Choose a larger window photo, at least 200 × 150 pixels. Your previous preview has been kept.');
 const scale=Math.min(1,MAX_EDGE/Math.max(naturalWidth,naturalHeight));
 photo=document.createElement('canvas');photo.width=Math.max(1,Math.round(naturalWidth*scale));photo.height=Math.max(1,Math.round(naturalHeight*scale));photo.getContext('2d').drawImage(image,0,0,photo.width,photo.height);
 ui.canvas.width=photo.width;ui.canvas.height=photo.height;ui.canvas.setAttribute('aria-label',example?'Illustrated example room with a window treatment preview':'Your selected photo with an illustrated window treatment preview');
 windows=[makeWindow(0,example,current())];active=0;ui.original.checked=false;ui.search.value='';visibleCount=PAGE_SIZE;ui.imageLabel.textContent=example?'Example room illustration':'Your photo · stays on this device';ui.loading.hidden=true;ui.handles.hidden=false;fail('');syncControls();ensureTexture(current());requestRender();syncDownload();
}
async function useExample(){
 const token=++photoRequest;ui.loading.textContent='Loading example…';ui.loading.hidden=false;
 try{const image=await imageAt('/assets/window-preview/example-room.svg');if(token===photoRequest)adoptPhoto(image,true);}catch{if(token===photoRequest){ui.loading.hidden=true;fail('The example room could not load. Choose a photo to start your preview.');}}
}
ui.file.addEventListener('change',()=>{
 const file=ui.file.files?.[0];if(!file)return;
 if(file.size>MAX_FILE){fail('Please choose a photo smaller than 20 MB. Your current preview is still here.');ui.file.value='';return;}
 if(!/^image\/(jpeg|png|webp|avif|heic|heif)$/i.test(file.type)&&!(file.type===''&&/\.(jpe?g|png|webp|avif)$/i.test(file.name))){fail('Choose a JPG, PNG or WebP photo. This file type cannot be previewed.');ui.file.value='';return;}
 const token=++photoRequest,reader=new FileReader();ui.loading.textContent='Opening your photo on this device…';ui.loading.hidden=false;
 const fileError=()=>{if(token!==photoRequest)return;ui.loading.hidden=true;fail('This browser could not open the photo. Try saving it as JPG or PNG and choosing it again. Your previous preview has been kept.');ui.file.value='';};
 reader.onerror=fileError;reader.onload=()=>{if(token!==photoRequest)return;const image=new Image();image.onload=()=>{if(token!==photoRequest)return;try{adoptPhoto(image,false);}catch(error){fileError();fail(error.message);}ui.file.value='';};image.onerror=fileError;image.src=reader.result;};reader.readAsDataURL(file);
});
ui.example.addEventListener('click',useExample);
ui.product.addEventListener('change',()=>{const window=current(),product=productMap.get(ui.product.value);if(!window||!product)return;window.product=product.id;window.swatch=window.looks.get(product.id)||defaultSwatch(product).id;window.looks.set(product.id,window.swatch);window.texturePath=null;window.texture=null;ui.search.value='';visibleCount=PAGE_SIZE;syncControls();ensureTexture(window);requestRender();});
ui.search.addEventListener('input',()=>{visibleCount=PAGE_SIZE;renderSwatches();});
ui.more.addEventListener('click',()=>{visibleCount+=PAGE_SIZE;renderSwatches();});
ui.openness.addEventListener('input',()=>{if(!current())return;if(current().product==='sheer')current().sheerTravel=Number(ui.openness.value)/100;else if(current().product==='cellular'){const top=previewMotion(current()).cellularTopDown;current().cellularBottom=normalizeCellularPosition(top,Number(ui.openness.value)/100).bottomUp;}else current().openness=Number(ui.openness.value)/100;syncMotionControls();requestRender();});
ui.cellularMode.addEventListener('change',()=>{if(!current()||current().product!=='cellular')return;current().cellularMode=ui.cellularMode.value==='top-down-bottom-up'?'top-down-bottom-up':'bottom-up';if(current().cellularMode==='top-down-bottom-up')current().cellularTop=Math.min(current().cellularTop,1-current().cellularBottom);syncMotionControls();requestRender();});
ui.cellularTop.addEventListener('input',()=>{if(!current()||current().product!=='cellular'||current().cellularMode!=='top-down-bottom-up')return;current().cellularTop=Math.min(Number(ui.cellularTop.value)/100,1-current().cellularBottom);syncMotionControls();requestRender();});
ui.alignment.addEventListener('input',()=>{if(!current()||current().product!=='zebra')return;current().alignment=Number(ui.alignment.value)/100;syncMotionControls();requestRender();});
ui.valance.addEventListener('change',()=>{if(!current()||!VALANCE_CHOICES[current().product])return;current().valanceFinishes[current().product]=resolveValanceFinish(current().product,ui.valance.value).finish;syncValanceControls();requestRender();});
ui.hardware.addEventListener('change',()=>{if(!current())return;current().curtainHardware=curtainHardwareFor(ui.hardware.value,current().hardwareFinish).id;syncCurtainControls();requestRender();});
ui.hardwareFinish.addEventListener('change',()=>{if(!current())return;current().hardwareFinish=curtainHardwareFor(current().curtainHardware,ui.hardwareFinish.value).finish.id;syncCurtainControls();requestRender();});
curtainPlacement.forEach(({key,input})=>input.addEventListener('input',()=>{if(!current())return;current().curtainMount=normalizeCurtainMount({...current().curtainMount,[key]:Number(input.value)/100});syncCurtainControls();requestRender();}));
ui.original.addEventListener('change',requestRender);
ui.add.addEventListener('click',()=>{if(!photo||windows.length>=MAX_WINDOWS)return;windows.push(makeWindow(windows.length,false,current()));active=windows.length-1;ui.original.checked=false;syncControls();ensureTexture(current());requestRender();});
ui.remove.addEventListener('click',()=>{if(windows.length<2)return;windows.splice(active,1);active=Math.max(0,active-1);syncControls();requestRender();});
ui.reset.addEventListener('click',()=>{if(!current())return;current().corners=defaultCorners(ui.imageLabel.textContent.startsWith('Example'),active);requestRender();});
function wrapText(ctx,text,maxWidth){const lines=[];let line='';for(const word of text.split(/\s+/)){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>maxWidth){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);return lines;}
ui.download.addEventListener('click',async()=>{
 if(!photo||texturePending>0)return;ui.download.disabled=true;ui.downloadStatus.textContent='Preparing your preview…';
 try{
  const font=Math.max(14,Math.round(ui.canvas.width/80)),lineHeight=Math.round(font*1.55),padding=Math.max(22,Math.round(ui.canvas.width*.025));
  const output=document.createElement('canvas');output.width=ui.canvas.width;const out=output.getContext('2d');out.font=font+'px Arial';
  const text=[...windows.flatMap((window,index)=>{const swatch=swatchFor(window),product=productFor(window),motion=previewMotion(window),operation=(window.product==='cellular'?motion.cellularSummary:motion.sliderOutput)+(window.product==='zebra'?' · '+zebraAlignmentLabel(window.alignment):'')+(window.product==='curtains'?' · '+curtainHardwareSummary(window):'')+(VALANCE_CHOICES[window.product]?' · Valance: '+valanceFor(window).label:'');return wrapText(out,`Window ${index+1}: ${product.name} · ${swatch.code||'Catalog example'} · ${swatch.label||''} · ${operation}`,output.width-padding*2);}),...wrapText(out,'Illustrated preview only. Confirm color, fabric, availability and measured fit with Qua.',output.width-padding*2)];
  out.font=`bold ${font*1.12}px Arial`;const heading=wrapText(out,'ELEVATED WINDOWS PDX · YOUR WINDOW PREVIEW',output.width-padding*2);out.font=Math.max(11,font*.85)+'px Arial';const contact=wrapText(out,'www.elevatedwindowspdx.com · (503) 998-4348',output.width-padding*2);
  const footerHeight=padding*2+lineHeight*(heading.length+text.length+contact.length);output.height=ui.canvas.height+footerHeight;drawScene(out,{outline:false,original:false});out.fillStyle='#f5f3ec';out.fillRect(0,ui.canvas.height,output.width,footerHeight);out.fillStyle='#244b3d';let y=ui.canvas.height+padding+font;out.font=`bold ${font*1.12}px Arial`;heading.forEach(line=>{out.fillText(line,padding,y);y+=lineHeight;});out.font=font+'px Arial';text.forEach(line=>{out.fillText(line,padding,y);y+=lineHeight;});out.font=Math.max(11,font*.85)+'px Arial';contact.forEach(line=>{out.fillText(line,padding,y);y+=lineHeight;});
  const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));if(!blob)throw new Error('The image could not be prepared.');
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='elevated-windows-my-preview.png';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);ui.downloadStatus.textContent='Your preview is ready. Check your downloads or your browser’s save prompt. It has not been sent to us.';
 }catch{fail('Your preview could not be downloaded in this browser. You can take a screenshot or try another browser.');ui.downloadStatus.textContent='Your on-screen preview is still here.';}finally{syncDownload();}
});
async function initialize(){
 try{
  if(!context)throw new Error('This browser does not support the photo preview. Please use a recent Chrome, Edge or Safari browser.');
  const response=await fetch('/assets/window-preview/catalog.json?v=20261124-honeycomb-reviewed-v2');if(!response.ok)throw new Error('The catalog could not load. Please try again in a moment.');const catalog=await response.json();
  products=(catalog.products||[]).filter(p=>p.id&&Array.isArray(p.swatches)&&p.swatches.length).map(p=>({...p,swatches:p.swatches.filter(s=>s.id&&safeAsset(s.image))})).filter(p=>p.swatches.length);
  if(!products.length)throw new Error('No catalog colors are available right now. Please browse the product catalogs below.');
  productMap=new Map(products.map(p=>[p.id,p]));ui.product.replaceChildren(...products.map(p=>{const option=document.createElement('option');option.value=p.id;option.textContent=p.name;return option;}));ui.product.disabled=false;setupHandles();await useExample();
 }catch(error){ui.loading.hidden=true;fail(error.message);}
}
initialize();
