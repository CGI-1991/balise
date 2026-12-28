const palette={white:'#fff',red:'#d82c32',blue:'#1766ba',green:'#218146',yellow:'#ffd62a',orange:'#f37922',brown:'#875432',black:'#151b1a',purple:'#8e3caf',gray:'#757575',grey:'#757575'};
const colours={white:'blanc',red:'rouge',blue:'bleu',green:'vert',yellow:'jaune',orange:'orange',brown:'brun',black:'noir',purple:'violet',gray:'gris',grey:'gris'};
export const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function shape(token){const [color,...rest]=String(token).split('_');return {color,form:rest.join('_')||'plain'};}
const known=new Set(['bar','stripe','cross','x','diamond','diamond_line','triangle','triangle_line','triangle_turned','circle','round','dot','rectangle','rectangle_line','arrow','lower','upper','slash','backslash','fork','turned_T']);
export function parseSymbol(value){
  if(!value||value==='none')return null;const p=String(value).split(':'),front=[];let text='',textcolor='black',unsupported=false;
  for(let i=2;i<p.length;i++){if(known.has(shape(p[i]).form))front.push(shape(p[i]));else {unsupported=!!(p[i]?.includes('_')&&palette[shape(p[i]).color]);text=p[i]||'';textcolor=p[i+1]||'black';break;}}
  return {line:p[0],background:shape(p[1]||'white'),front,text,textcolor,unsupported};
}
export function symbolDescription(tags={}){
  if(tags['symbol:fr']||tags.symbol)return tags['symbol:fr']||tags.symbol;
  const p=parseSymbol(tags['osmc:symbol']);if(!p)return tags['network:type']==='node_network'?`Points-nœuds ${tags.ref||''}`:'Balisage non décrit';
  if(p.unsupported)return 'Symbole décrit dans OSM, forme non reproduite';
  const labels={bar:'Rectangle',stripe:'Bande',cross:'Croix',x:'Croix de Saint-André',diamond:'Losange',diamond_line:'Losange évidé',triangle:'Triangle',triangle_line:'Triangle évidé',triangle_turned:'Triangle inversé',circle:'Anneau',round:'Disque',dot:'Point',rectangle:'Rectangle',rectangle_line:'Rectangle évidé',arrow:'Flèche',lower:'Bande basse',upper:'Bande haute',slash:'Bande oblique',backslash:'Bande oblique',fork:'Fourche',turned_T:'T inversé'};
  const parts=p.front.map(s=>{let c=colours[s.color]||s.color;if(['cross','stripe','arrow','lower','upper','slash','backslash','fork','x'].includes(s.form))c=({blanc:'blanche',vert:'verte',bleu:'bleue',brun:'brune',noir:'noire',violet:'violette'})[c]||c;return `${labels[s.form]||'Symbole'} ${c}`;});
  const bg=colours[p.background.color]||p.background.color;
  return [parts.join(' + ')||'Marque',p.text?`« ${p.text} »`:'',`sur fond ${bg}${p.background.form==='round'?' rond':''}`].filter(Boolean).join(' ');
}
export function symbolSVG(tags={}){
  const p=parseSymbol(tags['osmc:symbol']);if(!p||p.unsupported||p.front.some(x=>!palette[x.color])||!palette[p.background.color]||!['plain','round','circle','frame'].includes(p.background.form))return '';
  let out=p.background.form==='round'?`<circle cx="30" cy="30" r="28" fill="${palette[p.background.color]}"/>`:p.background.form==='circle'?`<circle cx="30" cy="30" r="26" fill="white" stroke="${palette[p.background.color]}" stroke-width="5"/>`:`<rect x="2" y="2" width="56" height="56" rx="3" fill="${palette[p.background.color]}"/>`;
  for(const s of p.front){const c=palette[s.color],line=`fill="none" stroke="${c}" stroke-width="6"`,solid=`fill="${c}"`;
    const forms={bar:`<path d="M9 24h42v12H9z" ${solid}/>`,stripe:`<path d="M24 7h12v46H24z" ${solid}/>`,lower:`<path d="M3 32h54v25H3z" ${solid}/>`,upper:`<path d="M3 3h54v25H3z" ${solid}/>`,cross:`<path d="M24 9h12v15h15v12H36v15H24V36H9V24h15z" ${solid}/>`,x:`<path d="m12 12 36 36m0-36L12 48" ${line}/>`,diamond:`<path d="m30 7 23 23-23 23L7 30z" ${solid}/>`,diamond_line:`<path d="m30 8 22 22-22 22L8 30z" ${line}/>`,triangle:`<path d="m30 8 24 42H6z" ${solid}/>`,triangle_line:`<path d="m30 10 21 38H9z" ${line}/>`,triangle_turned:`<path d="m30 52 24-42H6z" ${solid}/>`,circle:`<circle cx="30" cy="30" r="18" ${line}/>`,round:`<circle cx="30" cy="30" r="21" ${solid}/>`,dot:`<circle cx="30" cy="30" r="12" ${solid}/>`,rectangle:`<rect x="12" y="18" width="36" height="24" ${solid}/>`,rectangle_line:`<rect x="12" y="18" width="36" height="24" ${line}/>`,arrow:`<path d="M8 24h26V13l19 17-19 17V36H8z" ${solid}/>`,slash:`<path d="m13 49 34-38" ${line}/>`,backslash:`<path d="m13 11 34 38" ${line}/>`,fork:`<path d="M30 52V30L10 10m20 20 20-20" ${line}/>`,turned_T:`<path d="M30 8v40M9 48h42" ${line}/>`};out+=forms[s.form]||'';
  }
  if(p.text)out+=`<text x="30" y="36" text-anchor="middle" font-family="Arial,sans-serif" font-size="${p.text.length>3?13:19}" font-weight="bold" fill="${palette[p.textcolor]||'#151b1a'}" stroke="${p.textcolor==='white'?'#222':'#fff'}" stroke-width=".35">${escape(p.text.slice(0,12))}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" role="img" aria-label="${escape(symbolDescription(tags))}">${out}</svg>`;
}
