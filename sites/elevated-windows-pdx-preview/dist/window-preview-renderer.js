/**
 * Browser-local, illustrative window treatment rendering. No network or storage.
 *
 * drawTreatment(ctx, {corners:[TL,TR,BR,BL], product, color, texture, openness,
 *                     alignment, vaneOpen, curtainHardware, hardwareColor,
 *                     curtainMount:{side,top,bottom},
 *                     cellularTopDown, cellularBottomUp, valanceFinish})
 * draws only the treatment, using the caller's image-coordinate transform.
 * openness: 0 = lowered/closed; 1 = raised (curtains drawn to the sides).
 * zebra alignment: 0 = open, .5 = closed, 1 = open; default .5.
 * sheer vaneOpen: 0 = closed, 1 = open; effective only when fully lowered.
 * Cellular top-down/bottom-up are independent opening fractions whose sum may
 * not exceed 1; bottom-up falls back to openness for older callers.
 * Roman openness collects broad fabric layers from the bottom; a visible fold
 * stack remains under the top mount at full raise (illustrative proportions).
 * Curtain corners mark the glass. Mount extensions project onto the wall:
 * side is per side as a share of glass width; top/bottom share glass height.
 * Returns {ok:false,error} for bad geometry/options; never changes the photo.
 *
 * Family silhouettes and central trimmed swatch sampling adapt the owner's
 * Shadexs shade-display.js (2026-10-29). Horizontal Shangri-La vanes, curtains,
 * perspective mapping and Canvas drawing are new. The result illustrates style
 * and a catalog swatch; it is not a light-transmission or measured-fit model.
 */

export const TREATMENT_PRODUCTS = Object.freeze([
  'roller', 'zebra', 'cellular', 'roman', 'sheer', 'faux-wood', 'venetian', 'curtains'
]);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cross = (a, b, c) => (b.x-a.x)*(c.y-b.y) - (b.y-a.y)*(c.x-b.x);

const VALANCE_FINISH_COLORS=Object.freeze({white:'#e8e5dc',black:'#30312d',gray:'#a4a5a0',beige:'#c9b797'});

/** Only owner-approved finish choices are accepted for each shade family. */
export function resolveValanceFinish(product,finish) {
  const allowed=product==='cellular'?['white','beige','black','gray']:product==='sheer'?['white','black','gray','fabric']:(product==='roller'||product==='zebra')?['fabric','white','black','gray']:[];
  if(!allowed.length)return {finish:null,color:null,fabricWrapped:false};
  const selected=allowed.includes(finish)?finish:allowed[0];
  return {finish:selected,color:selected==='fabric'?null:VALANCE_FINISH_COLORS[selected],fabricWrapped:selected==='fabric'};
}

export function normalizeCellularPosition(topDown=0,bottomUp=0) {
  const top=Number.isFinite(topDown)?clamp(topDown,0,1):0;
  const bottom=Number.isFinite(bottomUp)?clamp(bottomUp,0,1-top):0;
  return {topDown:top,bottomUp:bottom};
}

/** Geometry reserves two moving rails and a small compressed pleat package, so
 * even fully collapsed fabric never becomes negative or allows rails to cross. */
export function getCellularLayout(height,topDown=0,bottomUp=0) {
  if (!Number.isFinite(height)||height<16)throw new RangeError('A cellular preview needs at least 16 pixels of height.');
  const {topDown:top,bottomUp:bottom}=normalizeCellularPosition(topDown,bottomUp);
  const headrailHeight=clamp(height*.035,7,32),railHeight=clamp(height*.012,2.5,10),stackHeight=clamp(height*.025,4,26);
  const travel=Math.max(0,height-headrailHeight-railHeight*2-stackHeight);
  const topRailY=headrailHeight+top*travel;
  const bottomRailY=headrailHeight+railHeight+stackHeight+(1-bottom)*travel;
  const fabricTop=topRailY+railHeight,fabricBottom=bottomRailY;
  return {topDown:top,bottomUp:bottom,headrailHeight,railHeight,stackHeight,travel,topRailY,bottomRailY,fabricTop,fabricBottom,fabricHeight:Math.max(stackHeight,fabricBottom-fabricTop),gapAbove:topRailY-headrailHeight,gapBelow:Math.max(0,height-bottomRailY-railHeight)};
}

/** Roman fabric is collected into overlapping bottom folds, never rolled into
 * a thin rail. Stack depth here is illustrative, not a manufacturing formula. */
export function getRomanLayout(height,openness=0) {
  if (!Number.isFinite(height)||height<16)throw new RangeError('A Roman preview needs at least 16 pixels of height.');
  const open=Number.isFinite(openness)?clamp(openness,0,1):0;
  const headrailHeight=Math.max(6,Math.min(18,height*.03));
  const loweredHeight=height-headrailHeight,stackHeightFull=loweredHeight*.225;
  const lowerEdge=headrailHeight+loweredHeight*(1-open*(1-.225));
  const collectedHeight=stackHeightFull*Math.pow(open,.65);
  const flatBottom=Math.max(headrailHeight,lowerEdge-collectedHeight);
  const panelPitch=loweredHeight/5.5,flatFoldYs=[];
  for(let y=headrailHeight+panelPitch;y<flatBottom-panelPitch*.12;y+=panelPitch)flatFoldYs.push(y);
  const collectedCount=open*5,folds=[];
  if(collectedHeight>0){
    const spacing=collectedHeight/(collectedCount+1);
    for(let i=0;i<5;i++){
      const opacity=clamp(collectedCount-i,0,1);
      if(opacity>0)folds.push({top:flatBottom+i*spacing,bottom:Math.min(lowerEdge,flatBottom+(i+2)*spacing),opacity});
    }
  }
  return {openness:open,headrailHeight,loweredHeight,stackHeightFull,lowerEdge,collectedHeight,flatBottom,panelPitch,flatFoldYs,collectedCount,folds};
}

