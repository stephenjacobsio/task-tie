import test from "node:test";
import assert from "node:assert/strict";
import { currentMonth, moveMonth, monthDays, tasksByDate } from "../src/calendar.js";
import { taskDefaults, matchesView } from "../src/model.js";

test("Month navigation crosses year boundaries", () => {
  assert.equal(moveMonth("2026-12", 1), "2027-01");
  assert.equal(moveMonth("2026-01", -1), "2025-12");
  assert.equal(currentMonth(new Date(2026, 11, 31, 23, 59)), "2026-12");
});

test("Six-week month grid starts on Sunday and contains all dates without duplicates", () => {
  const days = monthDays("2026-12");
  assert.equal(days.length, 42);
  assert.equal(days[0].date, "2026-11-29");
  assert.equal(days.at(-1).date, "2027-01-09");
  assert.equal(days.filter(day => day.inMonth).length, 31);
  assert.equal(new Set(days.map(d => d.date)).size, 42);
});

test("Leap and non-leap February use the correct number of dates", () => {
  assert.equal(monthDays("2028-02").filter(day => day.inMonth).length, 29);
  assert.equal(monthDays("2027-02").filter(day => day.inMonth).length, 28);
});

test("Calendar groups only dated tasks across projects with open/high-priority before completed", () => {
  const done={id:"done",due:"2026-12-25",completed:true,priority:"high",createdAt:"1"};
  const low={id:"low",due:"2026-12-25",completed:false,priority:"low",createdAt:"2"};
  const high={id:"high",due:"2026-12-25",completed:false,priority:"high",projectId:"p",createdAt:"3"};
  const undated={id:"none",due:null};
  const other={id:"other",due:"2027-01-02"};
  const grouped=tasksByDate([done,low,high,undated,other]);
  assert.deepEqual(grouped.get("2026-12-25").map(t=>t.id), ["high","low","done"]);
  assert.deepEqual(grouped.get("2027-01-02").map(t=>t.id),["other"]);
  assert.equal(grouped.has(null),false);
});

test("Calendar view includes dated tasks and add defaults to Inbox, not a fake project", () => {
  assert.equal(matchesView({due:"2026-12-25"},"calendar","2026-12-25"),true);
  assert.equal(matchesView({due:null},"calendar","2026-12-25"),false);
  const defaults=taskDefaults("calendar","2026-12-25");
  assert.equal(defaults.due,"2026-12-25");
  assert.equal(defaults.projectId, "");
});

import {calendarOccurrencesByDate, occurrenceDates} from "../src/calendar.js";
const repeating=(id,due,recurrence)=>({id,due,recurrence,completed:false,priority:"none",createdAt:"1",tagIds:["work"],projectId:"p"});

test("Daily repeats appear every visible day starting at the actual due date",()=>{
  const task=repeating("d","2026-12-29","daily");
  const days=monthDays("2026-12");
  const grouped=calendarOccurrencesByDate([task],days[0].date,days.at(-1).date);
  for(const day of days) {
    const values=grouped.get(day.date)||[];
    assert.equal(values.length,day.date>=task.due?1:0,day.date);
    if(values.length) {
      assert.equal(values[0].projected,day.date!==task.due);
      assert.equal(values[0].due,task.due);
      assert.equal(values[0].occurrenceDate,day.date);
    }
  }
  assert.deepEqual(task,repeating("d","2026-12-29","daily"));
});

test("Weekly projections maintain the weekday across months and daylight saving",()=>{
  const task=repeating("w","2027-02-28","weekly");
  assert.deepEqual(occurrenceDates(task,"2027-03-01","2027-04-06"),[
    "2027-03-07","2027-03-14","2027-03-21","2027-03-28","2027-04-04"
  ]);
});

test("Monthly projections match successive month-end clamping including leap years",()=>{
  assert.deepEqual(occurrenceDates(repeating("m","2027-01-31","monthly"),"2027-01-01","2027-04-30"),[
    "2027-01-31","2027-02-28","2027-03-28","2027-04-28"
  ]);
  assert.deepEqual(occurrenceDates(repeating("m","2028-01-31","monthly"),"2028-02-01","2028-04-30"),[
    "2028-02-29","2028-03-29","2028-04-29"
  ]);
  assert.deepEqual(occurrenceDates(repeating("m","2027-01-15","monthly"),"2027-03-01","2027-04-30"),["2027-03-15","2027-04-15"]);
});

test("Very overdue repeat series jump into the grid without generating old records",()=>{
  const daily=repeating("old","1900-01-01","daily");
  assert.equal(occurrenceDates(daily,"2026-12-01","2026-12-31").length,31);
  const monthly=repeating("oldm","1900-01-31","monthly");
  assert.deepEqual(occurrenceDates(monthly,"2026-12-01","2027-01-31"),["2026-12-28","2027-01-28"]);
});

test("Only actual occurrence is completable; advancing moves the next real date and retains forecasts",()=>{
  const task=repeating("r","2026-12-25","daily");
  const ordinary={...repeating("n","2026-12-25","none"),completed:true};
  const completedRepeat={...repeating("c","2026-12-25","daily"),completed:true};
  const first=calendarOccurrencesByDate([task,ordinary,completedRepeat],"2026-12-25","2026-12-28");
  assert.equal(first.get("2026-12-25").find(t=>t.id==="r").projected,false);
  assert.deepEqual(first.get("2026-12-26").map(t=>[t.id,t.projected]),[["r",true]]);
  const next=calendarOccurrencesByDate([{...task,due:"2026-12-26"},ordinary,completedRepeat],"2026-12-25","2026-12-28");
  assert.equal(next.get("2026-12-25").some(t=>t.id==="r"),false);
  assert.equal(next.get("2026-12-26")[0].projected,false);
  assert.equal(next.get("2026-12-27")[0].projected,true);
  assert.equal(next.get("2026-12-27")[0].projectId,"p");
  assert.deepEqual(next.get("2026-12-27")[0].tagIds,["work"]);
});
