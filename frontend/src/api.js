let csrfToken = null;

async function request(path, method = "GET", body) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (!["GET", "HEAD", "OPTIONS"].includes(method) && csrfToken) headers["X-CSRF-TOKEN"] = csrfToken;
  let response;
  try { response = await fetch(`/api${path}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
    credentials: "same-origin",
  }); } catch { throw new Error("Could not reach TaskTie. Check your connection and try again."); }
  if (!response.ok) {
    let message = response.status === 429 ? "Too many sign-in attempts. Try again in a few minutes." : "Something went wrong. Please try again.";
    let code;
    try {
      const data = await response.json();
      message = data.error || data.title || message;
      code = data.code;
    } catch {
      /* Non-JSON error. */
    }
    const error = new Error(message);
    error.status = response.status;
    error.code = code;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}
async function authenticate(path, credentials) {
  try {
    return await request(path, "POST", credentials);
  } catch (error) {
    if (error.code !== "csrf_invalid") throw error;
    // The server rejected the request before invoking an auth handler.
    // Refresh the anti-forgery cookie/token and retry that auth request once.
    const session = await request("/auth/session");
    csrfToken = session.csrfToken;
    return request(path, "POST", credentials);
  }
}

export const api = {
  session: async () => {
    const session = await request("/auth/session");
    csrfToken = session.csrfToken;
    return session;
  },
  login: (credentials) => authenticate("/auth/login", credentials),
  register: (credentials) => authenticate("/auth/register", credentials),
  verifyFactor: credentials => authenticate("/auth/mfa/verify", credentials),
  cancelFactor: () => authenticate("/auth/mfa/cancel", {}),
  mfaStatus: () => request("/auth/mfa/status"),
  mfaSetup: credentials => authenticate("/auth/mfa/setup", credentials),
  mfaEnable: async credentials => {
    const result = await authenticate("/auth/mfa/enable", credentials);
    // The result contains one-time codes; never discard them if refreshing the token fails.
    await api.session().catch(() => {});
    return result;
  },
  mfaDisable: async credentials => {
    const result = await authenticate("/auth/mfa/disable", credentials);
    await api.session().catch(() => {});
    return result;
  },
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
      sectionId: task.sectionId || null,
      due: task.due || null,
      priority: task.priority,
      completed: task.completed,
      tagIds: task.tagIds || [],
      recurrence: task.recurrence || "none",
    }),
  completeRecurring: (task, today) => request(`/tasks/${task.id}/complete`, "POST", { expectedDue: task.due, today }),
  saveTag: (tag) => request(`/tags${tag.id ? `/${tag.id}` : ""}`, tag.id ? "PUT" : "POST", {name: tag.name}),
  deleteTag: (id) => request(`/tags/${id}`, "DELETE"),
  deleteTask: (id) => request(`/tasks/${id}`, "DELETE"),
  clearCompleted: () => request("/tasks/completed", "DELETE"),
  saveProject: (project) =>
    request(
      `/projects${project.id ? `/${project.id}` : ""}`,
      project.id ? "PUT" : "POST",
      { name: project.name, color: project.color },
    ),
  saveSection: section => request(`/sections${section.id ? `/${section.id}` : ""}`, section.id ? "PUT" : "POST", {name: section.name, projectId: section.projectId}),
  deleteSection: id => request(`/sections/${id}`, "DELETE"),
  setProjectFavorite: (id, isFavorite) => request(`/projects/${id}/favorite`, "PUT", { isFavorite }),
  setTagFavorite: (id, isFavorite) => request(`/tags/${id}/favorite`, "PUT", { isFavorite }),
  deleteProject: (id) => request(`/projects/${id}`, "DELETE"),
};
