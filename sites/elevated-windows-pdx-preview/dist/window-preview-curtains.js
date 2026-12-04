// Catalog examples, with finish names describing the pictured appearance.
// These are illustrative options, not a stock or compatibility guarantee.
const catalogRoot='https://elevated-windows-catalogs.qua-van-nguyen.workers.dev/catalogs/';
const finishes={white:{id:'white',label:'White',hex:'#ecebe5'},black:{id:'black',label:'Black',hex:'#30312d'},gold:{id:'gold',label:'Gold tone',hex:'#b29353'},silver:{id:'silver',label:'Silver / gray',hex:'#a8aba9'}};
export const CURTAIN_HARDWARE=Object.freeze({
 rod:{id:'rod',label:'Ball-finial rod · 71066',shortLabel:'Wall-mounted rod',model:'71066',catalogURL:catalogRoot+'curtain-rod-options.pdf#page=56',finishes:['white','black','gold']},
 track:{id:'track',label:'Rectangular track · 22069/22068',shortLabel:'Wall-mounted track',model:'22069/22068',catalogURL:catalogRoot+'curtain-rail-options.pdf#page=39',finishes:['white','silver','black','gold']}
});
export function curtainHardwareFor(type='rod',finish='black'){
 const hardware=CURTAIN_HARDWARE[type]||CURTAIN_HARDWARE.rod;
 const selected=finishes[hardware.finishes.includes(finish)?finish:'black'];
 return {...hardware,finish:selected,finishOptions:hardware.finishes.map(id=>finishes[id])};
}
export function curtainHardwareSummary(window={}){
 const hardware=curtainHardwareFor(window.curtainHardware,window.hardwareFinish);
 return `${hardware.shortLabel} ${hardware.model} · ${hardware.finish.label}`;
}
