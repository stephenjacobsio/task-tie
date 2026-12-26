// The live HTTP/PostgreSQL smoke test supplies actual before/after/reloaded data.
// Use precisely the functions rendered by CalendarView, including its month grid.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {tasksByDate, monthDays, calendarOccurrencesByDate} from "../frontend/src/calendar.js";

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
  const rangeStart=original.due;
  const rangeEnd=new Date(Date.parse(expectedDate+"T00:00:00Z")+65*86400000).toISOString().slice(0,10);
  const projected=calendarOccurrencesByDate(after,rangeStart,rangeEnd);
  const reloadedProjection=calendarOccurrencesByDate(reloaded,rangeStart,rangeEnd);
  assert.deepEqual(projected,reloadedProjection);
  assert.equal((projected.get(original.due)||[]).some(t=>t.id===id),false);
  assert.equal(projected.get(expectedDate).filter(t=>t.id===id).length,1);
  assert.equal(projected.get(expectedDate).find(t=>t.id===id).projected,false);
  const futureDateList=[...projected].filter(([date,items])=>date>expectedDate&&items.some(t=>t.id===id)).map(([date])=>date).sort();
  assert.ok(futureDateList.length>0);
  const firstFuture=projected.get(futureDateList[0]).find(t=>t.id===id);
  assert.equal(firstFuture.projected,true);
  assert.equal(firstFuture.due,expectedDate);
  assert.equal(firstFuture.occurrenceDate,futureDateList[0]);
  assert.deepEqual(firstFuture.tagIds,result.tagIds);
  assert.equal(firstFuture.projectId,result.projectId);
  if(result.recurrence!=="monthly"){
    const step=result.recurrence==="daily"?1:7;
    for(let index=0;index<futureDateList.length;index++){
      assert.equal(Date.parse(futureDateList[index]+"T00:00:00Z")-Date.parse(expectedDate+"T00:00:00Z"),(index+1)*step*86400000);
    }
    assert.equal(futureDateList.length,Math.floor(65/step));
  }else{
    const [year,month,day]=expectedDate.split("-").map(Number);
    const monthEnd=new Date(Date.UTC(year,month+1,0)).getUTCDate();
    const expectedFuture=new Date(Date.UTC(year,month,Math.min(day,monthEnd))).toISOString().slice(0,10);
    assert.equal(futureDateList[0],expectedFuture);
  }
}
console.log(`Calendar integration passed (${process.env.TZ}): daily, weekly and monthly tasks moved to next date without duplicates; future projected repeats visible, tags/project preserved after reload.`);
