import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Sidebar,
  TaskRow,
  TaskEditor,
  ProjectEditor,
  ClearCompletedDialog,
  Help,
  views,
} from "./components.jsx";
import { Icon } from "./icons.jsx";
import { SearchDialog } from "./SearchDialog.jsx";
import { QuickCapture } from "./QuickCapture.jsx";
import { SectionEditor, ProjectSections } from "./ProjectSections.jsx";
import { CalendarView } from "./CalendarView.jsx";
import { TagManager, TagFilter } from "./Tags.jsx";
import { countOpenTasks, filterByTag, localDate, taskDefaults } from "./model.js";
import { useWorkspace } from "./useWorkspace.js";
import { ViewOptions } from "./ViewOptions.jsx";
import { useViewOptions } from "./useViewOptions.js";
import { groupViewTasks, hasViewFilters, selectViewTasks } from "./viewOptions.js";
import { useTheme } from "./useTheme.js";
import { useSession } from "./useSession.js";
import { AuthScreen } from "./AuthScreen.jsx";
import { ThemeToggle, AccountMenu } from "./AccountControls.jsx";
import "./styles.css";

function App() {
  const { theme, toggleTheme } = useTheme();
  const session = useSession();
  if (session.loading || !session.user || session.error) return <AuthScreen theme={theme} toggleTheme={toggleTheme} session={session}/>;
  return <Workspace key={session.user.id} theme={theme} toggleTheme={toggleTheme} user={session.user} onSignOut={session.signOut} refreshSession={session.refresh}/>;
}

