async function request(path, method = "GET", body) {
  const response = await fetch(`/api${path}`, {
    method,
    ...(body
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!response.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      const data = await response.json();
      message = data.error || data.title || message;
    } catch {
      /* Non-JSON error. */
    }
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}
export const api = {
  workspace: () => request("/workspace"),
  saveTask: (task) =>
    request(`/tasks${task.id ? `/${task.id}` : ""}`, task.id ? "PUT" : "POST", {
      title: task.title,
      notes: task.notes,
      projectId: task.projectId || null,
      due: task.due || null,
      priority: task.priority,
      completed: task.completed,
    }),
  deleteTask: (id) => request(`/tasks/${id}`, "DELETE"),
  clearCompleted: () => request("/tasks/completed", "DELETE"),
  saveProject: (project) =>
    request(
      `/projects${project.id ? `/${project.id}` : ""}`,
      project.id ? "PUT" : "POST",
      { name: project.name, color: project.color },
    ),
  deleteProject: (id) => request(`/projects/${id}`, "DELETE"),
};
