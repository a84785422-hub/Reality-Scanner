const input=document.querySelector('#photoInput');
const preview=document.querySelector('#preview');
const wrap=document.querySelector('#previewWrap');
const analyze=document.querySelector('#analyzeBtn');
const remove=document.querySelector('#removePhoto');
const result=document.querySelector('#result');
const resultBody=document.querySelector('#resultBody');
const historyList=document.querySelector('#historyList');
const clearHistory=document.querySelector('#clearHistory');
const networkStatus=document.querySelector('#networkStatus');
const AI_ENDPOINT='https://reality-scanner.a84785422.workers.dev';
const HISTORY_KEY='realityScanner.history.v1';
const MAX_HISTORY=12;
let selectedFile=null;
let lastImageBase64=null;
let currentAnalysis='';
let currentContext='';

function setNetworkState(){const online=navigator.onLine;networkStatus.textContent=online?'EN LIGNE':'HORS LIGNE';networkStatus.classList.toggle('offline',!online);analyze.disabled=!online||!selectedFile;}
window.addEventListener('online',setNetworkState);
window.addEventListener('offline',setNetworkState);
setNetworkState();

input.addEventListener('change',()=>{
 const file=input.files&&input.files[0];if(!file)return;
 if(!file.type.startsWith('image/')){alert('Choisis un fichier image.');input.value='';return;}
 if(file.size>20*1024*1024){alert('Image trop volumineuse (20 Mo maximum avant compression).');input.value='';return;}
 if(preview.dataset.objectUrl)URL.revokeObjectURL(preview.dataset.objectUrl);
 selectedFile=file;lastImageBase64=null;currentAnalysis='';
 const objectUrl=URL.createObjectURL(file);preview.src=objectUrl;preview.dataset.objectUrl=objectUrl;
 wrap.hidden=false;result.hidden=true;setNetworkState();
});
remove.addEventListener('click',()=>{
 selectedFile=null;lastImageBase64=null;input.value='';
 if(preview.dataset.objectUrl)URL.revokeObjectURL(preview.dataset.objectUrl);
 preview.removeAttribute('src');delete preview.dataset.objectUrl;
 wrap.hidden=true;result.hidden=true;setNetworkState();
});

analyze.addEventListener('click',()=>runAnalysis(document.querySelector('#context').value.trim(),''));
resultBody.addEventListener('click',async event=>{
 const button=event.target.closest('button[data-action]');if(!button)return;
 const action=button.dataset.action;
 if(action==='copy'){await copyText(currentAnalysis);button.textContent='Copié ✓';setTimeout(()=>button.textContent='Copier',1600);}
 if(action==='share'){
  const text='Reality Scanner — analyse\n\n'+currentAnalysis;
  if(navigator.share){try{await navigator.share({title:'Analyse Reality Scanner',text});}catch(error){if(error.name!=='AbortError')await copyText(text);}}
  else await copyText(text);
 }
 if(action==='download'){
  const blob=new Blob([currentAnalysis],{type:'text/plain;charset=utf-8'});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='reality-scanner-analyse.txt';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
 }
 if(action==='followup'&&lastImageBase64){
  const question=button.dataset.question||'Approfondis cette analyse.';
  await runAnalysis((currentContext?currentContext+'\n\n':'')+question,'Approfondissement');
 }
});

async function runAnalysis(context,mode){
 if(!selectedFile||!navigator.onLine)return;
 analyze.disabled=true;analyze.querySelector('span').textContent='Analyse en cours…';
 result.hidden=false;resultBody.innerHTML=loadingMarkup();result.scrollIntoView({behavior:'smooth',block:'start'});
 try{
  const prepared=lastImageBase64?{base64:lastImageBase64,mimeType:'image/jpeg'}:await prepareImage(selectedFile);
  lastImageBase64=prepared.base64;currentContext=context;
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),90000);
  let response;
  try{response=await fetch(AI_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mimeType:prepared.mimeType,imageBase64:prepared.base64,context}),signal:controller.signal});}
  finally{clearTimeout(timeout);}
  const data=await response.json().catch(()=>({}));
  if(!response.ok){const detail=data.providerMessage?(' ('+data.providerMessage+')'):'';throw new Error((data.error||'Le service d’analyse est indisponible.')+detail);}
  currentAnalysis=String(data.analysis||'Aucun résultat reçu.');
  showResult(currentAnalysis,mode);
  saveHistory({createdAt:Date.now(),fileName:selectedFile.name||'Photo',context,analysis:currentAnalysis,mode:mode||'Analyse'});
 }catch(error){
  const message=error.name==='AbortError'?'Le délai d’analyse a été dépassé. Réessaie avec une photo plus légère.':error.message||'Erreur réseau inconnue.';
  currentAnalysis='## Analyse impossible\n'+message+'\n\nVérifie ta connexion et réessaie.';
  showResult(currentAnalysis,'Erreur');
 }finally{
  analyze.querySelector('span').textContent='Analyser la situation';setNetworkState();
 }
}

