import test from "node:test";
import assert from "node:assert/strict";
import {
  matchesView,
  tasksFor,
  taskDefaults,
  taskEditorDraft,
  describeDate,
  localDate,
} from "../src/model.js";
const today = "2026-12-25";
const tasks = [
  {
    id: "1",
    due: "2026-12-24",
    priority: "low",
    completed: false,
    projectId: null,
    createdAt: "1",
  },
  {
    id: "2",
    due: today,
    priority: "high",
    completed: false,
    projectId: "p",
    createdAt: "2",
  },
  {
    id: "3",
    due: "2026-12-26",
    priority: "none",
    completed: false,
    projectId: "p",
    createdAt: "3",
  },
  {
    id: "4",
    due: null,
    priority: "none",
    completed: false,
    projectId: null,
    createdAt: "4",
  },
  {
    id: "5",
    due: today,
    priority: "none",
    completed: true,
    projectId: null,
    createdAt: "5",
  },
];
test("Today includes overdue and due today but not undated or future", () =>
  assert.deepEqual(
    tasks.filter((t) => matchesView(t, "today", today)).map((t) => t.id),
    ["1", "2", "5"],
  ));
test("Upcoming includes only future dates", () =>
  assert.deepEqual(
    tasksFor(tasks, "upcoming", today).map((t) => t.id),
    ["3"],
  ));
test("Inbox and custom projects are separate", () => {
  assert.deepEqual(
    tasksFor(tasks, "inbox", today).map((t) => t.id),
    ["1", "4", "5"],
  );
  assert.deepEqual(
    tasksFor(tasks, "p", today).map((t) => t.id),
    ["2", "3"],
  );
});
test("Sort puts incomplete before completed with due date then priority", () =>
  assert.deepEqual(
    tasksFor(tasks, "all", today).map((t) => t.id),
    ["1", "2", "3", "4", "5"],
  ));
test("Quick add defaults match selected view without assigning invalid project IDs", () => {
  assert.equal(taskDefaults("today", today).due, today);
  assert.equal(taskDefaults("p", today).projectId, "p");
  assert.equal(taskDefaults("all", today).projectId, "");
});
test("Date helpers use local calendar date and label today", () => {
  assert.equal(localDate(new Date(2026, 11, 25, 23, 50)), today);
  assert.equal(describeDate(today, today), "Today");
});

import { filterByTag } from "../src/model.js";
test("Tag filter includes only assigned tasks, and clears without changing data", () => {
  const tasks = [{id:"a",tagIds:["work","urgent"]},{id:"b",tagIds:["urgent"]},{id:"c"}];
  assert.deepEqual(filterByTag(tasks,"work").map(t=>t.id), ["a"]);
  assert.deepEqual(filterByTag(tasks,"urgent").map(t=>t.id), ["a","b"]);
  assert.deepEqual(filterByTag(tasks,""), tasks);
});

test("Every new task view starts with no tag selections",()=>{
  for(const view of ["inbox","today","upcoming","all","calendar","tags","project-id"]){
    const draft=taskDefaults(view,today);
    assert.deepEqual(draft.tagIds,[],view);
    assert.deepEqual(taskEditorDraft({...draft,tagIds:["work"]}).tagIds,[],view);
  }
  const dated=taskDefaults("calendar",today,"2026-12-31");
  assert.equal(dated.due,"2026-12-31");
  assert.deepEqual(dated.tagIds,[]);
});
test("New editor drafts are independent and existing tasks keep selected tags",()=>{
  const first=taskEditorDraft(taskDefaults("today",today));
  first.tagIds.push("work");
  assert.deepEqual(taskEditorDraft(taskDefaults("today",today)).tagIds,[]);
  const existing={id:"task",tagIds:["work"],recurrence:"weekly",due:today};
  const edit=taskEditorDraft(existing);
  assert.deepEqual(edit.tagIds,["work"]);
  assert.equal(edit.recurrence,"weekly");
  edit.tagIds.push("urgent");
  assert.deepEqual(existing.tagIds,["work"]);
});
