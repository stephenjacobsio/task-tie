import React, { useMemo, useState } from "react";
import { Modal } from "./components.jsx";
import { Icon } from "./icons.jsx";
import { buildSearchIndex, searchWorkspace } from "./search.js";

export function SearchDialog({ tasks, projects, tags, onClose, onOpenTask, onOpenProject }) {
  const [query, setQuery] = useState("");
  const index = useMemo(() => buildSearchIndex(tasks, projects, tags), [tasks, projects, tags]);
  const { results, total } = useMemo(() => searchWorkspace(index, query), [index, query]);
  function open(result) {
    if (result.type === "task") onOpenTask(result.item);
    else onOpenProject(result.id);
  }
  return (
    <Modal title="Search workspace" onClose={onClose}>
      <form onSubmit={event => { event.preventDefault(); if (results.length) open(results[0]); }}>
        <label htmlFor="workspace-search">Search tasks and projects</label>
        <input id="workspace-search" type="search" autoFocus value={query}
          onChange={event => setQuery(event.target.value)} placeholder="Search by name, note or tag…" maxLength={200}/>
      </form>
      <p className="search-status" role="status" aria-live="polite">
        {!query.trim() ? "Find tasks and projects anywhere in your workspace." :
          total === 0 ? "No matching tasks or projects." :
          `${total} ${total === 1 ? "result" : "results"}${total > results.length ? ` · Showing first ${results.length}` : ""}`}
      </p>
      {results.length > 0 && <ul className="search-results" aria-label="Search results">
        {results.map(result => <li key={`${result.type}:${result.id}`}>
          <button type="button" className="search-result" onClick={() => open(result)}>
            <Icon name={result.type === "task" ? "check" : "all"}/>
            <span><strong>{result.title}</strong><small>{result.detail}</small></span>
          </button>
        </li>)}
      </ul>}
    </Modal>
  );
}
