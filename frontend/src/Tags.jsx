import React, { useEffect, useId, useRef, useState } from "react";
import { FavoriteButton } from "./Favorites.jsx";
import { Modal } from "./components.jsx";
import { Icon } from "./icons.jsx";
import { TagDropdown } from "./TagDropdown.jsx";
import { tagHue } from "./tagSelection.js";

export function TagFilter({tags,value,onChange}) {
  const root=useRef(null);
  const trigger=useRef(null);
  const listId=useId();
  const [open,setOpen]=useState(false);
  const selected=tags.find(tag=>tag.id===value);
  function close(returnFocus=false){setOpen(false);if(returnFocus)trigger.current?.focus();}
  useEffect(()=>{
    if(!open)return;
    function outside(event){if(!root.current?.contains(event.target))close();}
    document.addEventListener("pointerdown",outside);
    return()=>document.removeEventListener("pointerdown",outside);
  },[open]);
  function choose(id){onChange(id===value?"":id);close(true);}
  return <div className="tag-filter" ref={root} onBlur={event=>{if(open&&!event.currentTarget.contains(event.relatedTarget))close();}}>
    {selected&&<button type="button" className="selected-tag-pill active-filter-pill" aria-label={`Clear ${selected.name} tag filter`} style={{"--tag-hue":tagHue(selected.id)}} onClick={()=>{onChange("");close(true);}}><Icon name="tag" size={13}/><span>{selected.name}</span><span className="pill-remove"><Icon name="close" size={12}/></span></button>}
    <button ref={trigger} type="button" className="filter-trigger" aria-label="Filter tasks by tag" aria-expanded={open} aria-controls={open?listId:undefined} aria-haspopup="listbox" title="Filter by tag" onClick={()=>open?close(true):setOpen(true)} onKeyDown={event=>{
      if(!open&&(event.key==="ArrowDown"||event.key==="ArrowUp")){event.preventDefault();setOpen(true);}
      else if(open&&event.key==="Escape"){event.preventDefault();close(true);}
    }}><Icon name="filter" size={17}/><span>Filter</span></button>
    {open&&<TagDropdown tags={tags} listId={listId} selectedId={value} mode="filter" onChoose={choose} onDismiss={()=>close(true)} emptyMessage="Create tags in the Tags screen."/>}
  </div>;
}

export function TagManager({tags,tasks,onSave,onDelete,onViewTag,onFavorite,favoritePending}) {
  const [draft,setDraft] = useState(null);
  return <section aria-label="Manage tags" className="tag-manager">
    <div className="tag-manager-header"><h2>Your tags <span>{tags.length}</span></h2><button className="primary" onClick={()=>setDraft({name:""})}><Icon name="plus"/> Create tag</button></div>
    {!tags.length ? <div className="empty-state"><h3>Organize with tags</h3><p>Label any task, even across projects.</p><button className="secondary" onClick={()=>setDraft({name:""})}>Create your first tag</button></div> :
    <ul className="task-list">{tags.map(tag=><li className="tag-manager-row" key={tag.id}><button className="task-main" onClick={()=>onViewTag(tag.id)}><span className="task-name"><Icon name="tag" size={16}/> {tag.name}</span><small>{tasks.filter(t=>(t.tagIds||[]).includes(tag.id)).length} tasks</small></button><FavoriteButton kind="tag" item={tag} onToggle={onFavorite} pending={favoritePending}/><button className="secondary" onClick={()=>setDraft(tag)}>Edit tag</button></li>)}</ul>}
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
