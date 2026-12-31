import React from "react";
import { Icon } from "./icons.jsx";
import { colors } from "./model.js";
import { tagHue } from "./tagSelection.js";
import "./favorites.css";

export function FavoriteButton({ kind, item, onToggle, pending = false }) {
  const label = item.isFavorite ? "Remove from favorites" : "Add to favorites";
  return (
    <button type="button" className="icon-button favorite-button" title={label}
      aria-label={`${label}: ${item.name}`} aria-pressed={!!item.isFavorite}
      disabled={pending} onClick={() => onToggle(kind, item)}>
      <Icon name="star" size={17}/>
    </button>
  );
}

export function ProjectNavRow({ project, active, count, select, onToggle, pending }) {
  return (
    <div className="favorite-nav-row">
      <button className={`nav-item${active ? " active" : ""}`} aria-current={active ? "page" : undefined} onClick={() => select(project.id)}>
        <span className="project-dot" style={{ background: colors[project.color] }}/>
        <span>{project.name}</span>
        <span className="nav-count">{count || ""}</span>
      </button>
      <FavoriteButton kind="project" item={project} onToggle={onToggle} pending={pending}/>
    </div>
  );
}

export function FavoriteNav({ projects, tags, tasks, view, tagFilter, counts, select, onViewTag, onToggle, pending }) {
  const favoriteProjects = projects.filter(project => project.isFavorite);
  const favoriteTags = tags.filter(tag => tag.isFavorite);
  if (!favoriteProjects.length && !favoriteTags.length) return null;
  const tagCounts = new Map(favoriteTags.map(tag => [tag.id, 0]));
  for (const task of tasks) {
    if (!task.completed) for (const id of task.tagIds || []) {
      if (tagCounts.has(id)) tagCounts.set(id, tagCounts.get(id) + 1);
    }
  }
  return (
    <>
      <div className="projects-heading favorites-heading"><span>FAVORITES</span></div>
      <nav aria-label="Favorites">
        {favoriteProjects.map(project => <ProjectNavRow key={project.id} project={project} active={view === project.id} count={counts[project.id]} select={select} onToggle={onToggle} pending={pending}/>)}
        {favoriteTags.map(tag => {
          const active = view === "all" && tagFilter === tag.id;
          return (
            <div key={tag.id} className="favorite-nav-row">
              <button className={`nav-item${active ? " active" : ""}`} aria-current={active ? "page" : undefined} onClick={() => onViewTag(tag.id)}>
                <span className="favorite-tag-icon" style={{ "--tag-hue": tagHue(tag.id) }}><Icon name="tag" size={18}/></span>
                <span>{tag.name}</span>
                <span className="nav-count">{tagCounts.get(tag.id) || ""}</span>
              </button>
              <FavoriteButton kind="tag" item={tag} onToggle={onToggle} pending={pending}/>
            </div>
          );
        })}
      </nav>
    </>
  );
}
