import {planTopology,validateClient,validateClients,topologyCSV} from './topology.mjs';
import {delivery,examQuestions,gradeExam,flsm,designNetwork,summarizeRoutes,longestPrefixMatch,subnetOverlap,subnet,ipToInt,intToIp,rangeInfo,examples,generateQuestion,checkField} from './core.mjs';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let q,topic='mixed',questionIndex=0,revealed=0,solved=false,hadError=false,usedHint=false,exploreIP='167.199.170.82';
let progress={solved:0,streak:0};
try {const saved=JSON.parse(localStorage.getItem('subnet-studio-progress-v1'));if(saved && Number.isSafeInteger(saved.solved)&&saved.solved>=0&&Number.isSafeInteger(saved.streak)&&saved.streak>=0) progress=saved;} catch{}
function saveProgress(){try{localStorage.setItem('subnet-studio-progress-v1',JSON.stringify(progress));}catch{$('#storage-note').textContent='Progress lasts for this visit.';}updateStats();}
function updateStats(){$('#stat-solved').textContent=progress.solved;$('#stat-streak').textContent=progress.streak;}
function binaryHTML(ip,prefix){return `<div class="binary-address">${ip.split('.').map((v,oct)=>`<div><div class="octet-label"><span>OCTET ${oct+1}</span><span>${v}</span></div><div class="octet-bits">${Number(v).toString(2).padStart(8,'0').split('').map((bit,j)=>`<span class="bit ${oct*8+j>=prefix?'host':''} ${oct*8+j===prefix?'boundary':''}" title="Bit ${oct*8+j+1}: ${oct*8+j<prefix?'fixed network':'variable host'} bit">${bit}</span>`).join('')}</div></div>`).join('')}</div><div class="bit-legend"><span><i class="legend-box"></i>${prefix} fixed network bits</span><span><i class="legend-box host"></i>${32-prefix} variable host bits</span></div>`;}
function addressVisual(ip,prefix){
 const s=subnet(ip,prefix), oct=Math.min(3,Math.floor(prefix/8)), inOct=Math.min(8,prefix-oct*8), jump=2**(8-inOct), count=256/jump;
 const value=Number(ip.split('.')[oct]), active=Math.floor(value/jump), first=Math.max(0,Math.min(active-3,count-8)), last=Math.min(count,first+8), lower=3-oct;
 const blocks=Array.from({length:last-first},(_,j)=>{const i=j+first;return `<div class="block-tile ${i===active?'active':''}" title="Octet ${oct+1}: ${i*jump} through ${(i+1)*jump-1}${lower?`; the following ${lower} octet(s) vary freely`:''}">${i*jump}–${(i+1)*jump-1}<small>${i===active?'YOUR BLOCK':`BLOCK ${i+1}`}</small></div>`;}).join('');
 return `<h3 class="visual-title">The address, in bits</h3><p class="visual-subtitle">${esc(ip)} · /${prefix} fixes the first ${prefix} positions.</p>${binaryHTML(ip,prefix)}<div class="visual-insight"><strong>2<sup>${s.hostBits}</sup> = ${s.total.toLocaleString()}</strong><p><b>${s.hostBits} bits can change.</b><br>Each added network bit halves the block.</p></div><div class="block-label">Octet ${oct+1} · aligned address blocks<span>${count} block${count!==1?'s':''}${count>8?' · 8 shown':''}</span></div><div class="block-map">${blocks}</div><p class="block-caption">${lower?`Each tile spans every combination of the ${lower} following octet${lower>1?'s':''}. `:''}${prefix===24?'All 8 bits in the last octet vary: 0 through 255.':prefix===27?'The first 3 bits of octet 4 are fixed. The final 5 vary, creating 32-address blocks.':`Each tile contains ${s.total.toLocaleString()} addresses. Only the host bits change within one block.`}</p>`;
}
function rangeVisual(question){const r=rangeInfo(question.start,question.end), a=question.start.split('.'),b=question.end.split('.');
 const rows=Number(b[2])-Number(a[2])+1, show=rows<=8 && a.slice(0,2).join('.')===b.slice(0,2).join('.');
 return `<h3 class="visual-title">An address range is continuous</h3><p class="visual-subtitle mono">${esc(question.start)} → ${esc(question.end)}</p>${show?`<div class="range-cells">${Array.from({length:rows},(_,i)=>`<div class="range-cell"><strong>${a[0]}.${a[1]}.${Number(a[2])+i}.*</strong><small>Last octet: ${i===0?a[3]:0}–${i===rows-1?b[3]:255}</small></div>`).join('')}</div>`:''}<p class="block-caption">After .255, the next address is .0 in the next third octet. Count every address, including both endpoints.</p><div style="margin-top:20px">${binaryHTML(question.start,r.prefix)}</div><p class="block-caption">The endpoints share ${r.prefix} fixed bits. Their common prefix gives a covering block; alignment determines whether it matches the range exactly.</p>`;
}
function vlsmVisual(question){return `<h3 class="visual-title">A /24 is your available space</h3><p class="visual-subtitle">256 addresses to divide, with no overlapping subnets.</p><div class="range-cells">${question.alloc.map(r=>`<div class="range-cell"><strong>Network ${r.name}</strong><small>${r.hosts} hosts needed</small></div>`).join('')}</div><div class="range-strip" aria-label="Proportional allocation sizes; the remaining space is unallocated">${question.alloc.map(r=>`<span style="width:${r.total/256*100}%">${r.name}</span>`).join('')}</div><p class="block-caption">Proportional block sizes. The pale space is unallocated. Each allocation must fit its hosts plus the reserved network and broadcast addresses.</p><div class="tip"><strong>Large requests go first.</strong><p>For each request: hosts + 2 → round up to a power of two → find an aligned starting boundary.</p></div>`;}
function loadQuestion(question){
 q=question;questionIndex++;revealed=0;solved=false;hadError=false;usedHint=false;
 $('#question-index').textContent=String(questionIndex).padStart(2,'0');
 $('#question-body').innerHTML=`<div class="question-tag">${esc(q.tag)}</div><h2>${esc(q.title)}</h2>${q.kind==='address'?`<div class="question-address">${q.ip}<span>/${q.prefix}</span></div>`:''}<p class="question-lead">${esc(q.lead)}</p>`;
 $('#answer-fields').innerHTML=q.fields.map(f=>`<div class="field" id="field-${f.key}"><label for="answer-${f.key}">${esc(f.label)}</label>${f.type==='choice'?`<select id="answer-${f.key}" data-key="${f.key}" aria-describedby="feedback-${f.key}"><option value="">Choose…</option><option value="yes">Yes</option><option value="no">No</option></select>`:`<input id="answer-${f.key}" data-key="${f.key}" data-type="${f.type}" inputmode="${f.type==='number'?'numeric':f.type==='ip'?'decimal':'text'}" autocomplete="off" spellcheck="false" placeholder="${esc(f.placeholder||'Your answer')}" aria-describedby="feedback-${f.key}">`}<p class="feedback" id="feedback-${f.key}" aria-live="polite"></p></div>`).join('');
 $('#check-summary').textContent='';$('#check-summary').className='check-summary';$('#hint-box').hidden=true;$('#example-select').value='';
 $('#practice-visual').innerHTML=q.kind==='range'?rangeVisual(q):q.kind==='vlsm'?vlsmVisual(q):addressVisual(q.ip,q.prefix);
 $('#check-button').innerHTML='Check answers <span>↗</span>';renderSteps();
 q.fields.forEach(f=>{const input=$(`#answer-${f.key}`);let timer;input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(input.isConnected&&input.value.trim()){checkOne(f);finishIfCorrect();}},450);});input.addEventListener('change',()=>{clearTimeout(timer);if(input.value.trim()){checkOne(f);finishIfCorrect();}});input.addEventListener('blur',()=>{if(input.isConnected&&input.value.trim())checkOne(f);});});
}
function checkOne(f){const input=$(`#answer-${f.key}`),r=checkField(f,input.value);const wrap=$(`#field-${f.key}`);wrap.classList.remove('correct','incorrect');wrap.classList.add(r.ok?'correct':'incorrect');input.setAttribute('aria-invalid',String(!r.ok));$(`#feedback-${f.key}`).textContent=r.ok?'✓ Correct':r.message;return r;}
function finishIfCorrect(){const all=q.fields.every(f=>checkField(f,$(`#answer-${f.key}`).value).ok);if(!all){if($('#check-summary').classList.contains('success')){$('#check-summary').className='check-summary';$('#check-summary').textContent='Answers changed. Check the edited fields.';$('#check-button').innerHTML='Check answers <span>↗</span>';}return false;}
 if(!solved){solved=true;progress.solved++;progress.streak=(!hadError&&!usedHint&&revealed===0)?progress.streak+1:0;saveProgress();}
 $('#check-summary').className='check-summary success';$('#check-summary').textContent=revealed>0?'✓ All correct. Worked through and understood. Ready for another?':'✓ All correct. You’ve found the block. Ready for another?';$('#check-button').innerHTML='All correct <span>✓</span>';return true;}
