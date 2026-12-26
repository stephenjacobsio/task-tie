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
