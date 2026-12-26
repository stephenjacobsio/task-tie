let csrfToken = null;

async function request(path, method = "GET", body) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (!["GET", "HEAD", "OPTIONS"].includes(method) && csrfToken) headers["X-CSRF-TOKEN"] = csrfToken;
  const response = await fetch(`/api${path}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
    credentials: "same-origin",
  });
  if (!response.ok) {
    let message = response.status === 429 ? "Too many sign-in attempts. Try again in a few minutes." : "Something went wrong. Please try again.";
    try {
      const data = await response.json();
      message = data.error || data.title || message;
    } catch {
      /* Non-JSON error. */
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}
export const api = {
  session: async () => {
    const session = await request("/auth/session");
    csrfToken = session.csrfToken;
    return session;
  },
  login: (credentials) => request("/auth/login", "POST", credentials),
  register: (credentials) => request("/auth/register", "POST", credentials),
  logout: async () => {
    await request("/auth/logout", "POST");
    csrfToken = null;
  },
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
