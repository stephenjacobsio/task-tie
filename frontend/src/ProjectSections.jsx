import React, {useMemo, useRef, useState} from "react";
import { Modal, TaskRow } from "./components.jsx";
import { Icon } from "./icons.jsx";
import { projectGroups } from "./sectionModel.js";

export function SectionEditor({initial,onClose,onSave,onDelete}) {
 const [name,setName]=useState(initial.name || "");
 const [error,setError]=useState("");
 const [pending,setPending]=useState(false);
 const [confirmDelete,setConfirmDelete]=useState(false);
 async function action(event,deleteSection=false) {
   event.preventDefault();setPending(true);setError("");
   try {
     if(deleteSection) await onDelete(initial.id);
     else await onSave({...initial,name:name.trim()});
     onClose();
   } catch(e) {setError(e.message);} finally {setPending(false);}
 }
 return <Modal title={confirmDelete?"Delete section?":initial.id?"Edit section":"New section"} onClose={()=>!pending&&onClose()}>
   <form onSubmit={e=>action(e,confirmDelete)}>
     {confirmDelete?<p>Tasks in this section will remain in the project, under No section.</p>:<>
       <label htmlFor="section-name">Section name</label><input id="section-name" autoFocus value={name} onChange={e=>setName(e.target.value)} required maxLength={50}/>
     </>}
     <p className="form-error" role="alert">{error}</p>
     <div className="dialog-footer">
       {initial.id&&!confirmDelete&&<button className="danger-text" type="button" onClick={()=>setConfirmDelete(true)} disabled={pending}>Delete section</button>}
       <span className="spacer"/>
       <button className="secondary" type="button" onClick={confirmDelete?()=>setConfirmDelete(false):onClose} disabled={pending}>Cancel</button>
       <button className={confirmDelete?"danger":"primary"} type="submit" disabled={pending||(!confirmDelete&&!name.trim())}>{pending?"Saving…":confirmDelete?"Delete section":"Save section"}</button>
     </div>
   </form>
 </Modal>
}

export function ProjectSections({project,tasks,sections,tags,today,busy,board,onToggle,onEdit,onAdd,onEditSection,onMove}) {
 const dragTask=useRef(null);
 const groups=useMemo(()=>projectGroups(tasks,sections,project.id),[tasks,sections,project.id]);
 return <div className={board?"project-board":"project-sections"} aria-label={board?"Project board":"Project sections"}>
   {groups.map(group=><section className={board?"board-column":"project-section"} key={group.id||"unsectioned"} aria-label={group.name}
      onDragOver={board?event=>{if(dragTask.current&&!busy){event.preventDefault();event.dataTransfer.dropEffect="move";}}:undefined}
      onDrop={board?event=>{event.preventDefault();const task=dragTask.current;dragTask.current=null;if(task&&!busy&&(task.sectionId||null)!==group.id)onMove(task,group.id);}:undefined}>
     <header className="section-heading"><h3>{group.name} <small>{group.tasks.length}</small></h3>
       {group.section&&<button className="icon-button" onClick={()=>onEditSection(group.section)} aria-label={`Edit section ${group.name}`}><Icon name="more"/></button>}
     </header>
     {group.tasks.length>0?<ul className="task-list">{group.tasks.map(task=><TaskRow key={task.id} task={task} tags={tags} project={project} today={today} onToggle={onToggle} onEdit={onEdit} busy={busy===task.id} dragHandlers={board?{
        draggable:!busy,
        onDragStart:event=>{dragTask.current=task;event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",task.id);},
        onDragEnd:()=>{dragTask.current=null;}
     }:undefined}/>)}</ul>:<p className="form-hint">No tasks</p>}
     <button className="inline-add" onClick={()=>onAdd(group.id)}><Icon name="plus" size={16}/> Add task</button>
   </section>)}
 </div>
}
