import React, { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./icons.jsx";
import { defaultViewOptions, viewOptionChoices, viewOptionStatus } from "./viewOptions.js";

export function ViewOptions({
  options, onChange, project, board, onBoardChange,
  tags, tagFilter, onTagChange, showCompleted, onShowCompleted,
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef(null);
  const trigger = useRef(null);
  const panel = useRef(null);
  const status = viewOptionStatus(options, { tagFilter, showCompleted, board });

  function dismiss(returnFocus = false) {
    setOpen(false);
    if (returnFocus) trigger.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    const outside = event => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const escape = event => {
      if (event.key === "Escape" && root.current?.contains(event.target)) {
        event.stopPropagation();
        dismiss(true);
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function update(key, value) {
    onChange({ ...options, [key]: value });
  }

  function reset() {
    onChange(defaultViewOptions);
    onTagChange("");
    onShowCompleted(false);
    onBoardChange(false);
  }

  function field(key, label) {
    return (
      <label className="view-option-row">
        <span>{label}</span>
        <select value={options[key]} onChange={event => update(key, event.target.value)}>
          {viewOptionChoices[key].map(([value, text]) => <option value={value} key={value}>{text}</option>)}
        </select>
      </label>
    );
  }

  return (
    <div className="view-options-popover" ref={root}>
      <button type="button" className={`text-button view-options-button${status ? " is-custom" : ""}`}
        ref={trigger} aria-label={status ? `View options, ${status}` : "View options"}
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => open ? dismiss(true) : setOpen(true)}
        onKeyDown={event => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            if (open) panel.current?.querySelector("button, select, input")?.focus();
            else setOpen(true);
          }
        }}>
        <Icon name="filter" size={16}/> View{status && <span className="view-options-dot" aria-hidden="true"/>}
      </button>
      {open && (
        <div role="dialog" aria-label="View options" id={id} ref={panel} className="view-options-panel">
          <header className="view-options-header">
            <strong>View options</strong>
            {status && <button type="button" className="text-button" onClick={reset}>Reset</button>}
            <button type="button" className="icon-button" aria-label="Close view options" onClick={() => dismiss(true)}><Icon name="close" size={15}/></button>
          </header>
          <section aria-label="Display" className="view-options-section">
            {project && <div className="view-option-row">
              <span id={id + "-layout"}>Layout</span>
              <div className="view-layout-buttons" role="group" aria-labelledby={id + "-layout"}>
                <button type="button" aria-pressed={!board} onClick={() => onBoardChange(false)}>List</button>
                <button type="button" aria-pressed={board} onClick={() => onBoardChange(true)}>Board</button>
              </div>
            </div>}
            <label className="view-option-row">
              <span>Completed tasks</span>
              <input type="checkbox" className="view-options-checkbox" checked={showCompleted} onChange={event => onShowCompleted(event.target.checked)}/>
            </label>
          </section>
          <section aria-label="Sort and group" className="view-options-section">
            <h3>Sort</h3>
            {field("sort", "Sorting")}
            {!project && field("group", "Grouping")}
          </section>
          <section aria-label="Filters" className="view-options-section">
            <h3>Filter</h3>
            {field("date", "Due date")}
            {field("priority", "Priority")}
            {tags.length > 0 && <label className="view-option-row">
              <span>Tag</span>
              <select value={tagFilter} onChange={event => onTagChange(event.target.value)}>
                <option value="">All tags</option>
                {tags.map(tag => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
              </select>
            </label>}
          </section>
        </div>
      )}
    </div>
  );
}
