export const recurrences = ["none", "daily", "weekly", "monthly"];
export const priorities = ["none", "low", "medium", "high"];
export const colors = {
  blue: "#4774d6",
  purple: "#926cc7",
  green: "#32977f",
  orange: "#d78337",
  pink: "#ce6380",
};
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function matchesView(task, view, today = localDate()) {
  if (view === "all") return true;
  if (view === "calendar") return !!task.due;
  if (view === "today") return !!task.due && task.due <= today;
  if (view === "upcoming") return !!task.due && task.due > today;
  if (view === "inbox") return !task.projectId;
  return task.projectId === view;
}
export function countOpenTasks(tasks, projects, today = localDate()) {
  const counts = Object.fromEntries(["inbox", "today", "upcoming", "all", "calendar", "tags", ...projects.map(project => project.id)].map(id => [id, 0]));
  for (const task of tasks) {
    if (task.completed) continue;
    counts.all += 1;
    if (!task.projectId) counts.inbox += 1;
    else if (Object.hasOwn(counts, task.projectId)) counts[task.projectId] += 1;
    if (task.due) {
      counts.calendar += 1;
      counts[task.due <= today ? "today" : "upcoming"] += 1;
    }
  }
  return counts;
}
export function filterByTag(tasks, tagId) {
  return tagId ? tasks.filter(t => (t.tagIds || []).includes(tagId)) : tasks;
}
export function tasksFor(tasks, view, today = localDate()) {
  return tasks
    .filter((t) => matchesView(t, view, today))
    .sort(
      (a, b) =>
        Number(a.completed) - Number(b.completed) ||
        (a.due || "9999-99-99").localeCompare(b.due || "9999-99-99") ||
        priorities.indexOf(b.priority) - priorities.indexOf(a.priority) ||
        String(a.createdAt).localeCompare(String(b.createdAt)),
    );
}
export function taskDefaults(view, today = localDate(), due = undefined) {
  return {
    title: "",
    notes: "",
    due: due ?? (["today", "calendar"].includes(view) ? today : ""),
    projectId: ["all", "inbox", "today", "upcoming", "calendar", "tags"].includes(view) ? "" : view,
    priority: "none",
    completed: false,
    tagIds: [],
    recurrence: "none",
  };
}
export function describeDate(date, today = localDate()) {
  if (!date) return "";
  if (date === today) return "Today";
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(date.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}),
  });
}

export function taskEditorDraft(initial) {
  return {
    ...initial,
    projectId: initial.projectId || "",
    due: initial.due || "",
    notes: initial.notes || "",
    // New tasks never inherit a filter or previously opened task's tags.
    // Existing tasks retain their persisted associations.
    tagIds: initial.id ? [...(initial.tagIds || [])] : [],
    recurrence: initial.recurrence || "none",
  };
}
