const $=id=>document.getElementById(id);
let selected=[],visible=[],requestId=0;
const stats=[['ppg','Points'],['rpg','Rebounds'],['apg','Assists'],['spg','Steals'],['bpg','Blocks']];
async function get(path){const r=await fetch(path);if(!r.ok)throw Error('Request failed ('+r.status+')');return r.json()}
function addOptions(id,items){for(const v of items)$(id).add(new Option(v,v))}
function setStatus(s){$('status').textContent=s}
function render(){
 const root=$('players');root.replaceChildren();
 for(const p of visible){const row=document.createElement('tr');const n=document.createElement('td');n.className='player';n.textContent=p.name;const sub=document.createElement('small');sub.textContent=p.season;n.append(sub);row.append(n);
 for(const v of [p.team,p.position,...stats.map(([k])=>Number(p[k]).toFixed(1))]){const td=document.createElement('td');td.textContent=v;row.append(td)}
 const action=document.createElement('td'),button=document.createElement('button');button.className='pick';const active=selected.some(x=>x.id===p.id);button.textContent=active?'Selected':'Compare';button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label','Compare '+p.name);button.onclick=()=>{if(active)selected=selected.filter(x=>x.id!==p.id);else if(selected.length<2)selected.push(p);else selected=[selected[1],p];render();renderCompare()};action.append(button);row.append(action);root.append(row)}
 if(!visible.length){const row=document.createElement('tr'),td=document.createElement('td');td.colSpan=9;td.textContent='No players match these filters.';row.append(td);root.append(row)}
}
function el(tag,txt,cls){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}
function renderCompare(){const root=$('compare');root.replaceChildren();if(selected.length<2){root.append(el('p',selected.length?'Selected '+selected[0].name+'. Choose one more player.':'Select two players in the explorer to compare.'));return}
 const [a,b]=selected;const labels=el('div',undefined,'matchup');for(const p of selected){const d=el('div');d.append(el('h3',p.name),el('p',p.team+' · '+p.season));labels.append(d)}root.append(labels);
 for(const [key,label] of stats){const row=el('div',undefined,'statrow'),max=Math.max(a[key],b[key],1);[a,b].forEach((p,i)=>{if(i===1)row.append(el('span',label));const side=el('div'),background=el('progress');background.max=max;background.value=p[key];background.setAttribute('aria-label',p.name+' '+label);side.append(el('div',Number(p[key]).toFixed(1),'statvalue'),background);row.append(side)});root.append(row)}
}
async function fetchPlayers(random=false){const id=++requestId;setStatus('Loading…');try{const params=new URLSearchParams();for(const key of ['q','team','position','season','sort'])if($(key).value)params.set(key,$(key).value);if(random)params.set('limit','10');else if(params.get('sort')==='name')params.set('order','asc');
 const r=await get('/api/players'+(random?'/random':'')+'?'+params);if(id!==requestId)return;visible=r.players;render();setStatus(visible.length+' players shown'+(random?' · random sample':''));}catch(e){if(id===requestId){visible=[];render();setStatus(e.message)}}}
$('filters').onsubmit=e=>{e.preventDefault();fetchPlayers()};$('random').onclick=()=>fetchPlayers(true);$('clear').onclick=()=>{selected=[];render();renderCompare()};
try{const m=await get('/api/meta');$('source').textContent=m.source+' · '+m.total+' records';addOptions('season',m.seasons);addOptions('team',m.teams);addOptions('position',m.positions);await fetchPlayers()}catch(e){$('source').textContent='Data unavailable';setStatus(e.message)}
