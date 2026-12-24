import test from 'node:test';
import assert from 'node:assert/strict';
import {demo,validate,evaluate,optimize,stress} from '../engine.mjs';
const c=validate(demo);
test('AND and OR dependencies propagate; room or hall, plus access and host',()=>{
  assert.equal(evaluate(c,['room']).statuses.open.ready,true);
  assert.equal(evaluate(c,['room','hall']).statuses.repair.ready,false);
  assert.equal(evaluate(c,['access']).statuses.checkin.ready,false);
});
test('default scenario: exact 4-point combination restores all tasks',()=>{
  const s=demo.scenarios[0], o=optimize(c,s.disabled,s.budget);
  assert.equal(o.best.result.count,6);
  assert.deepEqual(o.best.ids,['relocate','print']);
  assert.equal(o.best.cost,4);
  assert.equal(o.minFull.cost,3);
  assert.equal(o.examined,8);
});
test('at budget 2 essential tasks stay blocked; exact minimum 3',()=>{
  const o=optimize(c,demo.scenarios[0].disabled,2);
  assert.equal(o.best.result.essential,0);
  assert.equal(o.minFull.cost,3);
});
test('overlap: partner action beats separate mentor and toolkit',()=>{
  const o=optimize(c,['mentor','tools'],4);
  assert.deepEqual(o.best.ids,['partner']);
  assert.equal(o.best.result.essential,3);
});
test('essential tasks take precedence over optional high weight',()=>{
  const m=structuredClone(demo);m.tasks.find(t=>t.id==='guide').weight=20;
  const o=optimize(validate(m),['mentor','wifi','paper'],3);
  assert.equal(o.best.result.essential,3);
  assert.ok(o.best.ids.includes('mentorcall'));
});
test('missing access backup makes full essential recovery impossible',()=>{
  const m=structuredClone(demo);m.actions=m.actions.filter(a=>a.id!=='route');
  assert.equal(optimize(validate(m),['access'],999).minFull,null);
});
test('task cycle and invalid references are rejected',()=>{
  const m=structuredClone(demo);m.tasks[0].groups.push(['repair']);
  assert.throws(()=>validate(m),/Circular/);
  m.tasks[0].groups=[['unknown']];
  assert.throws(()=>validate(m),/Invalid requirement/);
});
test('invalid cost, duplicate IDs and malformed group rejected',()=>{
  let m=structuredClone(demo);m.actions[0].cost=-1;assert.throws(()=>validate(m));
  m=structuredClone(demo);m.actions[0].id='room';assert.throws(()=>validate(m));
  m=structuredClone(demo);m.tasks[0].groups=[[]];assert.throws(()=>validate(m));
});
test('stress test identifies access as a remaining bottleneck',()=>{
  const s=demo.scenarios[0],o=optimize(c,s.disabled,s.budget);
  const a=stress(c,s.disabled,o.best.ids).find(x=>x.id==='access');
  assert.equal(a.lost,3);
  assert.equal(a.tasks.length,6);
});
test('stable results and zero budget',()=>{
  const o=optimize(c,['host'],0);
  assert.equal(o.best.cost,0);assert.deepEqual(o.best.ids,[]);
  assert.deepEqual(optimize(c,['host'],3),optimize(c,['host'],3));
});
test('14-action bound, empty action list, max model constraints',()=>{
  const m=structuredClone(demo);m.actions=[];assert.equal(optimize(validate(m),['mentor'],9).examined,1);
  for(let i=0;i<15;i++)m.actions.push({id:'extra'+i,name:'Extra',cost:1,restores:['host']});
  assert.throws(()=>validate(m),/0–14/);
});
