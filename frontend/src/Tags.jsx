import React, { useState } from "react";
import { Modal } from "./components.jsx";
import { Icon } from "./icons.jsx";

export function TagFilter({tags, value, onChange}) {
  return <div className="tag-filter"><label htmlFor="tag-filter"><Icon name="tag" size={16}/> Filter by tag</label><select id="tag-filter" value={value} onChange={e=>onChange(e.target.value)}><option value="">All tags</option>{tags.map(tag=><option key={tag.id} value={tag.id}>{tag.name}</option>)}</select>{value && <button className="text-button" onClick={()=>onChange("")}>Clear filter</button>}</div>;
}

export function TagManager({tags,tasks,onSave,onDelete,onViewTag}) {
  const [draft,setDraft] = useState(null);
  return <section aria-label="Manage tags" className="tag-manager">
    <div className="tag-manager-header"><h2>Your tags <span>{tags.length}</span></h2><button className="primary" onClick={()=>setDraft({name:""})}><Icon name="plus"/> Create tag</button></div>
    {!tags.length ? <div className="empty-state"><h3>Organize with tags</h3><p>Label any task, even across projects.</p><button className="secondary" onClick={()=>setDraft({name:""})}>Create your first tag</button></div> :
    <ul className="task-list">{tags.map(tag=><li className="tag-manager-row" key={tag.id}><button className="task-main" onClick={()=>onViewTag(tag.id)}><span className="task-name"><Icon name="tag" size={16}/> {tag.name}</span><small>{tasks.filter(t=>(t.tagIds||[]).includes(tag.id)).length} tasks</small></button><button className="secondary" onClick={()=>setDraft(tag)}>Edit tag</button></li>)}</ul>}
    {draft && <TagEditor initial={draft} onClose={()=>setDraft(null)} onSave={onSave} onDelete={onDelete}/>}
  </section>;
}

function TagEditor({initial,onClose,onSave,onDelete}) {
  const [name,setName] = useState(initial.name);
  const [confirm,setConfirm] = useState(false);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    setPending(true); setError("");
    try { if(confirm) await onDelete(initial.id); else await onSave({...initial,name}); onClose(); }
    catch(error) {setError(error.message);setPending(false);}
  }
  return <Modal title={confirm?"Delete tag?":initial.id?"Edit tag":"Create tag"} onClose={()=>!pending&&onClose()} compact>
    <form onSubmit={submit}>
      {confirm?<p className="dialog-copy">Remove “{initial.name}” from your tasks? The tasks themselves will stay unchanged.</p>:<><label htmlFor="tag-name">Tag name</label><input id="tag-name" autoFocus required maxLength={40} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Errands"/></>}
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="dialog-footer">{initial.id&&!confirm&&<button type="button" className="danger-text" onClick={()=>setConfirm(true)} disabled={pending}>Delete tag</button>}<span className="spacer"/><button type="button" className="secondary" onClick={()=>confirm?setConfirm(false):onClose()} disabled={pending}>Cancel</button><button type="submit" className={confirm?"danger":"primary"} disabled={pending}>{pending?"Saving…":confirm?"Delete tag":"Save tag"}</button></div>
    </form>
  </Modal>;
}
