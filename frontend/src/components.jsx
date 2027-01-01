import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./icons.jsx";
import { FavoriteNav, ProjectNavRow } from "./Favorites.jsx";
import { TagPicker } from "./TagPicker.jsx";
import { tagHue } from "./tagSelection.js";
import { colors, describeDate, priorities, recurrences, taskEditorDraft } from "./model.js";

export const views = [
  {
    id: "inbox",
    name: "Inbox",
    icon: "inbox",
    description: "A place to capture new tasks and sort them later.",
  },
  {
    id: "today",
    name: "Today",
    icon: "today",
    description: "A clear view of what needs your attention today.",
  },
  {
    id: "upcoming",
    name: "Upcoming",
    icon: "upcoming",
    description: "Plan ahead without losing sight of what matters.",
  },
  {
    id: "all",
    name: "All tasks",
    icon: "all",
    description: "Everything you are working on, in one place.",
  },
  {
    id: "calendar",
    name: "Calendar",
    icon: "calendar",
    description: "See your scheduled tasks and plan your month.",
  },
  {id: "tags", name: "Tags", icon: "tag", description: "Create and manage labels for your tasks."},
];
export function Sidebar({
  view,
  projects,
  tags,
  tasks,
  tagFilter,
  onViewTag,
  onFavorite,
  favoritePending,
  counts,
  select,
  onNewTask,
  onNewProject,
  onHelp,
  mobileOpen,
  onClose,
}) {
  return (
    <>
      <aside
        className={`sidebar${mobileOpen ? " open" : ""}`}
        id="sidebar"
        aria-label="Task navigation"
      >
        <div className="brand">
          <span className="brand-mark">
            <Icon name="logo" size={25} />
          </span>
          <div>
            <strong>TaskTie</strong>
            <small>Make room for what matters.</small>
          </div>
        </div>
        <button className="primary sidebar-add" onClick={onNewTask}>
          <Icon name="plus" /> Add task <kbd>N</kbd>
        </button>
        <nav aria-label="Views">
          {views.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${view === item.id ? "active" : ""}`}
              aria-current={view === item.id ? "page" : undefined}
              onClick={() => select(item.id)}
            >
              <Icon name={item.icon} />
              <span>{item.name}</span>
              <span className="nav-count">{counts[item.id] || ""}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-collections">
        <FavoriteNav projects={projects} tags={tags} tasks={tasks} view={view} tagFilter={tagFilter} counts={counts} select={select} onViewTag={onViewTag} onToggle={onFavorite} pending={favoritePending}/>
        <div className="projects-heading">
          <span>MY PROJECTS</span>
          <button
            className="icon-button"
            onClick={onNewProject}
            title="Add project"
            aria-label="Add project"
          >
            <Icon name="plus" />
          </button>
        </div>
        <nav className="project-list" aria-label="Projects">
          {projects.length ? (
            projects.map((item) => (
              <ProjectNavRow key={item.id} project={item} active={view === item.id}
                count={counts[item.id]} select={select} onToggle={onFavorite} pending={favoritePending}/>
            ))
          ) : (
            <p className="sidebar-hint">
              Create a project to organize related tasks.
            </p>
          )}
        </nav>
        </div>
        <div className="sidebar-footer">
          <span className="local-dot" />
          <span>Private workspace</span>
          <button
            className="icon-button"
            onClick={onHelp}
            title="About TaskTie"
            aria-label="About TaskTie"
          >
            ?
          </button>
        </div>
      </aside>
      {mobileOpen && (
        <button
          className="mobile-backdrop"
          aria-label="Close navigation"
          onClick={onClose}
        />
      )}
    </>
  );
}
export function TaskRow({
  task,
  tags = [],
  project,
  showProject,
  today,
  onToggle,
  onEdit,
  busy,
  dragHandlers,
}) {
  const displayDue = task.occurrenceDate || task.due;
  const overdue = displayDue && displayDue < today && !task.completed && !task.projected;
  return (
    <li className={`task-row${task.completed ? " completed" : ""}`} {...dragHandlers}>
      <button
        className={`completion ${task.completed ? "checked" : ""}`}
        aria-label={task.projected ? `Projected repeat of ${task.title}; complete the current occurrence first` : `${task.completed ? "Reopen" : "Complete"} ${task.title}`}
        aria-pressed={task.completed}
        disabled={busy || task.projected}
        title={task.projected ? "Future occurrence — complete the current occurrence first" : undefined}
        onClick={() => !task.projected && onToggle(task)}
      >
        {task.completed && <Icon name="check" size={15} />}
      </button>
      <button
        className="task-main"
        onClick={() => onEdit(task)}
        disabled={busy}
      >
        <span className="task-name">{task.title}</span>
        {task.notes && <small className="task-notes">{task.notes}</small>}
        <span className="task-meta">
          {displayDue && (
            <span className={`due ${overdue ? "overdue" : ""}`}>
              <Icon name="today" size={14} />
              {overdue ? "Overdue · " : ""}
              {describeDate(displayDue, today)}
            </span>
          )}
          {showProject && (
            <span className="task-project">
              <span
                className="mini-dot"
                style={{
                  background: project ? colors[project.color] : "#8b98aa",
                }}
              />
              {project?.name || "Inbox"}
            </span>
          )}
          {task.recurrence && task.recurrence !== "none" && <span className="task-repeat"><Icon name="repeat" size={14}/>{task.recurrence}</span>}
          {task.projected && <span className="projected-label">Projected repeat</span>}
          {tags.filter(tag => (task.tagIds || []).includes(tag.id)).map(tag => <span className="tag-chip" style={{"--tag-hue":tagHue(tag.id)}} key={tag.id}><Icon name="tag" size={12}/>{tag.name}</span>)}
          {task.priority !== "none" && (
            <span className={`priority ${task.priority}`}>
              <Icon name="flag" size={14} />
              {task.priority}
            </span>
          )}
        </span>
      </button>
      <button
        className="icon-button row-action"
        onClick={() => onEdit(task)}
        aria-label={`Edit ${task.title}`}
        title="Edit task"
        disabled={busy}
      >
        <Icon name="more" />
      </button>
    </li>
  );
}
export function Modal({ title, onClose, children, compact = false, canClose = true }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal${compact ? " compact" : ""}`}
      onCancel={(e) => {
        e.preventDefault();
        if (canClose) onClose();
      }}
      onClick={(e) => {
        if (canClose && e.target === ref.current) onClose();
      }}
      aria-labelledby="modal-title"
    >
      <div className="modal-content">
        <header className="dialog-head">
          <h2 id="modal-title">{title}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close dialog"
            onClick={onClose}
            disabled={!canClose}
          >
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function TaskEditor({ initial, projects, sections = [], tags = [], onClose, onSave, onDelete }) {
  const [draft, setDraft] = useState(() => taskEditorDraft(initial));
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const field = (name, value) =>
    setDraft((prev) => ({ ...prev, [name]: value }));
  const save = async (e) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      setError("Enter a task name.");
      return;
    }
    if (draft.recurrence !== "none" && !draft.due) { setError("A repeating task needs a due date."); return; }
    setPending(true);
    try {
      await onSave({...draft, completed: draft.recurrence === "none" ? draft.completed : false});
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setPending(false);
    }
  };
  const remove = async () => {
    setPending(true);
    try {
      await onDelete(draft.id);
      onClose();
    } catch (e) {
      setError(e.message);
      setConfirm(false);
    } finally {
      setPending(false);
    }
  };
  return (
    <Modal
      title={confirm ? "Delete task?" : draft.id ? "Edit task" : "Add task"}
      onClose={() => !pending && onClose()}
    >
      {confirm ? (
        <>
          <p className="dialog-copy">
            “{draft.title}” will be permanently deleted.
          </p>
          <p role="alert" className="form-error">
            {error}
          </p>
          <div className="dialog-footer">
            <button
              className="secondary"
              disabled={pending}
              onClick={() => setConfirm(false)}
            >
              Cancel
            </button>
            <button className="danger" disabled={pending} onClick={remove}>
              Delete task
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={save}>
          <label htmlFor="task-title">Task name</label>
          <input
            id="task-title"
            autoFocus
            required
            maxLength={180}
            value={draft.title}
            onChange={(e) => field("title", e.target.value)}
            placeholder="What needs to get done?"
          />
          <label htmlFor="task-notes">
            Notes <small>(optional)</small>
          </label>
          <textarea
            id="task-notes"
            rows="3"
            maxLength={1200}
            value={draft.notes}
            onChange={(e) => field("notes", e.target.value)}
            placeholder="Add a little context…"
          />
          <div className="form-grid">
            <div>
              <label htmlFor="task-date">Due date</label>
              <input
                type="date"
                id="task-date"
                value={draft.due}
                onChange={(e) => field("due", e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="task-priority">Priority</label>
              <select
                id="task-priority"
                value={draft.priority}
                onChange={(e) => field("priority", e.target.value)}
              >
                {priorities.map((p) => (
                  <option key={p} value={p}>
                    {p === "none"
                      ? "No priority"
                      : p[0].toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <label htmlFor="task-project">Project</label>
          <select
            id="task-project"
            value={draft.projectId}
            onChange={(e) => setDraft(prev => ({ ...prev, projectId: e.target.value, sectionId: "" }))}
          >
            <option value="">Inbox</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {draft.projectId && sections.some(s => s.projectId === draft.projectId) && <>
            <label htmlFor="task-section">Section</label>
            <select id="task-section" value={draft.sectionId || ""} onChange={e => field("sectionId",e.target.value)}>
              <option value="">No section</option>
              {sections.filter(s => s.projectId === draft.projectId).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </>}
          <label htmlFor="task-recurrence">Repeat</label>
          <select id="task-recurrence" value={draft.recurrence} onChange={e=>field("recurrence",e.target.value)}>
            {recurrences.map(value=><option key={value} value={value}>{value === "none" ? "Does not repeat" : value[0].toUpperCase()+value.slice(1)}</option>)}
          </select>
          {draft.recurrence !== "none" && <small className="form-hint">Completing this task will advance its due date.</small>}
          <TagPicker tags={tags} selectedIds={draft.tagIds} onChange={ids=>field("tagIds",ids)}/>
          <p className="form-error" role="alert">
            {error}
          </p>
          <div className="dialog-footer">
            {draft.id && (
              <button
                type="button"
                className="danger-text"
                onClick={() => setConfirm(true)}
                disabled={pending}
              >
                Delete task
              </button>
            )}
            <span className="spacer" />
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className="secondary"
            >
              Cancel
            </button>
            <button type="submit" className="primary" disabled={pending}>
              {pending ? "Saving…" : draft.id ? "Save changes" : "Add task"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
export function ProjectEditor({ initial, onClose, onSave, onDelete }) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setPending(true);
    try {
      await onSave(draft);
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setPending(false);
    }
  };
  const remove = async () => {
    setPending(true);
    try {
      await onDelete(draft.id);
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setPending(false);
    }
  };
  return (
    <Modal
      title={
        confirm ? "Delete project?" : draft.id ? "Edit project" : "New project"
      }
      onClose={() => !pending && onClose()}
    >
      {confirm ? (
        <>
          <p className="dialog-copy">
            Tasks in “{draft.name}” will be moved to Inbox. No tasks will be
            deleted.
          </p>
          <p className="form-error" role="alert">
            {error}
          </p>
          <div className="dialog-footer">
            <button
              className="secondary"
              disabled={pending}
              onClick={() => setConfirm(false)}
            >
              Cancel
            </button>
            <button className="danger" disabled={pending} onClick={remove}>
              Delete project
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={save}>
          <label htmlFor="project-name">Project name</label>
          <input
            id="project-name"
            autoFocus
            required
            maxLength={50}
            value={draft.name}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, name: e.target.value }))
            }
            placeholder="e.g. Weekend plans"
          />
          <fieldset>
            <legend>Color</legend>
            <div className="colors">
              {Object.entries(colors).map(([key, color]) => (
                <label key={key} className="color-choice" title={key}>
                  <input
                    type="radio"
                    name="color"
                    value={key}
                    checked={draft.color === key}
                    onChange={() =>
                      setDraft((prev) => ({ ...prev, color: key }))
                    }
                  />
                  <span style={{ background: color }} aria-hidden="true">
                    {draft.color === key && <Icon name="check" size={15} />}
                  </span>
                  <span className="sr-only">{key}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="form-error" role="alert">
            {error}
          </p>
          <div className="dialog-footer">
            {draft.id && (
              <button
                type="button"
                className="danger-text"
                disabled={pending}
                onClick={() => setConfirm(true)}
              >
                Delete project
              </button>
            )}
            <span className="spacer" />
            <button
              type="button"
              className="secondary"
              onClick={onClose}
              disabled={pending}
            >
              Cancel
            </button>
            <button className="primary" type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save project"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
export function ClearCompletedDialog({ count, onClose, onClear }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function confirm() {
    setPending(true);
    setError("");
    try {
      await onClear();
      onClose();
    } catch (error) {
      setError(error.message || "Unable to clear completed tasks.");
      setPending(false);
    }
  }
  return (
    <Modal title="Clear all completed tasks?" onClose={() => !pending && onClose()} compact>
      <p className="dialog-copy">
        Permanently delete {count === 1 ? "the 1 completed task" : `all ${count} completed tasks`} across your entire workspace, including Inbox and every project. Tasks hidden by the current view are included.
      </p>
      <p className="dialog-copy">Incomplete tasks and projects will stay unchanged. This cannot be undone.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-footer">
        <button className="secondary" type="button" disabled={pending} onClick={onClose}>Cancel</button>
        <button className="danger" type="button" disabled={pending} onClick={confirm}>
          {pending ? "Clearing…" : "Clear all completed"}
        </button>
      </div>
    </Modal>
  );
}

export function Help({ onClose }) {
  return (
    <Modal title="Your tasks, your workspace" onClose={onClose} compact>
      <p className="dialog-copy">
        TaskTie is a simple task manager. Your private account’s tasks live in the PostgreSQL database you run. No external services or tracking are included.
      </p>
      <div className="dialog-footer">
        <button className="primary" onClick={onClose}>
          Got it
        </button>
      </div>
    </Modal>
  );
}