/** Normalize movement separately from the fabric/vane setting. A raised sheer
 * always has closed vanes, even if a caller supplies a contradictory setting. */
export function resolveTreatmentState(options={}) {
  const product=TREATMENT_PRODUCTS.includes(options.product)?options.product:'roller';
  const openness=Number.isFinite(options.openness)?clamp(options.openness,0,1):0;
  const alignment=Number.isFinite(options.alignment)?clamp(options.alignment,0,1):.5;
  const requestedVaneOpen=Number.isFinite(options.vaneOpen)?clamp(options.vaneOpen,0,1):0;
  const fullyLowered=openness<=.001;
  const vaneOpen=product==='sheer'&&fullyLowered?requestedVaneOpen:0;
  const state={product,openness,alignment,requestedVaneOpen,vaneOpen,fullyLowered};
  if (product==='cellular') {
    const position=normalizeCellularPosition(options.cellularTopDown,Number.isFinite(options.cellularBottomUp)?options.cellularBottomUp:openness);
    state.cellularTopDown=position.topDown;state.cellularBottomUp=position.bottomUp;
  }
  return state;
}

/** Actual solid-band intervals for two zebra fabric/mesh layers. Each layer is
 * half fabric and half mesh. Moving one complete pitch returns to open, while
 * a half-pitch shift covers every mesh opening with the other layer's fabric. */
export function zebraLayerBands(top,bottom,period,alignment=.5) {
  if (![top,bottom,period].every(Number.isFinite)||bottom<=top||period<.25||(bottom-top)/period>4096) return [[],[]];
  const phase=Number.isFinite(alignment)?clamp(alignment,0,1):.5;
  const layer=offset=>{
    const bands=[];
    for (let start=top+offset-period;start<bottom;start+=period) {
      const a=Math.max(top,start),b=Math.min(bottom,start+period/2);
      if (b>a)bands.push({top:a,bottom:b});
    }
    return bands;
  };
  return [layer(0),layer(phase*period)];
}

export function validateWindowCorners(corners) {
  if (!Array.isArray(corners) || corners.length !== 4 || corners.some(p => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
    return {valid:false, reason:'Choose four window corners in order: top left, top right, bottom right, bottom left.'};
  }
  const turns = corners.map((p,i) => cross(p,corners[(i+1)%4],corners[(i+2)%4]));
  if (turns.some(turn => Math.abs(turn) < 1) || !(turns.every(turn=>turn>0) || turns.every(turn=>turn<0))) {
    return {valid:false, reason:'Keep the window corners in a simple, convex outline without crossing the edges.'};
  }
  const area = Math.abs(corners.reduce((sum,p,i) => sum+p.x*corners[(i+1)%4].y-corners[(i+1)%4].x*p.y,0))/2;
  if (area < 36 || corners.some((p,i) => distance(p,corners[(i+1)%4]) < 4)) {
    return {valid:false, reason:'Make the window outline a little larger.'};
  }
  return {valid:true, area};
}

/** Maps normalized local coordinates to a convex quadrilateral (homography). */
export function createQuadMapper(corners) {
  const validation = validateWindowCorners(corners);
  if (!validation.valid) throw new RangeError(validation.reason);
  const [p0,p1,p2,p3] = corners;
  const dx1=p1.x-p2.x, dx2=p3.x-p2.x, dx3=p0.x-p1.x+p2.x-p3.x;
  const dy1=p1.y-p2.y, dy2=p3.y-p2.y, dy3=p0.y-p1.y+p2.y-p3.y;
  let g=0,h=0;
  if (Math.abs(dx3)+Math.abs(dy3)>1e-8) {
    const denominator=dx1*dy2-dx2*dy1;
    if (Math.abs(denominator)<1e-8) throw new RangeError('The window outline is too narrow.');
    g=(dx3*dy2-dx2*dy3)/denominator;
    h=(dx1*dy3-dx3*dy1)/denominator;
  }
  const a=p1.x-p0.x+g*p1.x, b=p3.x-p0.x+h*p3.x;
  const d=p1.y-p0.y+g*p1.y, e=p3.y-p0.y+h*p3.y;
  return (u,v) => {
    const divisor=g*u+h*v+1;
    return {x:(a*u+b*v+p0.x)/divisor, y:(d*u+e*v+p0.y)/divisor};
  };
}

/** Wall-mount extensions relative to the glass opening, not fabrication sizes. */
export function normalizeCurtainMount(mount={}) {
  const values=mount&&typeof mount==='object'?mount:{};
  const value=(key,fallback,min,max)=>Number.isFinite(values[key])?clamp(values[key],min,max):fallback;
  return {side:value('side',.16,.04,.50),top:value('top',.10,.03,.40),bottom:value('bottom',.20,0,.80)};
}

/** Extrapolate the same window plane onto the surrounding wall. No clipping to
 * the glass rectangle: open curtains expose the original window and wall. */
export function getCurtainMountCorners(corners,mount={}) {
  const {side,top,bottom}=normalizeCurtainMount(mount);
  const project=createQuadMapper(corners);
  const expanded=[project(-side,-top),project(1+side,-top),project(1+side,1+bottom),project(-side,1+bottom)];
  if (!validateWindowCorners(expanded).valid)throw new RangeError('Reduce the curtain wall extensions for this camera angle.');
  return expanded;
}

function normalizedHardwareColor(value) {
  return typeof value==='string'&&/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)?normalizedColor(value):'#3f403a';
}

