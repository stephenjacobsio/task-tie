export function projectGroups(tasks, sections, projectId) {
  const groups = [{ id: null, name: "No section", tasks: [] }];
  const byId = new Map([[null,groups[0]]]);
  for (const section of sections) {
    if (section.projectId !== projectId) continue;
    const group = { id: section.id, name: section.name, section, tasks: [] };
    groups.push(group);
    byId.set(section.id, group);
  }
  for (const task of tasks) {
    if (task.projectId !== projectId) continue;
    (byId.get(task.sectionId || null) || groups[0]).tasks.push(task);
  }
  return groups;
}
