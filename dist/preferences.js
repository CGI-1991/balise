const KEY='balise.preferences.1';
const selects=['sort','shape','continuity','network','surface','difficulty'];
const checks=['marked','longroutes','unknown-ascent'];
const ranges=['distance-lo','distance-hi','climb-lo','climb-hi'];
export function loadSettings(store,find){
  try{
    const saved=JSON.parse(store.getItem(KEY));
    if(!saved||typeof saved!=='object')return '';
    for(const id of selects)if([...find(id).options].some(o=>o.value===saved[id]))find(id).value=saved[id];
    for(const id of checks)if(typeof saved[id]==='boolean')find(id).checked=saved[id];
    for(const id of ranges)if(Number.isFinite(saved[id]))find(id).value=saved[id];
    return typeof saved.zone==='string'?saved.zone:'';
  }catch{return '';}
}
export function saveSettings(store,find,zone){
  try{
    const data={zone};
    for(const id of selects)data[id]=find(id).value;
    for(const id of checks)data[id]=find(id).checked;
    for(const id of ranges)data[id]=Number(find(id).value);
    const value=JSON.stringify(data);
    if(store.getItem(KEY)!==value)store.setItem(KEY,value);
  }catch{} // Browsing, filtering and GPX export also work without storage.
}