function canvasFor(width,height) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(width,height);
  if (typeof document !== 'undefined') {
    const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height; return canvas;
  }
  throw new Error('Canvas is unavailable in this browser.');
}

function normalizedColor(value) {
  if (typeof value !== 'string' || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) return '#d2c9b9';
  return value.length === 4 ? '#'+[...value.slice(1)].map(c=>c+c).join('') : value;
}

/** Trimmed median of central fabric pixels, avoiding most printed labels. */
export function sampleSwatchColor(image) {
  const sourceWidth=image?.naturalWidth || image?.width;
  const sourceHeight=image?.naturalHeight || image?.height;
  if (!(sourceWidth>0 && sourceHeight>0)) throw new Error('The catalog swatch has not loaded.');
  const canvas=canvasFor(48,48), ctx=canvas.getContext('2d',{willReadFrequently:true});
  if (!ctx) throw new Error('Color sampling is unavailable.');
  const width=sourceWidth*.56, height=sourceHeight*.56;
  ctx.drawImage(image,(sourceWidth-width)/2,(sourceHeight-height)/2,width,height,0,0,48,48);
  const pixels=ctx.getImageData(0,0,48,48).data, samples=[];
  for (let i=0;i<pixels.length;i+=4) if (pixels[i+3]>239) {
    samples.push({r:pixels[i],g:pixels[i+1],b:pixels[i+2],light:.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2]});
  }
  if (samples.length<32) throw new Error('The catalog swatch has no usable color area.');
  samples.sort((a,b)=>a.light-b.light);
  const middle=samples.slice(Math.floor(samples.length*.25),Math.ceil(samples.length*.75));
  const channel=key=>middle.map(s=>s[key]).sort((a,b)=>a-b)[Math.floor(middle.length/2)];
  return '#'+['r','g','b'].map(key=>channel(key).toString(16).padStart(2,'0')).join('');
}

function roundedRect(ctx,x,y,width,height,radius) {
  const r=Math.min(radius,width/2,height/2);
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+width-r,y);ctx.quadraticCurveTo(x+width,y,x+width,y+r);
  ctx.lineTo(x+width,y+height-r);ctx.quadraticCurveTo(x+width,y+height,x+width-r,y+height);
  ctx.lineTo(x+r,y+height);ctx.quadraticCurveTo(x,y+height,x,y+height-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
}

function fabricPainter(ctx,color,texture,width,product) {
  // Catalog crops sometimes show a rolled/folded product rather than a flat
  // fabric repeat. The sampled color is the primary illustration. Do not tile
  // photographed folds or zebra bands into a second competing treatment shape.
  const textureAlpha=({roller:.08,curtains:.06,'faux-wood':.20})[product] || 0;
  let pattern=null;
  if (textureAlpha>0 && texture && (texture.naturalWidth || texture.width)>0 && (texture.naturalHeight || texture.height)>0) {
    try {
      pattern=ctx.createPattern(texture,'repeat');
      const sourceWidth=texture.naturalWidth || texture.width;
      const scale=clamp(width*.32,80,240)/sourceWidth;
      if (pattern?.setTransform) pattern.setTransform({a:scale,b:0,c:0,d:scale,e:0,f:0});
    } catch (_) { pattern=null; }
  }
  return {
    textureUsed:!!pattern,
    rect(x,y,w,h,alpha=1) {
      ctx.save();ctx.globalAlpha*=alpha;ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
      if (pattern) {ctx.globalAlpha*=textureAlpha;ctx.fillStyle=pattern;ctx.fillRect(x,y,w,h);}ctx.restore();
    },
    path(alpha=1) {
      ctx.save();ctx.globalAlpha*=alpha;ctx.fillStyle=color;ctx.fill();
      if (pattern) {ctx.globalAlpha*=textureAlpha;ctx.fillStyle=pattern;ctx.fill();}ctx.restore();
    }
  };
}

function rail(ctx,width,y,height,color) {
  const gradient=ctx.createLinearGradient(0,y,0,y+height);
  gradient.addColorStop(0,'rgba(255,255,255,.76)');gradient.addColorStop(.45,color);gradient.addColorStop(1,'rgba(38,44,36,.36)');
  roundedRect(ctx,0,y,width,height,Math.min(4,height*.3));ctx.fillStyle=color;ctx.fill();ctx.fillStyle=gradient;ctx.fill();
  ctx.strokeStyle='rgba(30,36,30,.16)';ctx.lineWidth=Math.max(.8,width/800);ctx.stroke();
}

function boxValance(ctx,width,height,color,paint) {
  const cap=Math.max(2,Math.min(9,width*.018));
  // An illustrated fabric-covered cassette, not a product specification.
  ctx.save();roundedRect(ctx,.5,.5,width-1,height-1,Math.max(2,height*.09));ctx.clip();
  ctx.fillStyle='#dddacf';ctx.fillRect(0,0,width,height);
  paint.rect(cap,0,width-cap*2,height);
  const face=ctx.createLinearGradient(0,0,0,height);
  face.addColorStop(0,'rgba(255,255,255,.22)');face.addColorStop(.18,'rgba(255,255,255,.04)');face.addColorStop(.8,'rgba(20,25,20,.025)');face.addColorStop(1,'rgba(20,25,20,.19)');
  ctx.fillStyle=face;ctx.fillRect(cap,0,width-cap*2,height);
  const end=ctx.createLinearGradient(0,0,0,height);
  end.addColorStop(0,'#f3f1e9');end.addColorStop(.55,'#e4e1d6');end.addColorStop(1,'#b8b6aa');ctx.fillStyle=end;
  ctx.fillRect(0,0,cap,height);ctx.fillRect(width-cap,0,cap,height);
  ctx.strokeStyle='rgba(32,37,30,.19)';ctx.lineWidth=Math.max(.7,width/900);
  ctx.beginPath();ctx.moveTo(cap,0);ctx.lineTo(cap,height);ctx.moveTo(width-cap,0);ctx.lineTo(width-cap,height);ctx.stroke();
  ctx.restore();
  roundedRect(ctx,.5,.5,width-1,height-1,Math.max(2,height*.09));ctx.strokeStyle='rgba(28,34,27,.25)';ctx.lineWidth=1;ctx.stroke();
  ctx.strokeStyle='rgba(26,32,25,.27)';ctx.beginPath();ctx.moveTo(cap,height-.5);ctx.lineTo(width-cap,height-.5);ctx.stroke();
}

