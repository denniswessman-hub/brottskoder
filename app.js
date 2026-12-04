import {prepare, search} from './search.js';

const $ = id => document.getElementById(id);
const esc = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const STORAGE = 'brottskoder-favorites-v1';
let records=[], meta={}, favorites=new Set(), view='search', limit=36, selectedCode=null;
let loaded=false, toastTimer, registration=null, offlineReady=false, installPrompt=null;
try {
  const saved=JSON.parse(localStorage.getItem(STORAGE)||'[]');
  if(Array.isArray(saved)) favorites=new Set(saved.filter(code=>/^\d{4}$/.test(code)));
} catch { /* Storage can be unavailable in private browsing. Search still works. */ }

function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3000);}
function updateCounts(){ $('saved-count').textContent=favorites.size; $('nav-count').textContent=favorites.size?`(${favorites.size})`:''; }
function toggleFavorite(code){
  const active = document.activeElement;
  favorites.has(code)?favorites.delete(code):favorites.add(code);
  let persisted=true;
  try{localStorage.setItem(STORAGE,JSON.stringify([...favorites]));}catch{persisted=false;}
  updateCounts();render();
  if($('detail').open && selectedCode===code){
    renderDetail(code);
    if(active?.id==='save-detail') $('save-detail').focus();
  }else if(active?.dataset.save===code){
    const replacement = [...document.querySelectorAll('[data-save]')].find(button=>button.dataset.save===code);
    (replacement ?? $('results').querySelector('[data-save], #reset-results'))?.focus();
  }
  toast(persisted?(favorites.has(code)?'Koden har sparats':'Koden har tagits bort från sparade'):'Sparat för den här sessionen. Webbläsaren tillåter inte lagring.');
}
function render(){
  if(!loaded)return;
  const query=$('search').value.trim();
  const matches=search(records,query,{category:$('category').value,favorites:view==='saved'?favorites:null});
  $('clear').hidden=!query;
  const countLabel=query?(matches.length===1?'träff':'träffar'):view==='saved'?(matches.length===1?'sparad kod':'sparade koder'):(matches.length===1?'post':'poster');
  $('results-title').textContent=`${matches.length.toLocaleString('sv-SE')} ${countLabel}${$('category').value?' · '+$('category').value:''}`;
  $('sort-label').textContent=query?'BÄSTA TRÄFF FÖRST':'KODORDNING';
  $('results').innerHTML=matches.slice(0,limit).map(record=>`<article class="result-card">
    <button class="result-main" data-detail="${record.code}">
      <span class="code-tag">${record.code}</span><span class="result-copy"><span class="result-title">${esc(record.description)}</span>
      <span class="result-meta"><span>${esc(record.category)}</span>${record.sourceNote?'<span class="warning">· Källanmärkning</span>':''}</span></span>
    </button><button class="result-save" data-save="${record.code}" aria-pressed="${favorites.has(record.code)}" aria-label="${favorites.has(record.code)?'Ta bort sparad kod':'Spara kod'} ${record.code}">${icon('bookmark')}</button>
  </article>`).join('');
  if(!matches.length){
    $('results').innerHTML=`<div class="empty"><h3>${view==='saved'&&!favorites.size?'Dina koder, nära till hands':'Inga träffar'}</h3><p>${view==='saved'&&!favorites.size?'Tryck på bokmärket vid en kod för att spara den här.':query?`Ingen post matchar ”${esc(query)}”. Prova ett kortare brottsnamn eller bara koden.`:'Ingen post matchar det valda filtret.'}</p><button class="secondary-button" id="reset-results">${view==='saved'&&!favorites.size?'Sök bland alla koder':'Rensa sökning och filter'}</button></div>`;
  }
  $('more').hidden=matches.length<=limit;
  $('more').textContent=`Visa fler (${matches.length-Math.min(limit,matches.length)} kvar)`;
}
function setView(next){
  view=next; $('about-view').hidden=view!=='about';$('search-view').hidden=view==='about';
  for(const button of document.querySelectorAll('[data-view]')){
    if(button.dataset.view===view) button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  }
  if(view!=='about'){
    $('view-label').textContent=view==='saved'?'NÄRA TILL HANDS':'FRÅN BROTTSNAMN TILL BROTTSKOD';
    $('main-title').innerHTML=view==='saved'?'Dina <span>sparade koder.</span>':'Rätt kod. <span>Direkt.</span>';
    $('intro-text').textContent=view==='saved'?'Dina bokmärken, sparade på den här enheten.':'Sök på ett brott eller en kod. Hitta hela beskrivningen.';
    limit=36;render();
  }
  window.scrollTo({top:0});
}
function renderDetail(code){
  const record=records.find(row=>row.code===code); if(!record)return;
  selectedCode=code;
  $('detail-content').innerHTML=`<div class="detail-code">${record.code}</div><h2 id="detail-title" class="detail-title">${esc(record.description)}</h2>
    <span class="detail-category">${esc(record.category)}</span>
    ${record.kind==='event'?'<p class="source-warning">Denna post hör till rapportens händelser som inte är brott.</p>':''}
    <div class="detail-actions"><button class="primary-button" id="copy-code">${icon('copy')}Kopiera kod</button><button class="secondary-button" id="save-detail" aria-pressed="${favorites.has(code)}">${icon('bookmark')}${favorites.has(code)?'Sparad':'Spara kod'}</button></div>
    <div class="detail-source"><strong>Källa: Brå · Klassificering av brott v14.1</strong><p>Läs tabellen för villkor och närliggande koder. Sidnumren nedan är rapportens tryckta sidnummer.</p>
      <a href="${esc(meta.sourceFile)}#page=${record.tablePdfPage}" target="_blank" rel="noopener">Brottstabell · sida ${record.tablePage} ↗</a>
      <a href="${esc(meta.sourceFile)}#page=${record.indexPdfPage}" target="_blank" rel="noopener">Nummerregister · sida ${record.indexPage} ↗</a>
      <p class="muted">Om PDF-läsaren öppnar första sidan: gå till PDF-sida ${record.tablePdfPage} för tabellen.</p>
    </div>${record.sourceNote?`<p class="source-warning"><strong>Avvikelse i rapporten</strong><br>${esc(record.sourceNote)}</p>`:''}`;
}
function openDetail(code){renderDetail(code);$('detail').showModal();}
async function loadData(){
  try{
    const response=await fetch('./codes.json');if(!response.ok)throw new Error('Data unavailable');
    const data=await response.json();meta=data.meta;records=prepare(data.records.filter(record=>typeof record.code==='string' && /^\d{4}$/.test(record.code)));loaded=true;
    $('total').textContent=records.length.toLocaleString('sv-SE');
    const categories=[...new Set(records.map(record=>record.category))].sort((a,b)=>a.localeCompare(b,'sv'));
    $('category').innerHTML='<option value="">Alla kategorier</option>'+categories.map(category=>`<option>${esc(category)}</option>`).join('');
    updateCounts();render();
  }catch{
    $('results-title').textContent='Registret kunde inte läsas in';
    $('results').innerHTML='<div class="empty"><h3>Det gick inte att hämta brottskoderna</h3><p>Anslut till internet och försök igen. Appen måste öppnas online en gång innan den kan användas offline.</p><button class="primary-button" id="retry">Försök igen</button></div>';
  }
}
$('search').addEventListener('input',()=>{limit=36;render();});
$('search').addEventListener('keydown',event=>{if(event.key==='Enter')$('search').blur();});
$('category').addEventListener('change',()=>{limit=36;render();});
$('clear').addEventListener('click',()=>{$('search').value='';limit=36;render();$('search').focus();});
$('more').addEventListener('click',()=>{const firstNew=limit;limit+=36;render();$('results').querySelectorAll('.result-main')[firstNew]?.focus({preventScroll:true});});
$('side-saved').addEventListener('click',()=>{$('search').value='';$('category').value='';setView('saved');});
document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>{$('search').value='';$('category').value='';setView(button.dataset.view);}));
document.querySelectorAll('[data-query]').forEach(button=>button.addEventListener('click',()=>{
  $('search').value=button.dataset.query;$('category').value='';setView('search');render();
}));
$('results').addEventListener('click',event=>{
  const detail=event.target.closest('[data-detail]');if(detail)openDetail(detail.dataset.detail);
  const saved=event.target.closest('[data-save]');if(saved)toggleFavorite(saved.dataset.save);
  if(event.target.closest('#retry'))loadData();
  if(event.target.closest('#reset-results')){$('search').value='';$('category').value='';setView(view==='saved'&&!favorites.size?'search':view);}
});
$('close-detail').addEventListener('click',()=>$('detail').close());
$('detail').addEventListener('click',event=>{if(event.target===$('detail')){const r=$('detail').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)$('detail').close();}});
$('detail-content').addEventListener('click',async event=>{
  if(event.target.closest('#save-detail'))toggleFavorite(selectedCode);
  if(event.target.closest('#copy-code')){
    const button=$('copy-code');
    try{await navigator.clipboard.writeText(selectedCode);button.textContent='Kopierad ✓';toast(`Kod ${selectedCode} kopierad`);}
    catch{button.textContent=`Markera koden ${selectedCode} och kopiera`;const range=document.createRange();range.selectNodeContents(document.querySelector('.detail-code'));const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);}
  }
});
window.addEventListener('storage',event=>{
  if(event.key!==STORAGE)return;
  try{const values=JSON.parse(event.newValue||'[]');if(Array.isArray(values))favorites=new Set(values.filter(code=>/^\d{4}$/.test(code)));updateCounts();render();if($('detail').open)renderDetail(selectedCode);}catch{}
});