$('#answer-form').addEventListener('submit',e=>{e.preventDefault();const results=q.fields.map(checkOne);if(!finishIfCorrect()){hadError=true;progress.streak=0;saveProgress();const correct=results.filter(r=>r.ok).length;$('#check-summary').className='check-summary';$('#check-summary').textContent=`${correct} of ${q.fields.length} correct. ${results.some(r=>r.empty)?'Complete the empty fields, then try again.':'You can revise any answer or reveal the next step.'}`;const first=results.findIndex(r=>!r.ok);$(`#answer-${q.fields[first].key}`).focus();}});
function renderSteps(){$('#steps-body').innerHTML=revealed? q.steps.slice(0,revealed).map((s,i)=>`<div class="step"><div class="step-number">${i+1}</div><div><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></div></div>`).join(''):`<p class="locked-steps">Try it yourself, then uncover the logic one step at a time. Your answers stay in place.</p>`;$('#next-step').hidden=revealed===q.steps.length;$('#next-step').innerHTML=`Reveal step ${revealed+1} <span>↓</span>`;$('#reveal-all').disabled=revealed===q.steps.length;}
$('#next-step').addEventListener('click',()=>{revealed=Math.min(revealed+1,q.steps.length);renderSteps();});$('#reveal-all').addEventListener('click',()=>{revealed=q.steps.length;renderSteps();});
$('#hint-button').addEventListener('click',()=>{usedHint=true;const h={address:'Find the host bits first: 32 − prefix. For the network, keep the network bits and turn every host bit to zero. For the broadcast, turn them all to one.',mask:'Each mask octet uses the bit weights 128, 64, 32, 16, 8, 4, 2, 1. Add the weights of the fixed 1-bits, from left to right.',class:'The original prefix is /16. Find b such that 2^b equals the requested number of subnets, then add b to 16.',range:'Count inclusively using end − start + 1. A power-of-two count is only half the test: the start must also be aligned to that block size.',vlsm:'Include 2 reserved addresses for each network. Choose the next power of two that fits, and allocate the largest network first.'};$('#hint-box').textContent=h[q.kind];$('#hint-box').hidden=!$('#hint-box').hidden;});
$('#example-select').innerHTML+=examples.map((e,i)=>`<option value="${i}">${esc(e.label)}</option>`).join('');$('#example-select').addEventListener('change',e=>{if(e.target.value!=='')loadQuestion(examples[Number(e.target.value)].make());});
function newQuestion(){loadQuestion(generateQuestion(topic));}$('#new-question').addEventListener('click',newQuestion);$$('[data-topic]').forEach(b=>b.addEventListener('click',()=>{topic=b.dataset.topic;$$('[data-topic]').forEach(x=>x.classList.toggle('active',x===b));newQuestion();}));
function setView(view){if(!['practice','explore','reference','packet','topology'].includes(view))view='practice';$$('.view').forEach(v=>v.hidden=v.id!==`${view}-view`);$$('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});$('#view-title').textContent={practice:'Practice lab',explore:'Bit explorer',reference:'Quick reference',packet:'Packet lab',topology:'Network designer'}[view];if(view==='explore')renderExplorer();}
$$('[data-view]').forEach(b=>b.addEventListener('click',()=>{location.hash=b.dataset.view;setView(b.dataset.view);}));window.addEventListener('hashchange',()=>setView(location.hash.slice(1)));
function renderExplorer(){const p=Number($('#prefix-slider').value),s=subnet(exploreIP,p);$('#slider-label').textContent=`/${p}`;$('#explore-visual').innerHTML=addressVisual(exploreIP,p);$('#explore-results').innerHTML=[['CIDR block',`${s.network}/${p}`],['Subnet mask',s.mask],['Network address',s.network],[p>=31?'Upper address (no broadcast)':'Broadcast address',s.broadcast],[p===32?'Single host address':p===31?'First P2P endpoint':'First usable host',s.first],[p===32?'Host route address':p===31?'Second P2P endpoint':'Last usable host',s.last],['Total addresses',s.total.toLocaleString()],['Usable hosts',s.usable.toLocaleString()]].map(([a,b])=>`<div class="result-row"><span>${a}</span><b>${b}</b></div>`).join('');}
$('#prefix-slider').addEventListener('input',renderExplorer);$('#explorer-form').addEventListener('submit',e=>{e.preventDefault();try{exploreIP=intToIp(ipToInt($('#explore-ip').value));$('#explore-ip').value=exploreIP;$('#explore-error').textContent='';$('#explore-ip').removeAttribute('aria-invalid');renderExplorer();}catch(e){$('#explore-error').textContent=e.message;$('#explore-ip').setAttribute('aria-invalid','true');}});
$('#prefix-table').innerHTML=[0,8,16,18,20,24,25,26,27,28,29,30,31,32].map(p=>{const s=subnet('0.0.0.0',p);return `<tr><td>/${p}</td><td>${s.mask}</td><td>${s.total.toLocaleString()}</td><td>${s.usable.toLocaleString()}</td></tr>`;}).join('');
updateStats();loadQuestion(examples[0].make());setView(location.hash.slice(1));

$('#overlap-form').addEventListener('submit',e=>{e.preventDefault();const out=$('#overlap-result');try{const r=subnetOverlap($('#overlap-a').value,$('#overlap-b').value);out.textContent=r.left+' and '+r.right+': '+(r.overlap?'Overlap of '+r.count.toLocaleString()+' addresses ('+r.first+' – '+r.last+').':'No overlap.');}catch(err){out.textContent=err.message;}});

$('#design-form').addEventListener('submit',e=>{
 e.preventDefault();const out=$('#design-result'),mode=$('#design-mode').value,parent=$('#design-parent').value,data=$('#design-data').value.trim(),items=data.split(/[,\n]+/).map(s=>s.trim()).filter(Boolean);
 const line=s=>s.network+'/'+s.prefix+' | '+s.usable+' usable | '+s.first+' – '+s.last;
 try{
 if(mode==='flsm')out.textContent=flsm(parent,Number(data)).map(line).join('\n');
 else if(mode==='vlsm'){const d=designNetwork(parent,items.map((v,i)=>({name:'Network '+(i+1),hosts:Number(v)})));out.textContent=d.rows.map(s=>s.name+': '+line(s)).join('\n')+'\nAllocated: '+d.allocated+' | Remaining: '+d.remaining+' | Utilization: '+(d.utilization*100).toFixed(2)+'%';}
 else if(mode==='summary')out.textContent=summarizeRoutes(items).join('\n');
 else {const routes=items.map(s=>{const [cidr,...hop]=s.split('=');if(!hop.join('=').trim())throw new Error('Use CIDR=next hop.');return {cidr:cidr.trim(),hop:hop.join('=').trim()};});const m=longestPrefixMatch(parent,routes);out.textContent=m?m.cidr+' → '+m.hop:'No matching route.';}
 }catch(err){out.textContent=err.message;}
});

let exam=[],examDeadline=0,examTimer=null,examActive=false,examStats={};
try{examStats=JSON.parse(localStorage.getItem('subnet-exam-stats-v1'))||{};}catch{}
function examHistory(){ $('#exam-history').textContent=Object.entries(examStats).map(([k,v])=>k+': '+v.correct+'/'+v.total+' fields correct').join(' | ')||'No completed exams yet.';}
function finishExam(){
 if(!examActive)return;examActive=false;clearInterval(examTimer);
 const answers=exam.map((q,i)=>Object.fromEntries(q.fields.map((f,j)=>[f.key,$('#exam-'+i+'-'+j).value])));
 const score=gradeExam(exam,answers);
 for(const [k,v] of Object.entries(score.topics)){const t=examStats[k]??={correct:0,total:0};t.correct+=v.correct;t.total+=v.total;}
 try{localStorage.setItem('subnet-exam-stats-v1',JSON.stringify(examStats));}catch{}
 $('#exam-form').hidden=true;$('#exam-clock').textContent='Exam finished';$('#exam-report').innerHTML='<h3>Score: '+score.correct+'/'+score.total+' fields</h3>'+exam.map((q,i)=>'<details><summary>Question '+(i+1)+' — '+esc(q.title)+'</summary>'+q.fields.map(f=>'<p>'+esc(f.label)+': your answer '+esc(answers[i][f.key]||'blank')+'; correct answer '+esc(f.answer)+'</p>').join('')+'<pre style="white-space:pre-wrap">'+esc(q.steps.map(s=>typeof s==='string'?s:JSON.stringify(s)).join('\n'))+'</pre></details>').join('');
 $('#exam-start').disabled=false;$('#exam-revise').disabled=false;examHistory();
}
function startExam(weak=null){
 if(examActive)return;exam=examQuestions(weak?'mixed':$('#exam-level').value,10,Math.random,weak);examActive=true;examDeadline=Date.now()+900000;
 $('#exam-start').disabled=true;$('#exam-revise').disabled=true;$('#exam-report').replaceChildren();$('#exam-form').hidden=false;
 $('#exam-questions').innerHTML=exam.map((q,i)=>'<fieldset><legend>'+esc((i+1)+'. '+q.title)+'</legend><p>'+esc(q.lead)+'</p>'+q.fields.map((f,j)=>'<label for="exam-'+i+'-'+j+'">'+esc(f.label)+'</label><input id="exam-'+i+'-'+j+'" autocomplete="off">').join('')+'</fieldset>').join('');
 const tick=()=>{const s=Math.max(0,Math.ceil((examDeadline-Date.now())/1000));$('#exam-clock').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(!s)finishExam();};tick();examTimer=setInterval(tick,250);
}
$('#exam-start').addEventListener('click',()=>startExam());
$('#exam-revise').addEventListener('click',()=>{const weak=Object.entries(examStats).filter(([,v])=>v.total>0).sort((a,b)=>a[1].correct/a[1].total-b[1].correct/b[1].total)[0]?.[0];startExam(weak);});
$('#exam-form').addEventListener('submit',e=>{e.preventDefault();finishExam();});examHistory();
let route=null;
function packetApply(){
 const source=$('#packet-source').value,dest=$('#packet-destination').value,p=Number($('#packet-prefix').value);
 route=null;$('#packet-feedback').textContent='';$('#packet-bits').replaceChildren();$('#packet-detail').textContent='';
 try{route=delivery(source,dest,p,$('#packet-gateway').value);$('#packet-bits').innerHTML='<h3>Source bits</h3>'+binaryHTML(intToIp(ipToInt(source)),p)+'<h3>Destination bits (source mask)</h3>'+binaryHTML(intToIp(ipToInt(dest)),p);$('#packet-detail').textContent='Source network: '+route.network+'/'+p+' · Destination under source mask: '+route.destinationNetwork+'/'+p;}catch(e){$('#packet-feedback').textContent=e.message;}
}
function chooseHop(hop){if(!route)return;const expected={direct:'destination',indirect:'gateway',local:'local',blocked:'blocked'}[route.kind];$('#packet-feedback').textContent=hop===expected?({direct:'Correct: same subnet; send directly to the destination.',indirect:'Correct: different subnet; send the frame to gateway '+route.nextHop+'. The IP destination stays unchanged.',local:'Correct: the destination is this host.',blocked:'Correct: no valid on-link gateway; delivery cannot proceed.'}[route.kind]):'Try again: compare the network bits and check the gateway.';}
$('#packet-form').addEventListener('submit',e=>{e.preventDefault();packetApply();});
$('#packet-token').addEventListener('dragstart',e=>e.dataTransfer.setData('text/plain','packet'));
$$('[data-hop]').forEach(b=>{b.addEventListener('click',()=>chooseHop(b.dataset.hop));b.addEventListener('dragover',e=>e.preventDefault());b.addEventListener('drop',e=>{e.preventDefault();if(e.dataTransfer.getData('text/plain')==='packet')chooseHop(b.dataset.hop);});});
packetApply();

const topologyRows=document.querySelector('#topology-rows');
function addLan(name='',hosts=10){
 if(topologyRows.children.length>=64)return;
 const row=document.createElement('div');row.className='topology-input';
 row.innerHTML='<label>LAN name <input required maxlength="80"></label><label>Clients <input type="number" min="1" max="4294967293" required></label><button type="button" class="button">Remove</button>';
 const [n,h]=row.querySelectorAll('input');n.value=name;h.value=hosts;
 row.querySelector('button').onclick=()=>{if(topologyRows.children.length>1)row.remove();};topologyRows.append(row);
}
addLan('Engineering',50);addLan('Sales',20);addLan('Lab',1);
document.querySelector('#topology-add').onclick=()=>addLan();
document.querySelector('#topology-form').addEventListener('submit',e=>{
 e.preventDefault();const out=document.querySelector('#topology-output'),status=document.querySelector('#topology-status');out.replaceChildren();
 try{
 const requests=Array.from(topologyRows.children,row=>{const [n,h]=row.querySelectorAll('input');return {name:n.value,hosts:Number(h.value)};});
 const p=planTopology(document.querySelector('#topology-parent').value,requests);
 status.textContent=p.allocated+' addresses allocated; '+p.remaining+' remaining.';
 const actions=document.createElement('div');actions.className='topology-input';out.append(actions);
 const action=(label,fn)=>{const btn=document.createElement('button');btn.type='button';btn.className='button';btn.textContent=label;btn.onclick=fn;actions.append(btn);};
 const snapshot={version:1,parent:document.querySelector('#topology-parent').value,requests};
 const download=(name,data,type)=>{const url=URL.createObjectURL(new Blob([data],{type}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 action('Export JSON',()=>download('network-design.json',JSON.stringify({...snapshot,plan:p},null,2),'application/json'));
 action('Export CSV',()=>download('network-design.csv',topologyCSV(p),'text/csv'));
 action('Save design',()=>{try{localStorage.setItem('subnetstudio.topology.v1',JSON.stringify(snapshot));status.textContent='Design saved locally.';}catch(e){status.textContent='Unable to save design.';}});
 const router=document.createElement('div');router.className='topology-router';router.textContent='Central router';out.append(router);
 const usage=document.createElement('div');usage.className='topology-usage';usage.setAttribute('role','img');usage.setAttribute('aria-label',Math.round(p.utilization*100)+' percent allocated');for(const lan of p.rows){const segment=document.createElement('span');segment.style.flexGrow=String(lan.total);segment.title=lan.name+' '+lan.cidr;usage.append(segment);}const free=document.createElement('span');free.className='topology-free';free.style.flexGrow=String(p.remaining);usage.append(free);out.append(usage);
 const grid=document.createElement('div');grid.className='topology-grid';out.append(grid);
 for(const lan of p.rows){const card=document.createElement('article');card.className='topology-lan';const title=document.createElement('h3');title.textContent=lan.name;card.append(title);for(const value of [lan.cidr,'Gateway: '+lan.gateway,'Clients: '+lan.clientFirst+' – '+lan.clientLast,'Spare clients: '+lan.spare]){const line=document.createElement('p');line.textContent=value;card.append(line);}const form=document.createElement('form');form.className='client-config';form.innerHTML='<label>Client IPv4 <input required></label><label>Default gateway <input required></label><button class="button" type="submit">Validate client</button><p role="status"></p>';const [ip,gw]=form.querySelectorAll('input');ip.value=lan.clientFirst;gw.value=lan.gateway;form.onsubmit=e=>{e.preventDefault();const feedback=form.querySelector('p');try{const result=validateClient(lan,ip.value,gw.value);feedback.textContent=result.valid?'Valid client configuration':result.errors.join(' ');}catch(err){feedback.textContent=err.message;}};card.append(form);
 const extra=document.createElement('textarea');extra.placeholder='Additional client IPv4 addresses, one per line';extra.setAttribute('aria-label','Additional client IPv4 addresses');form.insertBefore(extra,form.querySelector('button'));
 const original=form.onsubmit;form.onsubmit=e=>{original(e);const clients=[{ip:ip.value,gateway:gw.value},...extra.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(ip=>({ip,gateway:gw.value}))];const results=validateClients(lan,clients);if(results.some(x=>!x.valid))form.querySelector('p').textContent=results.flatMap((x,i)=>x.errors.map(err=>'Client '+(i+1)+': '+err)).join(' ');else if(clients.length>1)form.querySelector('p').textContent='All '+clients.length+' client configurations valid.';};
 grid.append(card);}
 }catch(err){status.textContent=err.message;}
});

const restore=document.createElement('button');restore.type='button';restore.className='button';restore.textContent='Restore saved design';document.querySelector('#topology-add').after(restore);
restore.onclick=()=>{const status=document.querySelector('#topology-status');try{const saved=JSON.parse(localStorage.getItem('subnetstudio.topology.v1'));if(!saved||saved.version!==1)throw Error('No saved design found.');planTopology(saved.parent,saved.requests);document.querySelector('#topology-parent').value=saved.parent;topologyRows.replaceChildren();saved.requests.forEach(r=>addLan(r.name,r.hosts));document.querySelector('#topology-form').requestSubmit();}catch(e){status.textContent=e.message;}};