function plainBoxValance(ctx,width,height,color) {
  const cap=Math.max(2,Math.min(9,width*.018));
  ctx.save();roundedRect(ctx,.5,.5,width-1,height-1,Math.max(2,height*.09));ctx.clip();
  ctx.fillStyle=color;ctx.fillRect(0,0,width,height);
  const face=ctx.createLinearGradient(0,0,0,height);
  face.addColorStop(0,'rgba(255,255,255,.20)');face.addColorStop(.2,'rgba(255,255,255,.02)');face.addColorStop(.8,'rgba(20,25,20,.025)');face.addColorStop(1,'rgba(20,25,20,.20)');
  ctx.fillStyle=face;ctx.fillRect(cap,0,width-cap*2,height);
  const ends=ctx.createLinearGradient(0,0,0,height);ends.addColorStop(0,'rgba(255,255,255,.12)');ends.addColorStop(1,'rgba(20,25,20,.18)');
  ctx.fillStyle=ends;ctx.fillRect(0,0,cap,height);ctx.fillRect(width-cap,0,cap,height);
  ctx.strokeStyle='rgba(32,37,30,.19)';ctx.lineWidth=Math.max(.7,width/900);ctx.beginPath();ctx.moveTo(cap,0);ctx.lineTo(cap,height);ctx.moveTo(width-cap,0);ctx.lineTo(width-cap,height);ctx.stroke();ctx.restore();
  roundedRect(ctx,.5,.5,width-1,height-1,Math.max(2,height*.09));ctx.strokeStyle='rgba(28,34,27,.25)';ctx.lineWidth=1;ctx.stroke();
  ctx.strokeStyle='rgba(26,32,25,.27)';ctx.beginPath();ctx.moveTo(cap,height-.5);ctx.lineTo(width-cap,height-.5);ctx.stroke();
}

function curtainWallBrackets(ctx,width,panelTop,color,targetY) {
  const plateWidth=Math.max(3,Math.min(11,width*.014));
  const plateHeight=Math.max(4,panelTop*.32);
  for (const x of [width*.08,width*.92]) {
    roundedRect(ctx,x-plateWidth/2,1,plateWidth,plateHeight,1);
    ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='rgba(28,32,27,.24)';ctx.lineWidth=.8;ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=Math.max(2,plateWidth*.3);
    ctx.beginPath();ctx.moveTo(x,1+plateHeight*.6);ctx.lineTo(x+plateWidth*.75,targetY);ctx.lineTo(x+plateWidth*.75+2,targetY);ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.28)';ctx.lineWidth=.7;
    ctx.beginPath();ctx.moveTo(x,2);ctx.lineTo(x,Math.min(plateHeight,5));ctx.stroke();
  }
}

function curtainWallHardware(ctx,width,panelTop,kind,color) {
  if (kind==='track') {
    // Rectangular CandyFlat-style wall track: slim face, brackets and gliders,
    // no decorative finials. Catalog selection is maintained by the caller.
    const inset=Math.max(2,Math.min(9,width*.012));
    const y=panelTop*.24,height=Math.max(3,panelTop*.23),bottom=y+height;
    curtainWallBrackets(ctx,width,panelTop,color,y+height*.5);
    ctx.fillStyle=color;ctx.fillRect(inset,y,width-inset*2,height);
    const finish=ctx.createLinearGradient(0,y,0,bottom);
    finish.addColorStop(0,'rgba(255,255,255,.25)');finish.addColorStop(.5,'rgba(255,255,255,.015)');finish.addColorStop(1,'rgba(24,28,23,.22)');
    ctx.fillStyle=finish;ctx.fillRect(inset,y,width-inset*2,height);
    ctx.strokeStyle='rgba(27,32,26,.25)';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(inset,y);ctx.lineTo(width-inset,y);ctx.lineTo(width-inset,bottom);ctx.lineTo(inset,bottom);ctx.closePath();ctx.stroke();
    ctx.strokeStyle='rgba(21,26,21,.25)';ctx.beginPath();ctx.moveTo(inset,bottom-height*.2);ctx.lineTo(width-inset,bottom-height*.2);ctx.stroke();
    return {kind,bottom};
  }
  // Round tube with ball finials, wall plates and hanging rings.
  const y=panelTop*.38,thickness=Math.max(2.5,panelTop*.14);
  const radius=Math.max(3,Math.min(7,thickness*.95));
  const endX=Math.max(radius+1,width*.014);
  curtainWallBrackets(ctx,width,panelTop,color,y);
  roundedRect(ctx,endX,y-thickness/2,width-endX*2,thickness,thickness/2);ctx.fillStyle=color;ctx.fill();
  const finish=ctx.createLinearGradient(0,y-thickness/2,0,y+thickness/2);
  finish.addColorStop(0,'rgba(255,255,255,.31)');finish.addColorStop(.45,'rgba(255,255,255,.015)');finish.addColorStop(1,'rgba(20,25,20,.3)');
  ctx.fillStyle=finish;ctx.fill();
  for (const x of [endX,width-endX]) {
    ctx.beginPath();ctx.ellipse(x,y,radius,radius,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    ctx.strokeStyle='rgba(27,32,26,.23)';ctx.lineWidth=.8;ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.36)';ctx.lineWidth=Math.max(.8,radius*.22);
    ctx.beginPath();ctx.ellipse(x-radius*.17,y-radius*.18,radius*.55,radius*.55,0,Math.PI*1.05,Math.PI*1.68);ctx.stroke();
  }
  return {kind:'rod',center:y};
}