function connectionStatus(){
  const text=offlineReady?(navigator.onLine?'Redo offline':'Offline · registret tillgängligt'):(navigator.onLine?'Förbereder offline':'Offline · ej färdiglagrat');
  $('connection').innerHTML='<span class="status-dot"></span>'+text;
  if(offlineReady)$('offline-detail').textContent='Redo offline: app, brottskoder och källrapport är sparade.';
}
window.addEventListener('online',connectionStatus);window.addEventListener('offline',connectionStatus);
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;$('install').hidden=false;});
$('install').addEventListener('click',async()=>{if(installPrompt){await installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('install').hidden=true;}});
window.addEventListener('appinstalled',()=>{$('install').hidden=true;toast('Appen har installerats');});
let hasController=Boolean(navigator.serviceWorker?.controller);
if('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hasController)location.reload();hasController=true;});
  navigator.serviceWorker.register('./sw.js').then(reg=>{
    registration=reg;
    function watch(worker){if(!worker)return;worker.addEventListener('statechange',()=>{
      if(worker.state==='installed'&&navigator.serviceWorker.controller)$('update-status').textContent='En ny appversion finns. Tryck på Sök appuppdateringar för att använda den.';
      if(worker.state==='redundant'&&!offlineReady){$('offline-detail').textContent='Offlinelagringen misslyckades. Öppna appen online och försök igen.';$('connection').textContent='Offline ej klart';}
    });}
    watch(reg.installing);reg.addEventListener('updatefound',()=>watch(reg.installing));
    navigator.serviceWorker.ready.then(()=>{offlineReady=true;connectionStatus();});
  }).catch(()=>{$('offline-detail').textContent='Offlinestöd kunde inte aktiveras i webbläsaren.';$('connection').textContent='Endast online';});
}else{$('offline-detail').textContent='Webbläsaren saknar offlinestöd. Sökning fungerar online.';$('connection').textContent='Endast online';}
$('update').addEventListener('click',async()=>{
  if(!navigator.onLine){$('update-status').textContent='Anslut till internet för att söka efter uppdateringar.';return;}
  if(!registration){$('update-status').textContent='Offlinestödet är inte klart. Ladda om appen och försök igen.';return;}
  $('update').disabled=true;$('update-status').textContent='Söker efter en ny publicerad appversion…';
  try{
    await registration.update();
    if(registration.waiting){$('update-status').textContent='Uppdaterar appen…';registration.waiting.postMessage({type:'SKIP_WAITING'});}
    else if(registration.installing){$('update-status').textContent='Laddar ner uppdateringen. Tryck igen när den är klar.';}
    else $('update-status').textContent='Du har den senast publicerade appversionen. Datakälla: Brå v14.1.';
  }catch{$('update-status').textContent='Kunde inte kontrollera uppdateringar. Försök igen senare.';}
  finally{$('update').disabled=false;}
});
updateCounts();loadData();
