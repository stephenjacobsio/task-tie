import test from 'node:test';
import assert from 'node:assert/strict';
import {projectGroups} from '../src/sectionModel.js';
test('group sectioned and unsectioned tasks without losing legacy tasks',()=>{
 const sections=[{id:'s',name:'Planning',projectId:'p'},{id:'other',name:'Other',projectId:'q'}];
 const tasks=[{id:'1',projectId:'p'},{id:'2',projectId:'p',sectionId:'s'},{id:'3',projectId:'p',sectionId:'deleted'},{id:'4',projectId:'q',sectionId:'other'}];
 assert.deepEqual(projectGroups(tasks,sections,'p').map(g=>[g.name,g.tasks.map(t=>t.id)]),[['No section',['1','3']],['Planning',['2']]]);
});
