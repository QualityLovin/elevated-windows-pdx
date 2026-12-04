// User-facing operating travel, separate from illustrative light transmission.
const unit=(value,fallback)=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):fallback;
export function previewMotion(window={}){
 const alignment=unit(window.alignment,.5);
 if(window.product==='cellular'){
  const dual=window.cellularMode==='top-down-bottom-up';
  const topDown=dual?unit(window.cellularTop,0):0;
  const bottomUp=Math.min(unit(window.cellularBottom,0),1-topDown);
  const bottomText=bottomUp===0?'At the sill':bottomUp===1?'Fully raised':`${Math.round(bottomUp*100)}% raised`;
  const topText=topDown===0?'At the top':topDown===1?'Fully lowered':`${Math.round(topDown*100)}% lowered`;
  const summary=dual?`Top-down ${Math.round(topDown*100)}% · Bottom-up ${Math.round(bottomUp*100)}%`:`Bottom-up ${Math.round(bottomUp*100)}%`;
  return {openness:bottomUp,alignment,vaneOpen:0,cellularTopDown:topDown,cellularBottomUp:bottomUp,cellularDual:dual,cellularTopValue:Math.round(topDown*100),cellularTopOutput:topText,cellularSummary:summary,sliderValue:Math.round(bottomUp*100),sliderLabel:'Bottom-up: raise from the sill',sliderOutput:bottomText,sliderHelp:dual?'Move either rail to leave the window open above or below the fabric. The controls stop the rails from crossing.':'Raise the shade from the bottom. Choose Top-down / bottom-up above to also lower its top edge.',alignmentVisible:false};
 }
 if(window.product==='sheer'){
  const travel=unit(window.sheerTravel,.8);
  const lowered=Math.min(travel/.8,1);
  const vaneOpen=travel>.8?(travel-.8)/.2:0;
  const sliderOutput=travel===0?'Fully raised · vanes closed':travel<.8?`${Math.round(lowered*100)}% lowered · vanes closed`:vaneOpen===0?'Fully lowered · vanes closed':vaneOpen>=.999?'Fully lowered · vanes open':`Fully lowered · vanes ${Math.round(vaneOpen*100)}% open`;
  return {openness:1-lowered,alignment,vaneOpen,sliderValue:Math.round(travel*100),sliderLabel:'Lower, then open vanes',sliderOutput,sliderHelp:'The shade lowers with its vanes closed. Keep sliding to open the vanes only after it reaches the bottom.',alignmentVisible:false};
 }
 if(window.product==='roman'){
  const openness=unit(window.openness,0);
  const sliderOutput=openness===0?'Fully lowered':openness===1?'Raised · layered stack':`${Math.round(openness*100)}% raised · gathering folds`;
  return {openness,alignment,vaneOpen:0,sliderValue:Math.round(openness*100),sliderLabel:'Raise into layered folds',sliderOutput,sliderHelp:'Roman shades gather in overlapping fabric folds. A fabric stack remains at the top, even at the highest position.',alignmentVisible:false};
 }
 const openness=unit(window.openness,0),curtains=window.product==='curtains';
 const sliderOutput=openness===0?(curtains?'Closed':'Fully lowered'):openness===1?(curtains?'Open':'Fully raised'):`${Math.round(openness*100)}% ${curtains?'open':'raised'}`;
 return {openness,alignment,vaneOpen:0,sliderValue:Math.round(openness*100),sliderLabel:curtains?'Draw curtains aside':window.product==='zebra'?'Raise zebra shade':window.product==='roller'?'Raise roller shade':'Raise treatment',sliderOutput,sliderHelp:window.product==='zebra'?'Raise the shade here. Use band alignment below to open or close the fabric and mesh layers.':'Explore the look open or closed. Operating options vary by product.',alignmentVisible:window.product==='zebra'};
}
export function zebraAlignmentLabel(value){
 const alignment=unit(value,.5),closed=1-Math.abs(alignment*2-1);
 if(closed<.001)return 'Open · fabric / mesh';
 if(closed>.999)return 'Closed · fabric / fabric';
 return `${alignment<.5?'Closing':'Opening'} · ${Math.round(closed*100)}% closed`;
}
