const normalize = (value) => String(value ?? "").normalize("NFKC").toLocaleLowerCase().trim();

export function buildSearchIndex(tasks, projects, tags) {
  const projectsById = new Map(projects.map(project => [project.id, project]));
  const tagsById = new Map(tags.map(tag => [tag.id, tag.name]));
  return [
    ...projects.map(project => ({
      type: "project", id: project.id, title: project.name,
      titleKey: normalize(project.name), text: normalize(project.name), item: project,
      detail: "Project",
    })),
    ...tasks.map(task => {
      const project = projectsById.get(task.projectId);
      const tagNames = (task.tagIds || []).map(id => tagsById.get(id)).filter(Boolean);
      const projectName = project?.name || "Inbox";
      const titleKey = normalize(task.title);
      return {
        type: "task", id: task.id, title: task.title,
        titleKey, text: normalize([task.title, task.notes, projectName, task.due, task.priority, ...tagNames].join(" ")),
        item: task, detail: [projectName, task.completed ? "Completed" : task.due, ...tagNames].filter(Boolean).join(" · "),
      };
    }),
  ];
}

export function searchWorkspace(index, query, limit = 50) {
  const value = normalize(query);
  if (!value) return { results: [], total: 0 };
  const terms = value.split(/\s+/);
  const buckets = [[], [], [], []];
  let total = 0;
  for (const entry of index) {
    if (!terms.every(term => entry.text.includes(term))) continue;
    total += 1;
    const score = entry.titleKey === value ? 0 : entry.titleKey.startsWith(value) ? 1 : entry.titleKey.includes(value) ? 2 : 3;
    if (buckets[score].length < limit) buckets[score].push(entry);
  }
  return { results: buckets.flat().slice(0, limit), total };
}