function surfaceLight(ctx,x,y,width,height,amount=.10) {
  const light=ctx.createLinearGradient(x,y,x+width,y);
  light.addColorStop(0,`rgba(255,255,255,${amount})`);light.addColorStop(.46,'rgba(255,255,255,0)');light.addColorStop(1,`rgba(20,25,20,${amount*.8})`);
  ctx.fillStyle=light;ctx.fillRect(x,y,width,height);
}

function drawCellular(ctx,width,height,paint,topDown,bottomUp,valanceFinish) {
  const layout=getCellularLayout(height,topDown,bottomUp);
  const {headrailHeight,railHeight,topRailY,bottomRailY,fabricTop,fabricHeight,gapAbove}=layout;
  // Main Catalog TDBU diagrams use a compact fixed light headrail, two moving
  // rails and four thin suspension cords in inset pairs, not a deep cornice.
  if (gapAbove>.5)for (const x of [width*.20,width*.22,width*.78,width*.80]) {
    ctx.strokeStyle='rgba(33,38,30,.24)';ctx.lineWidth=Math.max(.7,Math.min(1.3,width*.002));ctx.beginPath();ctx.moveTo(x,headrailHeight);ctx.lineTo(x,topRailY+railHeight*.35);ctx.stroke();
    ctx.strokeStyle='rgba(250,248,238,.76)';ctx.lineWidth=Math.max(.35,Math.min(.7,width*.001));ctx.beginPath();ctx.moveTo(x-.15,headrailHeight);ctx.lineTo(x-.15,topRailY+railHeight*.35);ctx.stroke();
  }
  paint.rect(0,fabricTop,width,fabricHeight);
  const visiblePleats=Math.min(36,Math.max(5,Math.floor(fabricHeight/2.4)));
  const step=fabricHeight/visiblePleats;
  for (let i=0;i<visiblePleats;i++) {
    const y=fabricTop+i*step,h=Math.min(step,fabricTop+fabricHeight-y);
    const fold=ctx.createLinearGradient(0,y,0,y+h);
    fold.addColorStop(0,'rgba(255,255,255,.28)');fold.addColorStop(.45,'rgba(255,255,255,.015)');fold.addColorStop(1,'rgba(28,34,27,.19)');
    ctx.fillStyle=fold;ctx.fillRect(0,y,width,h);
    ctx.fillStyle='rgba(40,44,35,.13)';ctx.fillRect(0,y+h-Math.min(.7,h*.18),width,Math.min(.7,h*.18));
  }
  surfaceLight(ctx,0,fabricTop,width,fabricHeight,.04);
  const finish=resolveValanceFinish('cellular',valanceFinish),isWhite=finish.finish==='white';
  rail(ctx,width,topRailY,railHeight,isWhite?'#e5e2d8':finish.color);
  rail(ctx,width,bottomRailY,railHeight,isWhite?'#e5e2d8':finish.color);
  rail(ctx,width,0,headrailHeight,isWhite?'#e8e5dc':finish.color);
  // Small end caps make the fixed cassette/valance read as hardware.
  const cap=Math.max(2,Math.min(5,width*.012));
  ctx.fillStyle=isWhite?'rgba(208,207,196,.75)':finish.color;ctx.fillRect(0,1,cap,Math.max(1,headrailHeight-2));ctx.fillRect(width-cap,1,cap,Math.max(1,headrailHeight-2));
}

