import React, {useEffect, useId, useRef, useState} from "react";
import {Icon} from "./icons.jsx";
import {TagDropdown} from "./TagDropdown.jsx";
import {addTag, availableTags, removeTag, tagHue} from "./tagSelection.js";

export function TagPicker({tags,selectedIds,onChange}) {
  const picker=useRef(null);
  const trigger=useRef(null);
  const listId=useId();
  const [open,setOpen]=useState(false);
  const options=availableTags(tags,selectedIds);
  const selected=selectedIds.map(id=>tags.find(tag=>tag.id===id)).filter(Boolean);
  function close(returnFocus=false){setOpen(false);if(returnFocus)trigger.current?.focus();}
  useEffect(()=>{
    if(!open)return;
    function outside(event){if(!picker.current?.contains(event.target))close();}
    document.addEventListener("pointerdown",outside);
    return()=>document.removeEventListener("pointerdown",outside);
  },[open]);
  function choose(id){onChange(addTag(selectedIds,id,tags));}
  function remove(id){onChange(removeTag(selectedIds,id));trigger.current?.focus();}
  const limitReached=selectedIds.length>=30;
  const emptyTitle=limitReached?"Tag limit reached":tags.length?"All tags added":"No labels yet";
  const emptyMessage=limitReached?"You can add up to 30 tags.":tags.length?"Remove a label to make it available again.":"Create a label from Tags in the sidebar.";
  return <div className="tag-picker" role="group" aria-label="Task tags" ref={picker} onBlur={event=>{if(open&&!event.currentTarget.contains(event.relatedTarget))close();}}>
    <button ref={trigger} type="button" className="tag-trigger" aria-label="Add tags" aria-expanded={open} aria-controls={open?listId:undefined} aria-haspopup="listbox" onClick={()=>open?close(true):setOpen(true)} onKeyDown={event=>{
      if(!open&&(event.key==="ArrowDown"||event.key==="ArrowUp")){event.preventDefault();setOpen(true);}
      else if(open&&event.key==="Escape"){event.preventDefault();event.stopPropagation();close(true);}
    }}><Icon name="tag" size={15}/><span>Tags</span><Icon name="chevronDown" size={12}/></button>
    {selected.length>0&&<ul className="selected-tag-pills" aria-label="Selected tags">
      {selected.map(tag=><li key={tag.id}><button type="button" className="selected-tag-pill" style={{"--tag-hue":tagHue(tag.id)}} aria-label={`Remove ${tag.name} tag`} onClick={()=>remove(tag.id)}><Icon name="tag" size={12}/><span>{tag.name}</span><span className="pill-remove"><Icon name="close" size={11}/></span></button></li>)}
    </ul>}
    {open&&<TagDropdown tags={limitReached?[]:options} listId={listId} onChoose={choose} onDismiss={()=>close(true)} emptyTitle={emptyTitle} emptyMessage={emptyMessage}/>}
  </div>;
}
