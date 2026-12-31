import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";
export function useWorkspace(onUnauthenticated) {
  const [data, setData] = useState({ projects: [], tasks: [], tags: [], sections: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.workspace());
      setError("");
    } catch (error) {
      if (error.status === 401) { await onUnauthenticated?.(); return; }
      setError(
        "Could not connect to TaskTie. Check that the API and database are running, then retry.",
      );
    } finally {
      setLoading(false);
    }
  }, [onUnauthenticated]);
  useEffect(() => {
    void reload();
  }, [reload]);
  const authorized = async (request) => {
    try { return await request(); }
    catch (error) { if (error.status === 401) await onUnauthenticated?.(); throw error; }
  };
  const saveTask = async (task, completeOn = null) => {
    const result = await authorized(() => completeOn ? api.completeRecurring(task, completeOn) : api.saveTask(task));
    setData((prev) => ({
      ...prev,
      tasks: task.id
        ? prev.tasks.map((t) => (t.id === task.id ? result : t))
        : [...prev.tasks, result],
    }));
    return result;
  };
  const deleteTask = async (id) => {
    await authorized(() => api.deleteTask(id));
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  };
  const clearCompleted = async () => {
    const { deletedCount } = await authorized(() => api.clearCompleted());
    // Refresh from the server so other tabs' changes are reflected accurately.
    await reload();
    return deletedCount;
  };
  const saveProject = async (project) => {
    const result = await authorized(() => api.saveProject(project));
    setData((prev) => ({
      ...prev,
      projects: project.id
        ? prev.projects.map((p) => (p.id === project.id ? result : p))
        : [...prev.projects, result],
    }));
    return result;
  };
  const deleteProject = async (id) => {
    await authorized(() => api.deleteProject(id));
    setData((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
      sections: (prev.sections || []).filter(s => s.projectId !== id),
      tasks: prev.tasks.map((t) =>
        t.projectId === id ? { ...t, projectId: null, sectionId: null } : t,
      ),
    }));
  };
  const saveSection = async (section) => {
    const saved = await authorized(() => api.saveSection(section));
    setData(prev => ({ ...prev, sections: section.id ? prev.sections.map(s => s.id === saved.id ? saved : s) : [...(prev.sections || []), saved] }));
    return saved;
  };
  const deleteSection = async id => {
    await authorized(() => api.deleteSection(id));
    setData(prev => ({...prev, sections: prev.sections.filter(s => s.id !== id), tasks: prev.tasks.map(t => t.sectionId === id ? {...t,sectionId:null} : t)}));
  };
  const saveTag = async (tag) => {
    const result = await authorized(() => api.saveTag(tag));
    setData(prev => ({...prev, tags: [...prev.tags.filter(t => t.id !== result.id), result].sort((a,b)=>a.name.localeCompare(b.name))}));
    return result;
  };
  const deleteTag = async (id) => {
    await authorized(() => api.deleteTag(id));
    setData(prev => ({...prev, tags: prev.tags.filter(t=>t.id !== id), tasks: prev.tasks.map(t=>({...t, tagIds: (t.tagIds || []).filter(tagId=>tagId!==id)}))}));
  };
  const setProjectFavorite = async (id, isFavorite) => {
    await authorized(() => api.setProjectFavorite(id, isFavorite));
    setData(prev => ({ ...prev, projects: prev.projects.map(p => p.id === id ? { ...p, isFavorite } : p) }));
  };
  const setTagFavorite = async (id, isFavorite) => {
    await authorized(() => api.setTagFavorite(id, isFavorite));
    setData(prev => ({ ...prev, tags: prev.tags.map(t => t.id === id ? { ...t, isFavorite } : t) }));
  };
  return {
    data,
    loading,
    error,
    reload,
    saveTask,
    deleteTask,
    clearCompleted,
    saveProject,
    deleteProject,
    saveSection,
    deleteSection,
    saveTag,
    deleteTag,
    setProjectFavorite,
    setTagFavorite,
  };
}