function drawRoman(ctx,width,height,paint,openness) {
  const layout=getRomanLayout(height,openness);
  const {headrailHeight,loweredHeight,lowerEdge,flatFoldYs,panelPitch,folds}=layout;
  const hemCurve=Math.min(loweredHeight*.012,Math.max(1,(lowerEdge-headrailHeight)*.06));
  ctx.save();ctx.beginPath();ctx.moveTo(0,headrailHeight);ctx.lineTo(width,headrailHeight);
  ctx.lineTo(width,lowerEdge-hemCurve);ctx.quadraticCurveTo(width*.5,lowerEdge+hemCurve,0,lowerEdge-hemCurve);ctx.closePath();ctx.clip();
  paint.rect(0,headrailHeight,width,lowerEdge-headrailHeight);
  surfaceLight(ctx,0,headrailHeight,width,lowerEdge-headrailHeight,.07);
  // The uncollected front remains full-size; its broad horizontal panel lines
  // are anchored to the lowered fabric instead of being squeezed up uniformly.
  for(const y of flatFoldYs){
    const depth=panelPitch*.13,curve=panelPitch*.028;
    ctx.beginPath();ctx.moveTo(0,y);ctx.quadraticCurveTo(width*.5,y+curve,width,y);
    ctx.lineTo(width,y+depth);ctx.quadraticCurveTo(width*.5,y+depth+curve,0,y+depth);ctx.closePath();
    const fold=ctx.createLinearGradient(0,y,0,y+depth);fold.addColorStop(0,'rgba(27,32,26,0)');fold.addColorStop(1,'rgba(27,32,26,.17)');ctx.fillStyle=fold;ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.22)';ctx.lineWidth=Math.max(.8,height*.0015);ctx.beginPath();ctx.moveTo(0,y);ctx.quadraticCurveTo(width*.5,y+curve,width,y);ctx.stroke();
  }
  // Lower panels progressively gather into broad overlapping faces, each with
  // a softly curved hem and shadow. The final folded package stays substantial.
  for(const fold of [...folds].reverse()){
    const depth=fold.bottom-fold.top,curve=Math.min(depth*.18,loweredHeight*.018);
    ctx.save();ctx.globalAlpha*=fold.opacity;
    ctx.beginPath();ctx.moveTo(0,fold.top);ctx.lineTo(width,fold.top);ctx.lineTo(width,fold.bottom-curve);
    ctx.quadraticCurveTo(width*.5,fold.bottom+curve,0,fold.bottom-curve);ctx.closePath();paint.path();
    const face=ctx.createLinearGradient(0,fold.top,0,fold.bottom);
    face.addColorStop(0,'rgba(255,255,255,.19)');face.addColorStop(.45,'rgba(255,255,255,.01)');face.addColorStop(1,'rgba(27,32,26,.23)');ctx.fillStyle=face;ctx.fill();
    ctx.strokeStyle='rgba(27,32,26,.31)';ctx.lineWidth=Math.max(1,Math.min(3,height*.003));ctx.beginPath();ctx.moveTo(0,fold.bottom-curve);ctx.quadraticCurveTo(width*.5,fold.bottom+curve,width,fold.bottom-curve);ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.26)';ctx.lineWidth=Math.max(.7,height*.001);ctx.beginPath();ctx.moveTo(0,fold.bottom-curve-1);ctx.quadraticCurveTo(width*.5,fold.bottom+curve-1,width,fold.bottom-curve-1);ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  rail(ctx,width,0,headrailHeight,'#e4e1d7');
}

