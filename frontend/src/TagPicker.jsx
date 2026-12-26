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
  return <fieldset className="tag-picker" ref={picker} onBlur={event=>{if(open&&!event.currentTarget.contains(event.relatedTarget))close();}}>
    <legend>Tags <small>(optional)</small></legend>
    {tags.length>0?<>
      {selected.length>0&&<ul className="selected-tag-pills" aria-label="Selected tags">
        {selected.map(tag=><li key={tag.id}><button type="button" className="selected-tag-pill" style={{"--tag-hue":tagHue(tag.id)}} aria-label={`Remove ${tag.name} tag`} onClick={()=>remove(tag.id)}><Icon name="tag" size={13}/><span>{tag.name}</span><span className="pill-remove"><Icon name="close" size={12}/></span></button></li>)}
      </ul>}
      <button ref={trigger} type="button" className="tag-trigger" aria-label="Add tags" aria-expanded={open} aria-controls={open?listId:undefined} aria-haspopup="listbox" onClick={()=>open?close(true):setOpen(true)} onKeyDown={event=>{
        if(!open&&(event.key==="ArrowDown"||event.key==="ArrowUp")){event.preventDefault();setOpen(true);}
        else if(open&&event.key==="Escape"){event.preventDefault();event.stopPropagation();close(true);}
      }}><Icon name="tag" size={17}/><span>{selectedIds.length>=30?"30 tags maximum":options.length?"Add tags":"All tags added"}</span><Icon name="chevronDown" size={15}/></button>
      {open&&<TagDropdown tags={selectedIds.length<30?options:[]} listId={listId} onChoose={choose} onDismiss={()=>close(true)} emptyMessage={selectedIds.length>=30?"You can add up to 30 tags.":"All available tags have been added."}/>}
    </>:<p className="form-hint">Create tags in the Tags screen to add them here.</p>}
  </fieldset>;
}
