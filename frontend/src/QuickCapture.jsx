import React, { useState } from "react";
import { Modal } from "./components.jsx";

export function QuickCapture({ initial, onSave, onEdit, onClose, projectName }) {
  const [title, setTitle] = useState(initial.title || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      await onSave({ ...initial, title: title.trim() });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal title="Quick add" onClose={() => !saving && onClose()}>
      <form onSubmit={submit}>
        <label htmlFor="quick-task-name">Task name</label>
        <input id="quick-task-name" autoFocus required maxLength={180}
          placeholder="What needs to get done?" value={title} onChange={event => setTitle(event.target.value)} disabled={saving}/>
        <p className="form-hint">{projectName || "Inbox"}{initial.due ? ` · Due ${initial.due}` : ""}</p>
        <p className="form-error" role="alert">{error}</p>
        <div className="dialog-footer">
          <button className="secondary" type="button" disabled={saving} onClick={() => onEdit({...initial,title})}>More options</button>
          <span className="spacer"/>
          <button className="secondary" type="button" disabled={saving} onClick={onClose}>Cancel</button>
          <button className="primary" type="submit" disabled={saving || !title.trim()}>{saving ? "Saving…" : "Add task"}</button>
        </div>
      </form>
    </Modal>
  );
}
