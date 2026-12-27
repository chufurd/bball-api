const $ = id => document.getElementById(id);
const stats = [['ppg','Points'],['rpg','Rebounds'],['apg','Assists'],['spg','Steals'],['bpg','Blocks']];
const keys = ['q','team','position','season','sort','order'];
const pageSize=6;
let selected=[],visible=[],requestId=0,offset=0,total=0,isRandom=false,applied=new URLSearchParams();
function element(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node}
async function get(path){const r=await fetch(path);if(!r.ok)throw new Error('Request failed ('+r.status+')');return r.json()}
const format=value=>Number(value).toFixed(1);
function readFilters(){const params=new URLSearchParams();for(const key of keys)if($(key).value)params.set(key,$(key).value);return params}
function setStatus(message){$('status').textContent=message}
function renderTable(){
 const root=$('players');root.replaceChildren();
 for(const p of visible){
  const row=element('tr'),name=element('td',p.name,'player');
  name.append(element('small',p.season));row.append(name,element('td',p.team),element('td',p.position));
  for(const [key] of stats)row.append(element('td',format(p[key]),applied.get('sort')===key?'rank-stat':undefined));
  const action=element('td'),button=element('button',undefined,'pick');
  const active=selected.some(x=>x.id===p.id);
  button.textContent=active?'Selected':'Compare';button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label','Compare '+p.name);
  button.onclick=()=>{if(active)selected=selected.filter(x=>x.id!==p.id);else if(selected.length<2)selected.push(p);else selected=[selected[1],p];renderTable();renderCompare();[...$('players').querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Compare '+p.name)?.focus()};
  action.append(button);row.append(action);root.append(row);
 }
 if(!visible.length){const row=element('tr'),cell=element('td','No players to display.');cell.colSpan=9;row.append(cell);root.append(row)}
 $('csv').disabled=!visible.length;
}
function renderCompare(){
 const root=$('compare');root.replaceChildren();
 const cards=element('div',undefined,'matchup');
 for(let i=0;i<2;i++){
  const p=selected[i];if(!p){cards.append(element('div','Select a player','empty-card'));continue}
  const card=element('div',undefined,'player-card');
  card.append(element('span',p.name.split(/\s+/).slice(0,2).map(n=>n[0]).join(''),'initial'),element('h3',p.name),element('p',p.team+' · '+p.position+' · '+p.season));cards.append(card);
 }
 root.append(cards);
 if(selected.length<2){root.append(element('p',selected.length?'Choose one more player to compare season averages.':'Choose players from the table.'));return}
 const [a,b]=selected;
 for(const [key,label] of stats){
  const row=element('div',undefined,'statrow'),max=Math.max(a[key],b[key],1);
  for(const [i,p] of selected.entries()){
   if(i===1)row.append(element('span',label));
   const side=element('div'),bar=element('progress');bar.max=max;bar.value=p[key];bar.setAttribute('aria-label',p.name+' '+label);
   side.append(element('div',format(p[key]),'statvalue'),bar);row.append(side);
  }
  root.append(row);
 }
 root.append(element('p','Bars are scaled within each statistic. Values are per-game averages.'));
}
function setPagination(){
 $('prev').disabled=isRandom||offset===0;$('next').disabled=isRandom||offset+pageSize>=total;
 $('page-info').textContent=isRandom?'Random sample':total?'Page '+(Math.floor(offset/pageSize)+1)+' of '+Math.ceil(total/pageSize):'No results';
}
async function fetchPlayers({random=false,refresh=false}={}){
 if(refresh){applied=readFilters();offset=0}
 isRandom=random;const id=++requestId;setStatus('Loading…');$('prev').disabled=$('next').disabled=true;$('csv').disabled=true;
 try{
  const params=new URLSearchParams(applied);params.set('limit',String(random?5:pageSize));if(!random)params.set('offset',String(offset));
  const result=await get('/api/players'+(random?'/random':'')+'?'+params);
  if(id!==requestId)return;visible=result.players;total=result.total;
  renderTable();setPagination();
  setStatus(random?visible.length+' randomly selected of '+total+' matching records':total?('Showing '+(offset+1)+'–'+(offset+visible.length)+' of '+total+' records'):'No matching records');
  updateRequest();
 }catch(e){if(id===requestId){visible=[];total=0;offset=0;renderTable();setPagination();setStatus(e.message)}}
}
function csvCell(value){let text=String(value);if(/^[=+\-@\t\r]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"'}
function exportCsv(){
 if(!visible.length)return;
 const columns=['name','team','position','season',...stats.map(([key])=>key)];
 const csv=[columns.join(','),...visible.map(p=>columns.map(k=>csvCell(p[k])).join(','))].join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const link=element('a');link.href=url;link.download='fullcourt-player-records.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function updateRequest(){
 const endpoint=$('endpoint').value;let path;
 $('id-label').hidden=endpoint!=='single';
 $('api-hint').textContent=['players','random'].includes(endpoint)?'Uses the current filter selections; returns up to 5 records.':endpoint==='single'?'Enter a player-season ID.':'No parameters required.';
 if(endpoint==='single')path='/api/players/'+encodeURIComponent($('player-id').value.trim());
 else if(endpoint==='meta'||endpoint==='health')path='/api/'+endpoint;
 else {const q=readFilters();q.set('limit','5');path='/api/players'+(endpoint==='random'?'/random':'')+'?'+q}
 $('request-url').value=path;return path;
}
async function sendRequest(){
 const path=updateRequest(),started=performance.now();$('send').disabled=true;$('api-status').textContent='Sending…';
 try{const r=await fetch(path);const body=await r.json();$('response').textContent=JSON.stringify(body,null,2);$('api-status').textContent=r.status+' · '+Math.round(performance.now()-started)+' ms'}
 catch(e){$('response').textContent=e.message;$('api-status').textContent='Request failed'}finally{$('send').disabled=false}
}
$('filters').onsubmit=e=>{e.preventDefault();fetchPlayers({refresh:true})};
$('filters').addEventListener('input',updateRequest);
$('sort').onchange=()=>{if($('sort').value==='name')$('order').value='asc';else $('order').value='desc';updateRequest()};
$('random').onclick=()=>fetchPlayers({random:true,refresh:true});
$('reset-filters').onclick=()=>{$('filters').reset();fetchPlayers({refresh:true})};
$('next').onclick=()=>{offset+=pageSize;fetchPlayers()};
$('prev').onclick=()=>{offset=Math.max(0,offset-pageSize);fetchPlayers()};
$('clear').onclick=()=>{selected=[];renderTable();renderCompare()};
$('csv').onclick=exportCsv;$('endpoint').onchange=updateRequest;$('player-id').oninput=updateRequest;
$('send').onclick=sendRequest;$('copy-url').onclick=async()=>{try{await navigator.clipboard.writeText(new URL(updateRequest(),location.origin).href);$('copy-url').textContent='Copied'}catch{$('request-url').select();$('copy-url').textContent='Select and copy'}setTimeout(()=>$('copy-url').textContent='Copy URL',1800)};
renderCompare();updateRequest();
try{
 const m=await get('/api/meta');$('source').textContent=m.source;$('total').textContent=m.total;$('coverage').textContent=m.teams.filter(t=>!/^\d+TM$|^TOT$/.test(t)).length+' teams · '+m.seasons.length+' season'+(m.seasons.length===1?'':'s');
 for(const [id,list] of [['team',m.teams],['position',m.positions],['season',m.seasons]])for(const v of list)$(id).add(new Option(v,v));
 await Promise.all([fetchPlayers({refresh:true}),...([['ppg','score'],['rpg','rebound'],['apg','assist']].map(async([stat,id])=>{const r=await get('/api/players?sort='+stat+'&limit=1');if(r.players[0]){$(id+'-lead').textContent=format(r.players[0][stat]);$(id+'-name').textContent=r.players[0].name+' · '+r.players[0].team}}))]);
}catch(e){$('source').textContent='Data unavailable';setStatus(e.message)}
