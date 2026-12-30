import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSearchIndex, searchWorkspace } from '../src/search.js';
const projects = [{id:'p',name:'Portfolio'}];
const tags = [{id:'tag',name:'Deep work'}];
const tasks = [
  {id:'a',title:'Review code',notes:'Endpoint release',projectId:'p',tagIds:['tag'],priority:'high'},
  {id:'b',title:'Review code tomorrow',notes:'',completed:true},
  {id:'c',title:'Other',notes:'review code',tagIds:['missing']},
];
const index = buildSearchIndex(tasks, projects, tags);
test('empty search returns no results',()=>assert.deepEqual(searchWorkspace(index,'  '),{results:[],total:0}));
test('case insensitive ranked title matching includes completed tasks',()=>{
 assert.deepEqual(searchWorkspace(index,'REVIEW code').results.map(x=>x.id),['a','b','c']);
});
test('matches notes, project and existing tags with multiple terms',()=>{
 assert.deepEqual(searchWorkspace(index,'portfolio endpoint deep').results.map(x=>x.id),['a']);
});
test('project search finds the project before its tasks',()=>{
 assert.deepEqual(searchWorkspace(index,'Portfolio').results.map(x=>x.id),['p','a']);
});
test('results are capped without losing total count',()=>{
 assert.deepEqual(searchWorkspace(index,'review',1).results.map(x=>x.id),['a']);
 assert.equal(searchWorkspace(index,'review',1).total,3);
});

import { countOpenTasks, matchesView } from '../src/model.js';
test('linear workspace counters agree with existing view filters', () => {
 const today='2026-12-30';
 const withDates=[{id:'1',projectId:'p',due:today},{id:'2',due:'2026-12-31'},{id:'3',completed:true,projectId:'p',due:today},{id:'4',due:'2026-12-29'}];
 const counts=countOpenTasks(withDates,projects,today);
 for(const id of ['p','inbox','today','upcoming','all','calendar','tags'])
   assert.equal(counts[id],withDates.filter(task=>!task.completed&&matchesView(task,id,today)).length);
});
