import { matchesView, priorities } from "./model.js";

export const defaultViewOptions = Object.freeze({
  sort: "default", group: "none", date: "all", priority: "all",
});

export const viewOptionChoices = {
  sort: [
    ["default", "Default"], ["due", "Due date"], ["priority", "Priority"],
    ["title", "Task name"], ["created", "Date created (newest first)"],
  ],
  group: [
    ["none", "None"], ["project", "Project"], ["date", "Due date"], ["priority", "Priority"],
  ],
  date: [
    ["all", "All dates"], ["overdue", "Overdue"], ["today", "Today"],
    ["upcoming", "Upcoming"], ["undated", "No due date"],
  ],
  priority: [
    ["all", "All priorities"], ["high", "High"], ["medium", "Medium"],
    ["low", "Low"], ["none", "No priority"],
  ],
};

export function normalizeViewOptions(value) {
  const safe = { ...defaultViewOptions };
  for (const key of Object.keys(safe)) {
    if (viewOptionChoices[key].some(([option]) => option === value?.[key])) {
      safe[key] = value[key];
    }
  }
  return safe;
}

const dateCategory = (task, today) =>
  !task.due ? "undated" : task.due < today ? "overdue" :
    task.due === today ? "today" : "upcoming";

const compareDue = (a, b) =>
  (a.due || "9999-99-99").localeCompare(b.due || "9999-99-99");
const comparePriority = (a, b) => priorities.indexOf(b.priority) - priorities.indexOf(a.priority);
const compareCreated = (a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
const titleCollator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
const compareTitle = (a, b) => titleCollator.compare(String(a.title || ""), String(b.title || ""));
const compareDefault = (a, b) => compareDue(a, b) || comparePriority(a, b) || compareCreated(a, b);
const comparators = {
  default: compareDefault,
  due: compareDue,
  priority: comparePriority,
  title: compareTitle,
  created: (a, b) => compareCreated(b, a),
};

export function hasViewFilters(options) {
  return options.date !== "all" || options.priority !== "all";
}

// A single active-state indicator avoids expanding the toolbar with filter chips.
export function viewOptionStatus(options, { tagFilter = "", showCompleted = false, board = false } = {}) {
  if (hasViewFilters(options) || tagFilter) return "filtered";
  if (options.sort !== defaultViewOptions.sort || options.group !== defaultViewOptions.group || showCompleted || board) return "customized";
  return "";
}

export function selectViewTasks(tasks, view, today, options = defaultViewOptions) {
  const compare = comparators[options.sort] || compareDefault;
  return tasks.filter(task =>
    matchesView(task, view, today) &&
    (options.date === "all" || dateCategory(task, today) === options.date) &&
    (options.priority === "all" || task.priority === options.priority)
  ).sort((a, b) => Number(a.completed) - Number(b.completed) ||
    compare(a, b) || compareDefault(a, b) || String(a.id).localeCompare(String(b.id)));
}

const dateGroups = [["overdue", "Overdue"], ["today", "Today"], ["upcoming", "Upcoming"], ["undated", "No due date"]];
const priorityGroups = [["high", "High priority"], ["medium", "Medium priority"], ["low", "Low priority"], ["none", "No priority"]];

export function groupViewTasks(tasks, group, projects, today) {
  if (group === "none") return [{ id: "all", name: null, tasks }];
  const specs = group === "date" ? dateGroups : group === "priority" ? priorityGroups :
    [[null, "Inbox"], ...projects.map(project => [project.id, project.name])];
  const groups = new Map(specs.map(([id, name]) => [id, { id, name, tasks: [] }]));
  for (const task of tasks) {
    const key = group === "date" ? dateCategory(task, today) :
      group === "priority" ? task.priority : task.projectId || null;
    const target = groups.get(key) || groups.get(group === "priority" ? "none" : null);
    target?.tasks.push(task);
  }
  return [...groups.values()].filter(group => group.tasks.length);
}

function storageKey(userId, view) {
  return `tasktie:view-options:v1:${userId}:${view}`;
}
export function loadViewOptions(storage, userId, view) {
  try { return normalizeViewOptions(JSON.parse(storage?.getItem(storageKey(userId, view)) || "null")); }
  catch { return { ...defaultViewOptions }; }
}
export function saveViewOptions(storage, userId, view, options) {
  try { storage?.setItem(storageKey(userId, view), JSON.stringify(normalizeViewOptions(options))); }
  catch { /* Preferences remain available for this session if storage is blocked. */ }
}
