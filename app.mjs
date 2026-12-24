import {demo,validate,evaluate,optimize,stress} from './engine.mjs';
const $=id=>document.getElementById(id);
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let compiled=validate(demo),disabled=[],budget=0,custom=false,last;
function setup(index=0){
  const {model}=compiled;
  $('model-title').textContent=model.title;
  $('description').textContent=model.description;
  document.querySelector('.badge').textContent=custom?'CUSTOM MODEL':'SYNTHETIC DEMO';
  $('scenario').innerHTML=model.scenarios.map((s,i)=>`<option value="${i}">${esc(s.name)}</option>`).join('')+'<option value="custom">Custom disruption</option>';
  choose(index);
}
function choose(index){
  const s=compiled.model.scenarios[index];
  if(!s)return;
  disabled=[...s.disabled];budget=s.budget;
  $('scenario').value=String(index);$('budget').value=budget;
  renderResources();render();
}
function renderResources(){
  $('resources').innerHTML=compiled.model.resources.map(r=>`<label class="resource"><input type="checkbox" value="${esc(r.id)}" ${disabled.includes(r.id)?'checked':''}><span>${esc(r.name)}</span><span class="state">${disabled.includes(r.id)?'Unavailable':'Available'}</span></label>`).join('');
}
$('resources').addEventListener('change',e=>{
  if(e.target.type!=='checkbox')return;
  const id=e.target.value;
  disabled=e.target.checked?[...disabled,id]:disabled.filter(x=>x!==id);
  e.target.closest('label').querySelector('.state').textContent=e.target.checked?'Unavailable':'Available';
  $('scenario').value='custom';render();
});
$('scenario').addEventListener('change',e=>choose(Number(e.target.value)));
$('budget').addEventListener('input',e=>{
  if(e.target.value==='')return;
  const raw=Number(e.target.value);if(!Number.isFinite(raw))return;
  budget=Math.min(999,Math.max(0,Math.floor(raw)));$('budget').value=budget;
  $('scenario').value='custom';render();
});
$('budget').addEventListener('blur',()=>{$('budget').value=budget});
const stat=(label,value,good=false)=>`<div class="stat ${good?'good':''}"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
function render(){
  const {model}=compiled, names=new Map([...model.resources,...model.tasks].map(x=>[x.id,x.name]));
  const baseline=evaluate(compiled,disabled),opt=optimize(compiled,disabled,budget),{best,minFull}=opt,after=best.result,essential=model.tasks.filter(t=>t.essential).length;
  const totalWeight=model.tasks.reduce((s,t)=>s+t.weight,0),beforeActive=new Set(baseline.active),afterActive=new Set(after.active);
  last={baseline,opt,names,essential,after,best};
  $('live').textContent=`Compared ${opt.examined.toLocaleString()} backup combinations · ${disabled.length} unavailable resources · budget ${budget} points`;
  $('stats').innerHTML=stat('Essential tasks before',`${baseline.essential} / ${essential}`)+stat('Essential tasks after',`${after.essential} / ${essential}`,true)+stat('Total task weight',`${baseline.weight} → ${after.weight}`);
  $('taskmap').innerHTML=model.tasks.map(t=>{
    const b=baseline.statuses[t.id].ready,a=after.statuses[t.id].ready;
    const status=a?(b?'● Ready':'↻ Restored'):'× Blocked';
    const groups=t.groups.map(g=>{
      const before=g.some(x=>beforeActive.has(x)),active=g.some(x=>afterActive.has(x));
      return `<span class="group ${active?'':'missing'}" title="${before?'Available before':active?'Restored by backup':'Still unavailable'}">${active?(before?'●':'↻'):'×'} ${g.map(x=>esc(names.get(x))).join(' OR ')}</span>`;
    }).join(' <span aria-hidden="true">+</span> ');
    return `<article class="task ${a?(b?'ready':'restored'):'blocked'}"><div class="task-name">${esc(t.name)}<small>${status} · ${t.essential?'Essential':'Optional'} · weight ${t.weight}</small></div><div class="groups">${groups||'<span class="group">No dependencies</span>'}</div></article>`;
  }).join('');
  const selected=model.actions.filter(a=>best.ids.includes(a.id));
  const summary=after.essential===essential?`All ${essential} essential tasks ready in this model.`:`${essential-after.essential} essential task(s) remain blocked.`;
  const rest=model.tasks.filter(t=>!after.statuses[t.id].ready).map(t=>esc(t.name));
  $('recommendation').innerHTML=`<h3>${esc(summary)}</h3><p class="small">Recommended set: ${best.cost} / ${budget} effort points · ${after.weight} / ${totalWeight} task weight.</p>`+
  (selected.length?`<ol class="action-list">${selected.map(a=>`<li><div><strong>${esc(a.name)}</strong><small>Assumes available: ${a.restores.map(x=>esc(names.get(x))).join(', ')}</small></div><span class="cost">${a.cost} pts</span></li>`).join('')}</ol>`:'<div class="note">No backup action improves the current score within this budget.</div>')+
  (minFull? `<div class="note ${minFull.cost>budget?'warn':''}">Minimum effort for all essential tasks: <strong>${minFull.cost} points.</strong> ${minFull.cost>budget?`Budget shortfall: ${minFull.cost-budget} points.`:'Within your budget.'}</div>`:'<div class="note warn">No listed backup combination can restore every essential task. Change the model or make a new arrangement.</div>')+
  (rest.length?`<p class="small"><strong>Still blocked:</strong> ${rest.join(', ')}.</p>`:'<p class="small">All modeled tasks are ready. This does not confirm real-world feasibility.</p>');
  $('tradeoff').innerHTML='<h3 class="trade-heading">Benefit vs. effort</h3><p class="small">Best lexicographic result at each improvement point. Select a budget to explore.</p>'+opt.tradeoff.filter(p=>p.cost<=999).map(p=>`<div class="trade-bar ${p.cost===best.cost?'current':''}"><button class="cost-choice" data-cost="${p.cost}" aria-label="Set budget to ${p.cost} effort points">${p.cost} pts</button><div class="track" aria-hidden="true"><div class="fill" style="width:${100*p.result.weight/totalWeight}%"></div></div><span>${p.result.essential}/${essential} essential · ${p.result.weight} weight</span></div>`).join('');
  const fragile=stress(compiled,disabled,best.ids).filter(r=>r.weight>0);
  $('fragility').innerHTML=fragile.length?fragile.map(r=>`<div class="frag-row"><div>${esc(r.name)}<small>Would block: ${r.tasks.map(x=>esc(names.get(x))).join(', ')}</small></div><strong>−${r.lost} essential<br><small>−${r.weight} weight</small></strong></div>`).join(''):'<div class="note">No tested additional single-primary outage would worsen the current score. Multi-resource failures may still block tasks.</div>';
}
$('tradeoff').addEventListener('click',e=>{const btn=e.target.closest('button[data-cost]');if(!btn)return;budget=Number(btn.dataset.cost);$('budget').value=budget;$('scenario').value='custom';render();$('budget').focus()});
function download(filename,mime,data){
  const url=URL.createObjectURL(new Blob([data],{type:mime}));
  const link=document.createElement('a');link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('download').addEventListener('click',()=>{
  const {model}=compiled,{baseline,opt,names,essential,after,best}=last;
  const lines=[`# Plan B Atlas: ${model.title}`,'',model.description,'','Exercise only. Confirm arrangements and access requirements with actual organizers. Not an emergency decision tool.','',`Unavailable: ${disabled.map(x=>names.get(x)).join(', ')||'None'}`,`Effort budget: ${budget}; recommendation: ${best.cost}`,`Essential tasks ready: ${baseline.essential}/${essential} before → ${after.essential}/${essential} after`,`Evaluated ${opt.examined} candidate subsets (after removing irrelevant actions).`,'','## Verify these actions'];
  for(const a of model.actions.filter(a=>best.ids.includes(a.id)))lines.push(`- [ ] ${a.name} (${a.cost} pts; assumes ${a.restores.map(x=>names.get(x)).join(', ')})`);
  if(!best.ids.length)lines.push('- No useful actions within the budget.');
  lines.push('','## Remaining blocked tasks');
  const blocked=model.tasks.filter(t=>!after.statuses[t.id].ready);
  for(const t of blocked)lines.push(`- ${t.name}: missing ${after.statuses[t.id].missing.map(g=>g.map(x=>names.get(x)).join(' OR ')).join(' AND ')}`);
  if(!blocked.length)lines.push('- None in this model.');
  lines.push('','## Additional single-resource stress tests');
  for(const r of stress(compiled,disabled,best.ids).filter(r=>r.weight>0))lines.push(`- Lose ${r.name}: ${r.lost} essential and ${r.weight} weight lost; ${r.tasks.map(x=>names.get(x)).join(', ')}.`);
  download('plan-b-action-brief.md','text/markdown',lines.join('\n'));
});
$('export').addEventListener('click',()=>{
  const model=structuredClone(compiled.model);
  model.scenarios=[{name:'Exported current disruption',disabled:[...disabled],budget},...model.scenarios].slice(0,12);
  download('plan-b-model.json','application/json',JSON.stringify(model,null,2));
});
$('edit').addEventListener('click',()=>{$('source').value=JSON.stringify(compiled.model,null,2);$('error').textContent='';$('file').value='';$('editor').showModal();$('source').focus()});
$('cancel').addEventListener('click',()=>$('editor').close());
$('file').addEventListener('change',async()=>{
  const file=$('file').files[0];if(!file)return;
  if(file.size>100000){$('error').textContent='File must be ≤100 KB.';return;}
  try{$('source').value=await file.text();$('error').textContent='';}catch{$('error').textContent='Could not read file.'}
});
$('apply').addEventListener('click',()=>{
  try{
    if($('source').value.length>100000)throw Error('Model must be ≤100 KB.');
    const next=validate(JSON.parse($('source').value));
    compiled=next;custom=true;$('editor').close();setup();
  }catch(e){$('error').textContent=e.message;}
});
$('reset').addEventListener('click',()=>{compiled=validate(demo);custom=false;setup()});
setup();