async function prepareImage(file){
 const maxSide=1800;
 let source=null,objectUrl=null;
 try{
  if('createImageBitmap'in window){try{source=await createImageBitmap(file,{imageOrientation:'from-image'});}catch(_){source=null;}}
  if(!source){
   objectUrl=URL.createObjectURL(file);
   const img=new Image();img.decoding='async';img.src=objectUrl;
   await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Ce format photo ne peut pas être lu sur cet iPhone. Exporte la photo en JPEG puis réessaie.'));});
   source=img;
  }
  const width=source.width||source.naturalWidth,height=source.height||source.naturalHeight;
  if(!width||!height)throw new Error('Dimensions de photo invalides.');
  const scale=Math.min(1,maxSide/Math.max(width,height));
  const canvas=document.createElement('canvas');canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('Compression d’image indisponible.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0,canvas.width,canvas.height);
  let quality=.86;let blob=await canvasToBlob(canvas,quality);
  while(blob.size>3*1024*1024&&quality>.62){quality-=.08;blob=await canvasToBlob(canvas,quality);}
  if(blob.size>3*1024*1024)throw new Error('La photo reste trop volumineuse après compression. Choisis une image moins lourde.');
  return {base64:await blobToBase64(blob),mimeType:'image/jpeg'};
 }finally{
  if(source&&typeof source.close==='function')source.close();
  if(objectUrl)URL.revokeObjectURL(objectUrl);
 }
}
function canvasToBlob(canvas,quality){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Compression de la photo impossible.')),'image/jpeg',quality));}
function blobToBase64(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(new Error('Lecture de la photo impossible.'));reader.readAsDataURL(blob);});}
function loadingMarkup(){return '<div class="loading"><span></span><div><strong>Observation de la photo</strong><p>Identification, détails visibles et pistes utiles…</p></div></div>';}

function renderMarkdown(source){
 const lines=String(source).replace(/\r/g,'').split('\n');let html='',listOpen=false,ordered=false;
 const closeList=()=>{if(listOpen){html+=ordered?'</ol>':'</ul>';listOpen=false;}};
 for(const raw of lines){
  const line=raw.trim();if(!line){closeList();continue;}
  if(/^---+$/.test(line)){closeList();html+='<hr>';continue;}
  const heading=line.match(/^#{1,3}\s+(.+)/);if(heading){closeList();html+='<h3>'+inlineFormat(heading[1])+'</h3>';continue;}
  const bullet=line.match(/^[-*•]\s+(.+)/);const number=line.match(/^\d+[.)]\s+(.+)/);
  if(bullet||number){const nextOrdered=!!number;if(listOpen&&ordered!==nextOrdered)closeList();if(!listOpen){ordered=nextOrdered;html+=ordered?'<ol>':'<ul>';listOpen=true;}html+='<li>'+inlineFormat((bullet||number)[1])+'</li>';continue;}
  closeList();
  if(line.startsWith('>'))html+='<blockquote>'+inlineFormat(line.slice(1).trim())+'</blockquote>';
  else html+='<p>'+inlineFormat(line)+'</p>';
 }
 closeList();return html;
}
function inlineFormat(value){return escapeHtml(value).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>').replace(/`(.+?)`/g,'<code>$1</code>');}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
function showResult(message,mode){
 const followups=lastImageBase64?'<div class="followup-actions"><span>Approfondir</span><button type="button" data-action="followup" data-question="Identifie plus précisément la marque, le modèle et les indices qui permettent de les reconnaître.">Identifier plus précisément</button><button type="button" data-action="followup" data-question="Donne des conseils pratiques et les étapes prudentes à suivre.">Conseils pratiques</button><button type="button" data-action="followup" data-question="Estime la valeur d’occasion et le prix neuf si l’identification le permet.">Estimer le prix</button></div>':'';
 const actions='<div class="result-actions"><button type="button" data-action="copy">Copier</button><button type="button" data-action="share">Partager</button><button type="button" data-action="download">Exporter .txt</button></div>'+followups;
 resultBody.innerHTML='<div class="analysis-content">'+renderMarkdown(message)+'</div>'+actions+'<div class="result-block warning"><h3>⚠️ À garder en tête</h3><p>Cette analyse est une aide à la compréhension, pas une expertise certifiée. Vérifie les informations importantes et ne réalise aucune intervention dangereuse sur cette seule base.</p></div>';
 result.hidden=false;
}

async function copyText(text){try{await navigator.clipboard.writeText(text);}catch(_){const area=document.createElement('textarea');area.value=text;document.body.appendChild(area);area.select();document.execCommand('copy');area.remove();}}
function readHistory(){try{return JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]').slice(0,MAX_HISTORY);}catch(_){return [];}}
function saveHistory(item){const history=readHistory();history.unshift(item);try{localStorage.setItem(HISTORY_KEY,JSON.stringify(history.slice(0,MAX_HISTORY)));}catch(_){/* stockage local facultatif */}renderHistory();}
function renderHistory(){
 const history=readHistory();
 if(!history.length){historyList.innerHTML='<p class="empty-history">Tes analyses apparaîtront ici.</p>';return;}
 historyList.innerHTML=history.map((item,index)=>'<button type="button" class="history-item" data-history-index="'+index+'"><span class="history-item-main"><strong>'+escapeHtml(item.fileName||'Photo analysée')+'</strong><small>'+new Date(item.createdAt).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})+' · '+escapeHtml(item.mode||'Analyse')+'</small></span><span class="history-chevron">›</span></button>').join('');
}
historyList.addEventListener('click',event=>{const button=event.target.closest('button[data-history-index]');if(!button)return;const item=readHistory()[Number(button.dataset.historyIndex)];if(!item)return;currentAnalysis=item.analysis;currentContext=item.context||'';lastImageBase64=null;showResult(item.analysis,'Historique');result.scrollIntoView({behavior:'smooth',block:'start'});});
clearHistory.addEventListener('click',()=>{if(!readHistory().length)return;if(confirm('Effacer les analyses enregistrées sur cet iPhone ?')){localStorage.removeItem(HISTORY_KEY);renderHistory();}});
renderHistory();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
