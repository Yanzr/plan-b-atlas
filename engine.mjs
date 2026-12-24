// Pure, deterministic contingency planner. No network or storage side effects.
export const demo = {
  title:"Saturday repair café", description:"Synthetic community event: free repair help and a swap table in a neighborhood library.",
  resources:[
    {id:"room",name:"Library room"},{id:"hall",name:"Community hall"},{id:"host",name:"Lead host"},
    {id:"desk",name:"Check-in kit"},{id:"mentor",name:"Repair mentor"},
    {id:"tools",name:"Tool cabinet"},{id:"wifi",name:"Wi-Fi"},{id:"paper",name:"Printed guides"},
    {id:"access",name:"Step-free route"},{id:"signs",name:"Wayfinding signs"}
  ],
  tasks:[
    {id:"open",name:"Open the venue",essential:true,weight:5,groups:[["room","hall"],["host"],["access"]]},
    {id:"checkin",name:"Welcome visitors",essential:true,weight:4,groups:[["open"],["desk"]]},
    {id:"repair",name:"Repair appointments",essential:true,weight:5,groups:[["checkin"],["mentor"],["tools"]]},
    {id:"guide",name:"Self-help station",essential:false,weight:3,groups:[["open"],["wifi","paper"]]},
    {id:"swap",name:"Swap table",essential:false,weight:2,groups:[["checkin"],["signs"]]},
    {id:"follow",name:"Follow-up referrals",essential:false,weight:2,groups:[["checkin"],["wifi","paper"]]}
  ],
  actions:[
    {id:"relocate",name:"Switch to community hall",cost:3,restores:["hall"]},
    {id:"deputy",name:"Call deputy host",cost:2,restores:["host"]},
    {id:"checkkit",name:"Assemble spare check-in kit",cost:1,restores:["desk"]},
    {id:"mentorcall",name:"Call on-call repair mentor",cost:3,restores:["mentor"]},
    {id:"toolkit",name:"Borrow portable toolkit",cost:2,restores:["tools"]},
    {id:"hotspot",name:"Use a spare hotspot",cost:2,restores:["wifi"]},
    {id:"print",name:"Print offline guide pack",cost:1,restores:["paper"]},
    {id:"route",name:"Arrange an accessible alternate entrance",cost:4,restores:["access"]},
    {id:"signkit",name:"Create replacement signs",cost:1,restores:["signs"]},
    {id:"partner",name:"Ask partner group for a mentor + tools",cost:4,restores:["mentor","tools"]}
  ],
  scenarios:[
    {name:"Room unavailable + Wi-Fi down",disabled:["room","hall","wifi","paper"],budget:4},
    {name:"Host and repair mentor absent",disabled:["host","mentor"],budget:4},
    {name:"Multiple disruptions",disabled:["room","hall","mentor","tools","wifi","paper"],budget:7},
    {name:"All primary resources ready",disabled:["hall","paper"],budget:4}
  ]
};
const assert=(condition,message)=>{if(!condition) throw Error(message)};
const isText=x=>typeof x==='string' && x.trim().length>0 && x.length<=180;
const validId=x=>typeof x==='string' && /^[a-z][a-z0-9_-]{0,39}$/.test(x);
const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
export function validate(raw){
  assert(raw && typeof raw==='object','Model must be an object.');
  assert(isText(raw.title)&&isText(raw.description),'Title and description must be non-empty, ≤180 characters.');
  const {resources,tasks,actions,scenarios}=raw;
  assert(Array.isArray(resources)&&int(resources.length,1,24),'Include 1–24 resources.');
  assert(Array.isArray(tasks)&&int(tasks.length,1,24),'Include 1–24 tasks.');
  assert(Array.isArray(actions)&&int(actions.length,0,14),'Include 0–14 backup actions.');
  assert(Array.isArray(scenarios)&&int(scenarios.length,1,12),'Include 1–12 disruption scenarios.');
  const all=[...resources,...tasks,...actions];
  assert(all.every(r=>r && validId(r.id)&&isText(r.name)),'Every resource, task and action needs a valid unique ID and name.');
  assert(new Set(all.map(r=>r.id)).size===all.length,'IDs must be unique across resources, tasks and actions.');
  const resourceIds=new Set(resources.map(r=>r.id)), nodes=new Set([...resources,...tasks].map(r=>r.id));
  for(const task of tasks){
    assert(typeof task.essential==='boolean'&&int(task.weight,1,20),`Invalid essential flag or weight: ${task.id}`);
    assert(Array.isArray(task.groups)&&task.groups.length<=12,`Invalid requirements: ${task.id}`);
    for(const group of task.groups) assert(Array.isArray(group)&&int(group.length,1,24)&&new Set(group).size===group.length&&group.every(x=>nodes.has(x)),`Invalid requirement group: ${task.id}`);
  }
  for(const action of actions) assert(int(action.cost,1,99)&&Array.isArray(action.restores)&&int(action.restores.length,1,24)&&new Set(action.restores).size===action.restores.length&&action.restores.every(x=>resourceIds.has(x)),`Invalid cost or restored resource: ${action.id}`);
  for(const s of scenarios) assert(s&&isText(s.name)&&int(s.budget,0,999)&&Array.isArray(s.disabled)&&new Set(s.disabled).size===s.disabled.length&&s.disabled.every(x=>resourceIds.has(x)),'Invalid scenario, budget or disabled resource.');
  const taskMap=new Map(tasks.map(t=>[t.id,t])), visiting=new Set, visited=new Set, order=[];
  function visit(id){
    if(visited.has(id)||!taskMap.has(id))return;
    assert(!visiting.has(id),`Circular task dependency: ${id}`);
    visiting.add(id);
    taskMap.get(id).groups.flat().forEach(visit);
    visiting.delete(id);visited.add(id);order.push(id);
  }
  tasks.forEach(t=>visit(t.id));
  return {model:structuredClone(raw),order};
}
export function evaluate(compiled,disabled=[], selected=[]){
  const {model,order}=compiled;
  const active=new Set(model.resources.map(r=>r.id).filter(id=>!disabled.includes(id)));
  const restored=new Set;
  for(const action of model.actions.filter(a=>selected.includes(a.id))){
    for(const id of action.restores){if(!active.has(id))restored.add(id); active.add(id);}
  }
  const statuses={}, taskMap=new Map(model.tasks.map(t=>[t.id,t]));
  for(const id of order){
    const task=taskMap.get(id),missing=task.groups.filter(g=>!g.some(x=>active.has(x)));
    statuses[id]={ready:!missing.length,missing};
    if(!missing.length)active.add(id);
  }
  const ready=model.tasks.filter(t=>statuses[t.id].ready);
  return {active:[...active],restored:[...restored],statuses,essential:ready.filter(t=>t.essential).length,weight:ready.reduce((s,t)=>s+t.weight,0),count:ready.length};
}
const compare=(a,b)=>b.result.essential-a.result.essential||b.result.weight-a.result.weight||a.cost-b.cost||a.ids.length-b.ids.length||a.ids.join(',').localeCompare(b.ids.join(','));
export function optimize(compiled,disabled,budget){
  assert(int(budget,0,999),'Budget must be an integer 0–999.');
  const {model}=compiled, allEssential=model.tasks.filter(t=>t.essential).length;
  // Actions that restore nothing unavailable can never improve this monotonic model.
  const candidates=model.actions.filter(a=>a.restores.some(r=>disabled.includes(r)));
  let best=null,minFull=null,examined=0;
  const frontier=new Map;
  function enumerate(i,cost,ids){
    if(i===candidates.length){
      examined++;
      const result=evaluate(compiled,disabled,ids),entry={ids:[...ids],cost,result};
      if(cost<=budget &&(!best||compare(entry,best)<0))best=entry;
      if(result.essential===allEssential&&(!minFull||cost<minFull.cost||cost===minFull.cost&&compare(entry,minFull)<0))minFull=entry;
      const old=frontier.get(cost);if(!old||compare(entry,old)<0)frontier.set(cost,entry);
      return;
    }
    enumerate(i+1,cost,ids);
    ids.push(candidates[i].id);enumerate(i+1,cost+candidates[i].cost,ids);ids.pop();
  }
  enumerate(0,0,[]);
  let previous=null;
  const tradeoff=[];
  for(const p of [...frontier.values()].sort((a,b)=>a.cost-b.cost)){
    if(!previous||p.result.essential>previous.result.essential||p.result.essential===previous.result.essential&&p.result.weight>previous.result.weight){
      tradeoff.push(p);previous=p;
    }
  }
  return {best,minFull,examined,tradeoff};
}
export function stress(compiled,disabled,selected=[]){
  const baseline=evaluate(compiled,disabled,selected);
  const active=new Set(baseline.active);
  return compiled.model.resources.filter(r=>active.has(r.id)&&!disabled.includes(r.id)).map(r=>{
    // Simulate failure of a currently available primary resource. Selected actions can cover it.
    const result=evaluate(compiled,[...disabled,r.id],selected);
    return {id:r.id,name:r.name,lost:baseline.essential-result.essential,weight:baseline.weight-result.weight,tasks:compiled.model.tasks.filter(t=>baseline.statuses[t.id].ready&&!result.statuses[t.id].ready).map(t=>t.id)};
  }).sort((a,b)=>b.lost-a.lost||b.weight-a.weight||a.name.localeCompare(b.name));
}