function drawLocal(ctx,width,height,{product,color,texture,openness,alignment,vaneOpen,curtainHardware,hardwareColor,curtainMount,cellularTopDown,cellularBottomUp,valanceFinish}) {
  const paint=fabricPainter(ctx,color,texture,width,product);
  const hasValance=product==='roller'||product==='zebra'||product==='sheer';
  const top=hasValance?Math.max(12,Math.min(72,height*.075)):Math.max(6,Math.min(15,height*.035));
  const bottomRail=Math.max(3,Math.min(8,height*.016));
  // A raised treatment still has a compact fabric/headrail stack at the top.
  const drop=top+Math.max(height*.025,(height-top-bottomRail)*(1-openness));
  const body=Math.max(1,drop-top);
  if (product==='curtains') {
    const glassTop=height*curtainMount.top/(1+curtainMount.top+curtainMount.bottom);
    const curtainTop=Math.max(4,Math.min(45,height*.055,glassTop*.82));
    const curtainHeight=height-curtainTop-2;
    // Fully open panels stack in the added wall area beside the glass.
    const openPanelRatio=clamp(curtainMount.side/(1+curtainMount.side*2)*.9,.025,.225);
    const panelWidth=width*(.505-(.505-openPanelRatio)*openness);
    const hardware=curtainWallHardware(ctx,width,curtainTop,curtainHardware,hardwareColor);
    const panel=(left,panelW,isRight) => {
      const right=left+panelW, bottom=curtainTop+curtainHeight;
      ctx.save();ctx.beginPath();ctx.moveTo(left,curtainTop);ctx.lineTo(right,curtainTop);
      ctx.bezierCurveTo(right-panelW*.025,curtainTop+curtainHeight*.4,right+panelW*.035,bottom-curtainHeight*.12,right,bottom);
      for (let i=8;i>=0;i--) {
        const x=left+panelW*i/8;ctx.lineTo(x,bottom+(i%2?-.004:.004)*height);
      }
      ctx.bezierCurveTo(left-panelW*.015,bottom-curtainHeight*.12,left+panelW*.025,curtainTop+curtainHeight*.35,left,curtainTop);
      ctx.closePath();ctx.clip();paint.rect(left-1,curtainTop-1,panelW+2,curtainHeight+5);
      const folds=Math.max(5,Math.round(panelW/(width*.06)));
      for (let i=0;i<folds;i++) {
        const x=left+panelW*i/folds, foldWidth=panelW/folds;
        const fold=ctx.createLinearGradient(x,0,x+foldWidth,0);
        fold.addColorStop(0,'rgba(24,30,25,.21)');fold.addColorStop(.28,'rgba(255,255,255,.18)');fold.addColorStop(.65,'rgba(255,255,255,.01)');fold.addColorStop(1,'rgba(22,28,22,.22)');
        ctx.fillStyle=fold;ctx.fillRect(x,curtainTop,foldWidth+1,curtainHeight+5);
      }
      ctx.strokeStyle='rgba(34,39,32,.19)';ctx.lineWidth=Math.max(1,width*.002);ctx.beginPath();ctx.moveTo(left,bottom-9);ctx.lineTo(right,bottom-9);ctx.stroke();
      ctx.restore();
      ctx.strokeStyle='rgba(25,31,24,.27)';ctx.lineWidth=Math.max(1,width*.002);ctx.beginPath();ctx.moveTo(isRight?left:right,curtainTop);ctx.lineTo(isRight?left:right,bottom);ctx.stroke();
      const rings=Math.max(4,Math.round(panelW/(width*.07)));
      for (let i=0;i<rings;i++) {
        const x=left+panelW*(i+.5)/rings;
        if (hardware.kind==='track') {
          const gliderWidth=Math.max(1.5,Math.min(4,width*.004));
          ctx.fillStyle=hardwareColor;ctx.fillRect(x-gliderWidth/2,hardware.bottom,gliderWidth,Math.max(1,curtainTop-hardware.bottom+1));
          ctx.fillRect(x-gliderWidth,hardware.bottom,gliderWidth*2,Math.max(1,gliderWidth*.7));
        } else {
          const center=(hardware.center+curtainTop)/2,radius=(curtainTop-hardware.center)/2+1;
          ctx.strokeStyle=hardwareColor;ctx.lineWidth=Math.max(1.2,Math.min(3,width*.004));ctx.beginPath();ctx.ellipse(x,center,Math.max(2,Math.min(5,width*.005)),radius,0,0,Math.PI*2);ctx.stroke();
          ctx.strokeStyle='rgba(255,255,255,.20)';ctx.lineWidth=.6;ctx.beginPath();ctx.ellipse(x-.35,center,Math.max(1.5,Math.min(4.6,width*.0045)),radius-.3,0,Math.PI*.5,Math.PI*1.5);ctx.stroke();
        }
      }
    };
    panel(0,panelWidth,false);panel(width-panelWidth,panelWidth,true);
    return paint.textureUsed;
  }
  if (product==='roller') {
    paint.rect(0,top,width,body);surfaceLight(ctx,0,top,width,body,.085);
  } else if (product==='zebra') {
    // Two complete fabric/mesh layers. Aligned mesh is open; half a pitch of
    // travel puts the front fabric over the back mesh and closes the shade.
    paint.rect(0,top,width,body,.08);
    paint.rect(0,top,width,body,.08);
    // At exact closed alignment the layers form one uninterrupted face. Paint
    // that union once so fractional-pixel band edges cannot leak hairline gaps.
    if (Math.abs(alignment-.5)<1e-8)paint.rect(0,top,width,body);
    const band=Math.max(18,height/9.6);
    const layers=zebraLayerBands(top,drop,band,alignment);
    for (let index=0;index<layers.length;index++) for (const segment of layers[index]) {
      const h=segment.bottom-segment.top;paint.rect(0,segment.top,width,h);
      surfaceLight(ctx,0,segment.top,width,h,index===0?.045:.075);
      ctx.fillStyle=index===0?'rgba(28,34,27,.08)':'rgba(28,34,27,.14)';
      ctx.fillRect(0,segment.bottom-Math.min(.8,h),width,Math.min(.8,h));
    }
  } else if (product==='cellular') {
    drawCellular(ctx,width,height,paint,cellularTopDown,cellularBottomUp,valanceFinish);
    return paint.textureUsed;
  } else if (product==='roman') {
    drawRoman(ctx,width,height,paint,openness);
    return paint.textureUsed;
  } else if (product==='sheer') {
    // Closed vanes remain a continuous fabric face during the entire lowering
    // movement. Only at the bottom can horizontal vanes turn open into mesh.
    paint.rect(0,top,width,body,vaneOpen===0?1:.15);
    const step=Math.max(14,height/11.2);
    const vaneRatio=1-.73*vaneOpen;
    ctx.save();ctx.beginPath();ctx.rect(0,top,width,body);ctx.clip();
    for (let y=top;y<drop;y+=step) {
      const vane=step*vaneRatio,vaneY=y+(step-vane)*.5;
      paint.rect(0,vaneY,width,vane);
      const curve=ctx.createLinearGradient(0,vaneY,0,vaneY+vane);
      curve.addColorStop(0,'rgba(255,255,255,.24)');curve.addColorStop(.45,'rgba(255,255,255,.015)');curve.addColorStop(1,'rgba(27,32,26,.17)');ctx.fillStyle=curve;ctx.fillRect(0,vaneY,width,vane);
      ctx.strokeStyle='rgba(255,255,255,.35)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,vaneY+.5);ctx.quadraticCurveTo(width*.5,vaneY+1.5,width,vaneY+.5);ctx.stroke();
    }
    ctx.restore();
  } else if (product==='faux-wood' || product==='venetian') {
    const count=product==='venetian'?24:14;
    const step=Math.max(product==='venetian'?5:8,height/count);
    for (let y=top;y<drop;y+=step) {
      const slat=Math.max(1,Math.min(step*.89,drop-y));paint.rect(0,y,width,slat);
      const sheen=ctx.createLinearGradient(0,y,0,y+slat);sheen.addColorStop(0,'rgba(255,255,255,.37)');sheen.addColorStop(.35,'rgba(255,255,255,.035)');sheen.addColorStop(1,'rgba(26,32,26,.23)');ctx.fillStyle=sheen;ctx.fillRect(0,y,width,slat);
    }
    for (const x of [width*.22,width*.78]) {
      ctx.strokeStyle='rgba(255,255,255,.56)';ctx.lineWidth=Math.max(1,width*.004);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,drop);ctx.stroke();
      ctx.strokeStyle='rgba(35,40,32,.13)';ctx.lineWidth=Math.max(.7,width*.0017);ctx.beginPath();ctx.moveTo(x+1,top);ctx.lineTo(x+1,drop);ctx.stroke();
    }
  }
  if (hasValance){
    const finish=resolveValanceFinish(product,valanceFinish);
    if(finish.fabricWrapped)boxValance(ctx,width,top,color,paint);
    else plainBoxValance(ctx,width,top,finish.color);
  }
  else rail(ctx,width,0,top,'#e4e1d7');
  rail(ctx,width,Math.min(drop,height-bottomRail),bottomRail,color);
  return paint.textureUsed;
}

