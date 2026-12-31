import React, { useState } from "react";
import { Modal } from "./components.jsx";
import { defaultViewOptions, viewOptionChoices } from "./viewOptions.js";

export function ViewOptions({ initial, allowGrouping, onApply, onClose }) {
  const [draft, setDraft] = useState(initial);
  const field = (key, label) => (
    <div className="view-option-field">
      <label htmlFor={`view-option-${key}`}>{label}</label>
      <select id={`view-option-${key}`} value={draft[key]}
        onChange={event => setDraft(previous => ({ ...previous, [key]: event.target.value }))}>
        {viewOptionChoices[key].map(([value, text]) => <option value={value} key={value}>{text}</option>)}
      </select>
    </div>
  );
  return (
    <Modal title="View options" onClose={onClose} compact>
      <form onSubmit={event => { event.preventDefault(); onApply(draft); onClose(); }}>
        <p className="dialog-copy">Customize this view without changing your tasks.</p>
        {field("sort", "Sort by")}
        {allowGrouping ? field("group", "Group by") :
          <p className="form-hint">Projects are grouped by their sections.</p>}
        {field("date", "Due date filter")}
        {field("priority", "Priority filter")}
        <div className="dialog-footer">
          <button className="text-button" type="button" onClick={() => setDraft({ ...defaultViewOptions })}>Reset</button>
          <span className="spacer"/>
          <button className="secondary" type="button" onClick={onClose}>Cancel</button>
          <button className="primary" type="submit">Apply</button>
        </div>
      </form>
    </Modal>
  );
}
