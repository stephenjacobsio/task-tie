// The live HTTP/PostgreSQL smoke test supplies actual before/after/reloaded data.
// Use precisely the functions rendered by CalendarView, including its month grid.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {tasksByDate, monthDays} from "../frontend/src/calendar.js";

const {before,after,reloaded,expected}=JSON.parse(readFileSync(0,"utf8"));
const previous=tasksByDate(before);
const next=tasksByDate(after);
const persisted=tasksByDate(reloaded);
for(const [id,expectedDate] of Object.entries(expected)) {
  const original=before.find(task=>task.id===id);
  const result=after.find(task=>task.id===id);
  assert.ok(original && result);
  assert.ok(monthDays(original.due.slice(0,7)).some(day=>day.date===original.due&&day.inMonth));
  assert.equal(previous.get(original.due).filter(task=>task.id===id).length,1);
  assert.equal(result.due,expectedDate);
  assert.equal(result.completed,false);
  assert.equal(result.projectId,original.projectId);
  assert.deepEqual(result.tagIds,original.tagIds);
  assert.equal(result.recurrence,original.recurrence);
  assert.equal(result.title,original.title);
  assert.equal(result.notes,original.notes);
  assert.equal(result.priority,original.priority);
  assert.ok(monthDays(expectedDate.slice(0,7)).some(day=>day.date===expectedDate&&day.inMonth));
  assert.equal(next.get(expectedDate).filter(task=>task.id===id).length,1);
  assert.equal((next.get(original.due)||[]).filter(task=>task.id===id).length,0);
  assert.equal(after.filter(task=>task.id===id).length,1);
  assert.deepEqual(persisted.get(expectedDate).find(task=>task.id===id),result);
}
console.log(`Calendar integration passed (${process.env.TZ}): daily, weekly and monthly tasks moved to next date without duplicates; tags/project preserved after reload.`);
