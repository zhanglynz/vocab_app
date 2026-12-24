'use strict';
const DB_NAME='vocabulary-garden',STORE='words';let db,editing=null;
const $=id=>document.getElementById(id);
const today=()=>new Date().toISOString().slice(0,10);
function daysFromNow(n){let d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)}
function openDB(){return new Promise((resolve,reject)=>{let req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{req.result.createObjectStore(STORE,{keyPath:'key'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function transaction(mode,fn){return new Promise((resolve,reject)=>{let tx=db.transaction(STORE,mode),store=tx.objectStore(STORE),req=fn(store);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
const all=()=>transaction('readonly',s=>s.getAll());const get=key=>transaction('readonly',s=>s.get(key));const put=item=>transaction('readwrite',s=>s.put(item));const remove=key=>transaction('readwrite',s=>s.delete(key));
function keyOf(s){return s.trim().toLocaleLowerCase('en')}
function makeEntry(word){return {key:keyOf(word),word:word.trim(),ipa:'',meaning:'',examples:[],audio:'',level:0,due:today(),added:today()}}
async function lookup(item){try{const response=await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(item.word));if(!response.ok)throw Error('No entry');let data=await response.json();let entry=data[0];item.ipa=entry.phonetic||entry.phonetics?.find(x=>x.text)?.text||'';item.audio=entry.phonetics?.find(x=>x.audio)?.audio||'';if(item.audio.startsWith('//'))item.audio='https:'+item.audio;let defs=(entry.meanings||[]).flatMap(m=>m.definitions||[]);item.meaning=defs[0]?.definition||'';item.examples=[...new Set(defs.map(d=>d.example).filter(Boolean))].slice(0,3);return true}catch(e){return false}}
function el(tag,text,cls){let n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function button(text,fn,cls){let b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b}
function speak(item){if(item.audio){let a=new Audio(item.audio);a.play().catch(()=>tts(item.word))}else tts(item.word)}
function tts(word){if(!('speechSynthesis' in window))return alert('Speech is not available in this browser');speechSynthesis.cancel();let u=new SpeechSynthesisUtterance(word);u.lang='en-GB';speechSynthesis.speak(u)}
function entryCard(item){let c=el('article',undefined,'card');c.append(el('h3',item.word),el('p',item.ipa||'Pronunciation not available','ipa'),el('p',item.meaning||'Meaning not found. You can edit this entry.'));let list=el('ol',undefined,'examples');item.examples.slice(0,3).forEach(x=>list.append(el('li',x)));c.append(list,el('span',item.level>=5?'Mastered':item.level?'Learning':'New','tag'));let a=el('div',undefined,'actions');a.append(button('Listen',()=>speak(item)),button('Edit',()=>edit(item)),button('Delete',async()=>{if(confirm('Delete '+item.word+'?')){await remove(item.key);refresh() }},'danger'));c.append(a);return c}
async function renderDictionary(){let items=(await all()).sort((a,b)=>a.word.localeCompare(b.word)),query=keyOf($('search').value);$('count').textContent=`${items.length} saved words`;let root=$('entries');root.replaceChildren();let filtered=items.filter(x=>keyOf(x.word).includes(query));if(!filtered.length)root.append(el('p','No matching words. Import a list or add a word.','muted'));filtered.forEach(x=>root.append(entryCard(x)))}
function edit(item){editing=item.key;$('editWord').value=item.word;$('editIPA').value=item.ipa;$('editMeaning').value=item.meaning;$('editExamples').value=item.examples.join('\n');$('editor').showModal()}
$('editForm').addEventListener('submit',async e=>{e.preventDefault();let word=$('editWord').value.trim(),key=keyOf(word);if(!word)return;let old=editing?await get(editing):makeEntry(word);if(key!==editing&&await get(key))return alert('That word already exists');let item={...old,key,word,ipa:$('editIPA').value.trim(),meaning:$('editMeaning').value.trim(),examples:$('editExamples').value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,3)};await put(item);if(editing&&editing!==key)await remove(editing);$('editor').close();refresh()});$('cancelEdit').onclick=()=>$('editor').close();$('addManual').onclick=()=>edit(makeEntry(''));
$('importBtn').addEventListener('click',async()=>{let f=$('wordFile').files[0];if(!f)return alert('Choose a .txt file first');let words=[...new Set((await f.text()).split(/\r?\n/).map(s=>s.trim()).filter(Boolean).map(keyOf))];if(words.length>1000)return alert('Please import at most 1000 words at a time');let added=0,found=0,skipped=0;let btn=$('importBtn');btn.disabled=true;try{for(let i=0;i<words.length;i++){let w=words[i];$('importStatus').textContent=`Processing ${i+1}/${words.length}: ${w}`;if(await get(w)){skipped++;continue}let item=makeEntry(w);if(await lookup(item))found++;await put(item);added++} $('importStatus').textContent=`Added ${added} words (${found} dictionary matches); skipped ${skipped} duplicates. Missing information can be edited manually.`;refresh()}finally{btn.disabled=false}});
let reviewedThisSession=0,reviewSessionTotal=null,reviewRevealed=false,reviewBusy=false;
async function renderReview(){
 const due=(await all()).filter(x=>!x.due||x.due<=today()).sort((a,b)=>(a.due||'').localeCompare(b.due||''));
 if(reviewSessionTotal===null||(reviewSessionTotal===0&&reviewedThisSession===0&&due.length))reviewSessionTotal=due.length;
 $('dueCount').textContent=`${due.length} ${due.length===1?'word':'words'} due`;
 $('sessionCount').textContent=`${reviewedThisSession} reviewed this session`;
 const percent=reviewSessionTotal?Math.min(100,Math.round(100*reviewedThisSession/reviewSessionTotal)):100;
 $('reviewProgressFill').style.width=percent+'%';$('reviewProgress').setAttribute('aria-valuenow',String(percent));
 let root=$('reviewCard');root.replaceChildren();reviewRevealed=false;reviewBusy=false;
 if(!due.length){root.classList.add('complete');root.append(el('div','✓','complete-icon'),el('h3','You’re all caught up!'),el('p','Great work. Your next cards will appear when they are due.','muted'));return}
 root.classList.remove('complete');let item=due[0];
 let top=el('div',undefined,'flash-top');top.append(el('span','VOCABULARY CARD','eyebrow'),el('span',`Card ${reviewedThisSession+1}`,'flash-number'));root.append(top);
 let face=el('div',undefined,'flash-face');face.append(el('p','Recall the meaning of','flash-prompt'),el('h3',item.word,'flash-word'));
 face.append(button('♫  Listen to pronunciation',()=>speak(item),'listen-btn'));root.append(face);
 let answer=el('div',undefined,'flash-answer');answer.hidden=true;
 answer.append(el('div','ANSWER','eyebrow'),el('p',item.ipa||'Pronunciation not available','ipa'),el('p',item.meaning||'No meaning saved yet. Edit this word in Dictionary.','flash-meaning'));
 if(item.examples.length){answer.append(el('p','IN CONTEXT','eyebrow'));let list=el('ol',undefined,'flash-examples');item.examples.slice(0,3).forEach(x=>list.append(el('li',x)));answer.append(list)}
 let controls=el('div',undefined,'rating-buttons');
 for(let [label,delta,description,cls] of [['Again',1,'Review tomorrow','again'],['Good',3,'Remembered','good'],['Easy',7,'Know it well','easy']]){
  let b=button(label,async()=>{if(reviewBusy)return;reviewBusy=true;b.disabled=true;item.level=delta===1?0:item.level+1;let interval=delta===1?1:Math.min(365,delta*Math.pow(2,Math.max(0,item.level-1)));item.due=daysFromNow(interval);try{await put(item);reviewedThisSession++;await renderReview();await renderStats()}catch(e){reviewBusy=false;alert('Could not save review: '+e.message)}},'rating '+cls);
  b.append(el('small',description));controls.append(b)
 }
 answer.append(el('p','How well did you remember?','rating-title'),controls);
 const reveal=button('Reveal answer  ↵',()=>{reviewRevealed=true;answer.hidden=false;reveal.hidden=true;root.classList.add('is-revealed')},'reveal-btn primary');
 root.classList.remove('is-revealed');root.append(reveal,answer);
}
document.addEventListener('keydown',e=>{
 if($('review').classList.contains('hidden')||$('editor').open||e.altKey||e.ctrlKey||e.metaKey||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))return;
 if((e.code==='Space'||e.code==='Enter')&&!reviewRevealed){let b=$('reviewCard').querySelector('.reveal-btn');if(b){e.preventDefault();b.click()}}
 if(reviewRevealed&&['Digit1','Digit2','Digit3'].includes(e.code)){e.preventDefault();let b=$('reviewCard').querySelectorAll('.rating')[Number(e.code.slice(-1))-1];b?.click()}
});
async function renderStats(){let items=await all(),due=items.filter(x=>!x.due||x.due<=today()).length,mastered=items.filter(x=>x.level>=5).length;$('statsContent').replaceChildren(el('p',`Total words: ${items.length}`),el('p',`Due for review: ${due}`),el('p',`Mastered: ${mastered}`))}
async function refresh(){await renderDictionary();await renderReview();await renderStats()}
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('hidden',x.id!==b.dataset.tab));refresh()}));$('search').addEventListener('input',renderDictionary);
let backupBusy=false;
$('exportBtn').addEventListener('click',async()=>{
 if(backupBusy)return;backupBusy=true;const btn=$('exportBtn');btn.disabled=true;
 try{
  const words=await all();
  const data={format:'vocabulary-garden-v1',exported:new Date().toISOString(),words};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;
  a.download='vocabulary-garden-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  $('backupStatus').textContent=`Backup prepared: ${words.length} words (${Math.ceil(blob.size/1024)} KB). Check your Downloads folder.`;
 }catch(e){$('backupStatus').textContent='Export failed: '+e.message}
 finally{backupBusy=false;btn.disabled=false}
});
$('restoreFile').addEventListener('change',async e=>{
 const input=e.target,file=input.files[0];if(!file)return;
 try{
  const data=JSON.parse(await file.text());
  if(data.format!=='vocabulary-garden-v1'||!Array.isArray(data.words))throw Error('Invalid backup format');
  if(data.words.length>100000)throw Error('Backup has too many entries');
  const valid=[];const seen=new Set();
  for(const item of data.words){
   if(!item||typeof item.word!=='string'||!item.word.trim()||!Array.isArray(item.examples))throw Error('Backup contains an invalid entry');
   const key=keyOf(item.word);if(seen.has(key))throw Error('Backup contains duplicate words');seen.add(key);
   valid.push({...makeEntry(item.word),...item,key,word:item.word.trim(),examples:item.examples.filter(x=>typeof x==='string').slice(0,3)});
  }
  if(!confirm(`Restore ${valid.length} words? Existing matching entries will be overwritten; other words will remain.`))return;
  // One IndexedDB transaction: either all entries are written or none are.
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,'readwrite');const store=tx.objectStore(STORE);
   for(const item of valid)store.put(item);
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Restore cancelled'));
  });
  $('backupStatus').textContent=`Restored ${valid.length} words successfully. Existing unmatched words were kept.`;
  await refresh();
 }catch(err){$('backupStatus').textContent='Restore failed: '+err.message}
 finally{input.value=''} // Allows choosing the same backup again.
});
(async()=>{try{db=await openDB();await refresh()}catch(err){alert('Browser storage is unavailable: '+err.message)}})();