function Workspace({ theme, toggleTheme, user, onSignOut, refreshSession }) {
  const workspace = useWorkspace(refreshSession);
  const { data, loading, error } = workspace;
  const { tasks, projects, tags = [], sections = [] } = data;
  const [favoritePending, setFavoritePending] = useState(false);
  const [view, setView] = useState("today"),
    [showCompleted, setShowCompleted] = useState(false),
    [modal, setModal] = useState(null),
    [toast, setToast] = useState(""),
    [mobileOpen, setMobileOpen] = useState(false),
    [busy, setBusy] = useState(null),
    [today, setToday] = useState(localDate),
    [tagFilter, setTagFilter] = useState(""),
    [board,setBoard]=useState(false);
  useEffect(() => {
    const interval = setInterval(() => setToday(localDate()), 30000);
    return () => clearInterval(interval);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  const select = (id) => {
    setView(id);
    setTagFilter("");
    setShowCompleted(false);
    setBoard(false);
    setMobileOpen(false);
  };
  const openTask = (task) =>
    setModal({ type: "task", data: task || taskDefaults(view, today) });
  const openQuick = () => setModal({ type: "quick-add", data: taskDefaults(view, today) });
  useEffect(() => {
    function key(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !modal && !error && !loading) {
        e.preventDefault();
        setModal({ type: "search" });
        return;
      }
      if (
        e.key.toLowerCase() === "n" &&
        !modal &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) &&
        !e.target.isContentEditable
      ) {
        e.preventDefault();
        if (!error && !loading) openQuick();
      }
      if (e.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [modal, view, today, error, loading]);
  const [viewOptions, setViewOptions] = useViewOptions(user.id, view);
  const counts = countOpenTasks(tasks, projects, today);
  const project = projects.find((p) => p.id === view);
  const current = views.find((v) => v.id === view) || {
    name: project?.name || "Inbox",
    description: "Keep the details of this project together.",
  };
  const completedAcrossWorkspace = tasks.filter((task) => task.completed).length;
  const filteredTasks = filterByTag(tasks, tagFilter);
  const all = selectViewTasks(filteredTasks, view, today, viewOptions),
    completed = all.filter((t) => t.completed).length,
    open = all.length - completed,
    progress = all.length ? Math.round((completed / all.length) * 100) : 0,
    visible = showCompleted ? all : all.filter((t) => !t.completed);
  const hasFilters = hasViewFilters(viewOptions) || !!tagFilter;
  const groups = groupViewTasks(visible, project ? "none" : viewOptions.group, projects, today);
  const projectById = new Map(projects.map(item => [item.id, item]));
  const toggle = async (task) => {
    setBusy(task.id);
    try {
      if (task.recurrence && task.recurrence !== "none" && !task.completed) {
        await workspace.saveTask(task, today);
        setToast("Next occurrence scheduled");
      } else {
        await workspace.saveTask({ ...task, completed: !task.completed });
        setToast(task.completed ? "Task reopened" : "Task completed");
      }
    } catch (e) {
      setToast(e.message);
    } finally {
      setBusy(null);
    }
  };
  const moveTask = async (task, sectionId) => {
    setBusy(task.id);
    try {
      await workspace.saveTask({...task,sectionId});
      setToast("Task moved");
    } catch(error) { setToast(error.message); } finally { setBusy(null); }
  };
  const saveTask = async (task) => {
    await workspace.saveTask(task);
    setToast(task.id ? "Changes saved" : "Task added");
  };
  const deleteTask = async (id) => {
    await workspace.deleteTask(id);
    setToast("Task deleted");
  };
  const clearCompleted = async () => {
    const deletedCount = await workspace.clearCompleted();
    setToast(`${deletedCount} completed ${deletedCount === 1 ? "task" : "tasks"} cleared`);
  };
  const toggleFavorite = async (kind, item) => {
    if (favoritePending) return;
    setFavoritePending(true);
    try {
      const pinned = !item.isFavorite;
      await (kind === "project" ? workspace.setProjectFavorite(item.id, pinned) : workspace.setTagFavorite(item.id, pinned));
      setToast(pinned ? "Added to favorites" : "Removed from favorites");
    } catch (error) { setToast(error.message); }
    finally { setFavoritePending(false); }
  };
  const saveProject = async (p) => {
    const saved = await workspace.saveProject(p);
    select(saved.id);
    setToast(p.id ? "Project updated" : "Project created");
  };
  const deleteProject = async (id) => {
    await workspace.deleteProject(id);
    select("inbox");
    setToast("Project deleted; tasks moved to Inbox");
  };
  return (
    <div className="app-shell">
      <Sidebar
        view={view}
        projects={projects}
        tags={tags}
        tasks={tasks}
        tagFilter={tagFilter}
        onViewTag={id=>{select("all");setTagFilter(id);}}
        onFavorite={toggleFavorite}
        favoritePending={favoritePending}
        counts={counts}
        select={select}
        onNewTask={() => !error && !loading && openQuick()}
        onNewProject={() =>
          !error &&
          !loading &&
          setModal({ type: "project", data: { name: "", color: "blue" } })
        }
        onHelp={() => setModal({ type: "help" })}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />
      <main className="main">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              aria-controls="sidebar"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
            >
              <Icon name="menu" />
            </button>
            <span>My workspace</span>
            <span className="crumb-slash">/</span>
            <span>{current.name}</span>
          </div>
          <div className="topbar-actions">
            <button className="icon-button" title="Search workspace (Ctrl/⌘ K)" aria-label="Search workspace" disabled={loading || !!error} onClick={() => setModal({ type: "search" })}><Icon name="search" /></button>
            <span className="date-label">
              {new Date().toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </span>
            <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
            <AccountMenu user={user} onSignOut={onSignOut} />
          </div>
        </header>
        <section className={`content${view === "calendar" ? " calendar-content" : ""}`} aria-labelledby="view-title">
          <div className="view-heading">
            <div>
              <span className="eyebrow">
                {project
                  ? "PROJECT"
                  : view === "today"
                    ? "YOUR FOCUS"
                    : "TASKS"}
              </span>
              <h1 id="view-title">{current.name}</h1>
              <p>{current.description}</p>
            </div>
            <div className="view-actions">
              {!loading && !error && view !== "tags" && tags.length > 0 && <TagFilter tags={tags} value={tagFilter} onChange={setTagFilter}/>}
              {project && <>
                <button className="secondary" aria-pressed={board} onClick={()=>setBoard(value=>!value)}>{board?"List view":"Board view"}</button>
                <button className="secondary" onClick={()=>setModal({type:"section",data:{projectId:project.id,name:""}})}>Add section</button>
              </>}
              {project && (
                <button
                  className="secondary"
                  onClick={() => setModal({ type: "project", data: project })}
                >
                  Edit project
                </button>
              )}
              {view !== "tags" && <button
                className="primary"
                disabled={loading || !!error}
                onClick={() => openTask()}
              >
                <Icon name="plus" /> Add task
              </button>}
            </div>
          </div>
          {error ? (
            <div className="connection-error" role="alert">
              <strong>Workspace unavailable</strong>
              <p>{error}</p>
              <button className="secondary" onClick={workspace.reload}>
                Retry connection
              </button>
            </div>
          ) : loading ? (
            <p className="loading" role="status">
              Loading your workspace…
            </p>
          ) : view === "tags" ? (
            <TagManager tags={tags} tasks={tasks} onSave={workspace.saveTag} onDelete={workspace.deleteTag} onViewTag={id=>{select("all");setTagFilter(id);}} onFavorite={toggleFavorite} favoritePending={favoritePending}/>
          ) : view === "calendar" ? (
            <CalendarView
              tasks={filteredTasks}
              projects={projects}
              tags={tags}
              today={today}
              onAdd={(due) => openTask(taskDefaults("calendar", today, due))}
              onEdit={openTask}
              onToggle={toggle}
              busy={busy}
            />
          ) : (
            <>
              <div className="summary">
                <div className="summary-text">
                  <strong>
                    {open} {open === 1 ? "task" : "tasks"} to do
                  </strong>
                  <span>{completed} completed</span>
                </div>
                <div
                  className="summary-progress"
                  role="progressbar"
                  aria-label="Task completion"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                >
                  <span style={{ width: `${progress}%` }} />
                </div>
                <span className="progress-caption">{progress}%</span>
              </div>
              <div className="task-toolbar">
                <h2>
                  Tasks <span>{visible.length}</span>
                </h2>
                <div className="toolbar-actions">
                  <button className="text-button view-options-button" onClick={() => setModal({ type: "view-options" })}>
                    <Icon name="filter" size={15}/> View options{hasViewFilters(viewOptions) ? " · Filtered" : (viewOptions.sort !== "default" || viewOptions.group !== "none") ? " · Custom" : ""}
                  </button>
                  <button
                    className="text-button"
                    aria-pressed={showCompleted}
                    onClick={() => setShowCompleted((v) => !v)}
                  >
                    {showCompleted ? "Hide completed" : "Show completed"}
                    {completed ? ` (${completed})` : ""}
                  </button>
                  <button
                    className="text-button clear-completed"
                    disabled={completedAcrossWorkspace === 0}
                    title="Clear completed tasks across the entire workspace"
                    onClick={() => setModal({ type: "clear-completed" })}
                  >
                    Clear all completed{completedAcrossWorkspace > 0 ? ` (${completedAcrossWorkspace})` : ""}
                  </button>
                </div>
              </div>
              {hasFilters && !all.length ? (
                <div className="empty-state">
                  <h3>No matching tasks</h3>
                  <p>Try changing or clearing your filters.</p>
                  <button className="secondary" onClick={() => { setViewOptions({...viewOptions, date:"all", priority:"all"}); setTagFilter(""); }}>Clear filters</button>
                </div>
              ) : project && (board || sections.some(section=>section.projectId===project.id)) ? (
                <ProjectSections project={project} tasks={visible} sections={sections} tags={tags} today={today} busy={busy} board={board} onToggle={toggle} onEdit={openTask} onAdd={id=>openTask({...taskDefaults(project.id,today),sectionId:id})} onEditSection={data=>setModal({type:"section",data})} onMove={moveTask}/>
              ) : visible.length ? (
                <div className="view-task-groups">
                  {groups.map(group => (
                    <section key={group.id ?? "inbox"} className="view-task-group" aria-label={group.name || "Tasks"}>
                      {group.name && <header className="section-heading"><h3>{group.name} <small>{group.tasks.length}</small></h3></header>}
                      <ul className="task-list">
                        {group.tasks.map(task => (
                          <TaskRow
                            key={task.id}
                            task={task}
                            tags={tags}
                            project={projectById.get(task.projectId)}
                            today={today}
                            showProject={viewOptions.group !== "project" && ["all", "today", "upcoming"].includes(view)}
                            onToggle={toggle}
                            onEdit={openTask}
                            busy={busy === task.id}
                          />
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-illustration" aria-hidden="true">
                    <span>
                      <Icon name="check" size={34} />
                    </span>
                    <i />
                    <b />
                  </div>
                  <h3>
                    {completed
                      ? "All tasks completed!"
                      : view === "today"
                        ? "A little room to breathe."
                        : "Nothing here yet."}
                  </h3>
                  <p>
                    {completed
                      ? "Nice work. Show completed tasks to see what you finished."
                      : "Add a task to get started and make a little progress."}
                  </p>
                  <button className="secondary" onClick={() => openTask()}>
                    Create a task
                  </button>
                </div>
              )}
              <button className="inline-add" onClick={() => openTask()}>
                <span className="inline-plus">
                  <Icon name="plus" size={19} />
                </span>{" "}
                Add a task
              </button>
            </>
          )}
        </section>
      </main>
      {modal?.type === "quick-add" && <QuickCapture initial={modal.data} onSave={saveTask} onEdit={openTask} onClose={() => setModal(null)} projectName={projects.find(p => p.id === modal.data.projectId)?.name} />}
      {modal?.type === "search" && <SearchDialog tasks={tasks} projects={projects} tags={tags} onClose={() => setModal(null)} onOpenTask={openTask} onOpenProject={id => { setModal(null); select(id); }} />}
      {modal?.type === "section" && <SectionEditor initial={modal.data} onClose={()=>setModal(null)} onSave={workspace.saveSection} onDelete={workspace.deleteSection}/>}
      {modal?.type === "task" && (
        <TaskEditor
          initial={modal.data}
          projects={projects}
          sections={sections}
          tags={tags}
          onClose={() => setModal(null)}
          onSave={saveTask}
          onDelete={deleteTask}
        />
      )}{" "}
      {modal?.type === "project" && (
        <ProjectEditor
          initial={modal.data}
          onClose={() => setModal(null)}
          onSave={saveProject}
          onDelete={deleteProject}
        />
      )}{" "}
      {modal?.type === "clear-completed" && (
        <ClearCompletedDialog
          count={completedAcrossWorkspace}
          onClose={() => setModal(null)}
          onClear={clearCompleted}
        />
      )}
      {modal?.type === "view-options" && <ViewOptions initial={viewOptions} allowGrouping={!project} onApply={setViewOptions} onClose={() => setModal(null)}/>}
      {modal?.type === "help" && <Help onClose={() => setModal(null)} />}
      <div
        className={`toast${toast ? " visible" : ""}`}
        role="status"
        aria-live="polite"
      >
        {toast}
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