function triangle(ctx,image,source,destination) {
  const [s0,s1,s2]=source, [d0,d1,d2]=destination;
  const determinant=s0.x*(s1.y-s2.y)+s1.x*(s2.y-s0.y)+s2.x*(s0.y-s1.y);
  if (Math.abs(determinant)<1e-9) return;
  const solve=key => [
    (d0[key]*(s1.y-s2.y)+d1[key]*(s2.y-s0.y)+d2[key]*(s0.y-s1.y))/determinant,
    (d0[key]*(s2.x-s1.x)+d1[key]*(s0.x-s2.x)+d2[key]*(s1.x-s0.x))/determinant,
    (d0[key]*(s1.x*s2.y-s2.x*s1.y)+d1[key]*(s2.x*s0.y-s0.x*s2.y)+d2[key]*(s0.x*s1.y-s1.x*s0.y))/determinant
  ];
  const [a,c,e]=solve('x'), [b,d,f]=solve('y');
  // Slightly overlap neighboring clips so antialiasing does not leave a pale
  // mesh across the preview. The outer quadrilateral is clipped by the caller.
  const center={x:(d0.x+d1.x+d2.x)/3,y:(d0.y+d1.y+d2.y)/3};
  const expanded=destination.map(p=>{
    const dx=p.x-center.x,dy=p.y-center.y,length=Math.hypot(dx,dy);
    const factor=length>0?(length+.35)/length:1;
    return {x:center.x+dx*factor,y:center.y+dy*factor};
  });
  ctx.save();ctx.beginPath();ctx.moveTo(expanded[0].x,expanded[0].y);ctx.lineTo(expanded[1].x,expanded[1].y);ctx.lineTo(expanded[2].x,expanded[2].y);ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(image,0,0);ctx.restore();
}

function paintWarped(ctx,image,corners) {
  const map=createQuadMapper(corners);
  // A parallelogram is one affine image draw. Avoiding the triangle diagonal is
  // important for transparent sheers and the default rectangular window.
  const perspective=Math.abs(corners[0].x-corners[1].x+corners[2].x-corners[3].x)+Math.abs(corners[0].y-corners[1].y+corners[2].y-corners[3].y);
  if (perspective<.01) {
    const [p0,p1,,p3]=corners;
    ctx.save();
    ctx.transform((p1.x-p0.x)/image.width,(p1.y-p0.y)/image.width,(p3.x-p0.x)/image.height,(p3.y-p0.y)/image.height,p0.x,p0.y);
    ctx.drawImage(image,0,0);ctx.restore();return;
  }
  const columns=8, rows=10;
  ctx.save();ctx.beginPath();ctx.moveTo(corners[0].x,corners[0].y);
  for (const point of corners.slice(1))ctx.lineTo(point.x,point.y);
  ctx.closePath();ctx.clip();
  for (let y=0;y<rows;y++) for (let x=0;x<columns;x++) {
    const u0=x/columns,u1=(x+1)/columns,v0=y/rows,v1=(y+1)/rows;
    const src=[{x:u0*image.width,y:v0*image.height},{x:u1*image.width,y:v0*image.height},{x:u1*image.width,y:v1*image.height},{x:u0*image.width,y:v1*image.height}];
    const dst=[map(u0,v0),map(u1,v0),map(u1,v1),map(u0,v1)];
    triangle(ctx,image,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]]);
    triangle(ctx,image,[src[0],src[2],src[3]],[dst[0],dst[2],dst[3]]);
  }
  ctx.restore();
}

export function drawTreatment(ctx,options={}) {
  if (!ctx || typeof ctx.save!=='function' || typeof ctx.drawImage!=='function') return {ok:false,error:'A Canvas 2D drawing context is required.'};
  const {corners,product,texture=null}=options;
  if (!TREATMENT_PRODUCTS.includes(product)) return {ok:false,error:'Choose a supported window treatment.'};
  const validation=validateWindowCorners(corners);
  if (!validation.valid) return {ok:false,error:validation.reason};
  const curtainOptions=product==='curtains'?{
    curtainMount:normalizeCurtainMount(options.curtainMount),
    curtainHardware:options.curtainHardware==='track'?'track':'rod',
    hardwareColor:normalizedHardwareColor(options.hardwareColor)
  }:{};
  let renderCorners=corners;
  if (product==='curtains') {
    try {renderCorners=getCurtainMountCorners(corners,curtainOptions.curtainMount);} catch (error) {return {ok:false,error:error.message};}
  }
  const width=(distance(renderCorners[0],renderCorners[1])+distance(renderCorners[3],renderCorners[2]))/2;
  const height=(distance(renderCorners[0],renderCorners[3])+distance(renderCorners[1],renderCorners[2]))/2;
  const scale=Math.min(1.6,1000/Math.max(width,height));
  const renderWidth=Math.max(64,Math.round(width*scale)), renderHeight=Math.max(64,Math.round(height*scale));
  let canvas,paint;
  try { canvas=canvasFor(renderWidth,renderHeight);paint=canvas.getContext('2d'); } catch (error) { return {ok:false,error:error.message}; }
  if (!paint) return {ok:false,error:'Canvas rendering is unavailable.'};
  const treatmentState=resolveTreatmentState(options);
  const opacity=Number.isFinite(options.opacity)?clamp(options.opacity,0,1):1;
  const color=normalizedColor(options.color);
  const textureUsed=drawLocal(paint,renderWidth,renderHeight,{...treatmentState,...curtainOptions,product,color,texture,valanceFinish:options.valanceFinish});
  ctx.save();
  try { ctx.globalAlpha*=opacity;paintWarped(ctx,canvas,renderCorners); } finally {ctx.restore();}
  return {ok:true,product,textureUsed,state:{...treatmentState,...curtainOptions}};
}
