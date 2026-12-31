import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultViewOptions, groupViewTasks, hasViewFilters, normalizeViewOptions, selectViewTasks, loadViewOptions, saveViewOptions,
} from "../src/viewOptions.js";

const today = "2026-12-30";
const tasks = [
  { id: "a", title: "Task 10", due: "2026-12-29", priority: "low", createdAt: "1", projectId: "p", completed: false },
  { id: "b", title: "Task 2", due: today, priority: "high", createdAt: "2", projectId: "p", completed: false },
  { id: "c", title: "Another task", due: null, priority: "none", createdAt: "3", projectId: null, completed: false },
  { id: "d", title: "Upcoming task", due: "2027-01-01", priority: "medium", createdAt: "4", projectId: null, completed: false },
  { id: "e", title: "Completed", due: "2026-12-28", priority: "high", createdAt: "5", projectId: "p", completed: true },
];
const options = overrides => ({ ...defaultViewOptions, ...overrides });
const ids = array => array.map(task => task.id);

test("Default options respect the existing sort and predefined views", () => {
  assert.deepEqual(ids(selectViewTasks(tasks, "all", today)), ["a", "b", "d", "c", "e"]);
  assert.deepEqual(ids(selectViewTasks(tasks, "today", today)), ["a", "b", "e"]);
  assert.deepEqual(ids(selectViewTasks(tasks, "p", today)), ["a", "b", "e"]);
});
test("Alternate sorts are deterministic, preserve completed-last and don't mutate the input", () => {
  assert.deepEqual(ids(selectViewTasks(tasks, "all", today, options({ sort:"priority" }))), ["b","d","a","c","e"]);
  assert.deepEqual(ids(selectViewTasks(tasks, "all", today, options({ sort:"created" }))), ["d","c","b","a","e"]);
  assert.deepEqual(ids(selectViewTasks(tasks, "all", today, options({ sort:"title" }))), ["c","b","a","d","e"]);
  assert.deepEqual(ids(tasks), ["a","b","c","d","e"]);
});
test("Date and priority filters intersect with a view", () => {
  assert.deepEqual(ids(selectViewTasks(tasks, "all", today, options({ date:"undated" }))), ["c"]);
  assert.deepEqual(ids(selectViewTasks(tasks, "all", today, options({ priority:"high", date:"today" }))), ["b"]);
  assert.deepEqual(ids(selectViewTasks(tasks, "today", today, options({ date:"upcoming" }))), []);
  assert.deepEqual(ids(selectViewTasks(tasks, "p", today, options({ priority:"low" }))), ["a"]);
  assert.equal(hasViewFilters(defaultViewOptions), false);
  assert.equal(hasViewFilters(options({ sort:"title", group:"project" })), false);
  assert.equal(hasViewFilters(options({ date:"today" })), true);
});
test("Grouping assigns each task once and uses stable group order", () => {
  const sorted = selectViewTasks(tasks, "all", today);
  const projects = [{id:"p", name:"Project"}];
  const projectGroups = groupViewTasks(sorted, "project", projects, today);
  assert.deepEqual(projectGroups.map(g => [g.name, ids(g.tasks)]), [["Inbox", ["d","c"]], ["Project",["a","b","e"]]]);
  const priorityGroups = groupViewTasks(sorted, "priority", projects, today);
  assert.deepEqual(priorityGroups.map(g => [g.name, ids(g.tasks)]), [["High priority",["b","e"]],["Medium priority",["d"]],["Low priority",["a"]],["No priority",["c"]]]);
  assert.deepEqual(groupViewTasks(sorted, "date", projects, today).map(g => g.name), ["Overdue","Today","Upcoming","No due date"]);
  assert.ok(groupViewTasks(sorted, "none", projects, today)[0].tasks === sorted);
});
test("Options are validated and saved independently for each user and view", () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key,value) => data.set(key,value) };
  const selected = options({sort:"title", group:"priority", date:"today"});
  saveViewOptions(storage, "first", "inbox", selected);
  assert.deepEqual(loadViewOptions(storage, "first", "inbox"), selected);
  assert.deepEqual(loadViewOptions(storage, "first", "today"), defaultViewOptions);
  assert.deepEqual(loadViewOptions(storage, "second", "inbox"), defaultViewOptions);
  assert.deepEqual(normalizeViewOptions({sort:"unknown", group:"project", date:null}), options({group:"project"}));
  const brokenStorage = {getItem(){throw Error("blocked")},setItem(){throw Error("blocked")}};
  assert.deepEqual(loadViewOptions(brokenStorage,"first","inbox"),defaultViewOptions);
  assert.doesNotThrow(()=>saveViewOptions(brokenStorage,"first","inbox",selected));
});

import { viewOptionStatus } from "../src/viewOptions.js";
test("View indicators distinguish filters from presentation-only settings", () => {
  assert.equal(viewOptionStatus(defaultViewOptions), "");
  assert.equal(viewOptionStatus(options({sort:"title"})), "customized");
  assert.equal(viewOptionStatus(defaultViewOptions, {showCompleted:true}), "customized");
  assert.equal(viewOptionStatus(defaultViewOptions, {board:true}), "customized");
  assert.equal(viewOptionStatus(defaultViewOptions, {tagFilter:"tag-id"}), "filtered");
  assert.equal(viewOptionStatus(options({date:"today"}), {board:true}), "filtered");
  assert.equal(viewOptionStatus(options({priority:"high"})), "filtered");
});
