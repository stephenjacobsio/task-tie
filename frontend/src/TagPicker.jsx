import React, {useEffect, useId, useRef, useState} from "react";
import {Icon} from "./icons.jsx";
import {addTag, availableTags, matchingTags, moveSelection, removeTag, tagHue} from "./tagSelection.js";

export function TagPicker({tags, selectedIds, onChange}) {
  const picker = useRef(null);
  const trigger = useRef(null);
  const search = useRef(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const options = availableTags(tags, selectedIds);
  const matches = selectedIds.length < 30 ? matchingTags(options, query) : [];
  const selected = selectedIds.map(id => tags.find(tag => tag.id === id)).filter(Boolean);

  function close(returnFocus = false) {
    setOpen(false); setQuery(""); setActive(0);
    if (returnFocus) trigger.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    function outside(event) {
      if (!picker.current?.contains(event.target)) close();
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({block:"nearest"});
  }, [open, active, listId]);

  function choose(id) {
    onChange(addTag(selectedIds,id,tags));
    setQuery(""); setActive(0);
    search.current?.focus();
  }

  function remove(id) {
    onChange(removeTag(selectedIds,id));
    trigger.current?.focus();
  }

  function keyDown(event) {
    if (event.key === "Escape" && open) {
      event.preventDefault(); event.stopPropagation(); close(true); return;
    }
    if (!open) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive(previous => moveSelection(previous, event.key === "ArrowDown" ? 1 : -1, matches.length));
    } else if (event.key === "Enter" && event.target === search.current) {
      event.preventDefault();
      if (matches[active]) choose(matches[active].id);
    }
  }

  return <fieldset className="tag-picker" ref={picker} onKeyDown={keyDown} onBlur={event=>{
    if (open && !event.currentTarget.contains(event.relatedTarget)) close();
  }}>
    <legend>Tags <small>(optional)</small></legend>
    {tags.length > 0 ? <>
      {selected.length > 0 && <ul className="selected-tag-pills" aria-label="Selected tags">
        {selected.map(tag => <li key={tag.id}><button type="button" className="selected-tag-pill" style={{"--tag-hue":tagHue(tag.id)}} aria-label={`Remove ${tag.name} tag`} onClick={()=>remove(tag.id)}><Icon name="tag" size={13}/><span>{tag.name}</span><span className="pill-remove"><Icon name="close" size={12}/></span></button></li>)}
      </ul>}
      <button ref={trigger} type="button" className="tag-trigger" aria-label="Add tags" aria-expanded={open} aria-controls={open ? listId : undefined} aria-haspopup="listbox" onClick={()=>open?close(true):setOpen(true)} onKeyDown={event=>{
        if (!open && (event.key==="ArrowDown" || event.key==="ArrowUp")) {event.preventDefault();setOpen(true);}
      }}><Icon name="tag" size={17}/><span>{selectedIds.length>=30?"30 tags maximum":options.length?"Add tags":"All tags added"}</span><Icon name="chevronDown" size={15}/></button>
      {open && <div className="tag-dropdown">
        <div className="tag-dropdown-search"><Icon name="search" size={16}/><input ref={search} role="combobox" aria-label="Search tags" aria-autocomplete="list" aria-expanded="true" aria-controls={listId} aria-activedescendant={matches[active]?`${listId}-${active}`:undefined} placeholder="Find a tag…" value={query} onChange={event=>{setQuery(event.target.value);setActive(0);}}/></div>
        <ul role="listbox" aria-label="Available tags" className="tag-dropdown-options" id={listId}>
          {matches.map((tag,index)=><li role="option" key={tag.id} id={`${listId}-${index}`} aria-selected={index===active} className={index===active?"active-tag-option":""} style={{"--tag-hue":tagHue(tag.id)}} onMouseEnter={()=>setActive(index)} onMouseDown={event=>event.preventDefault()} onClick={()=>choose(tag.id)}><Icon name="tag" size={16}/><span>{tag.name}</span><Icon name="plus" size={15}/></li>)}
        </ul>
        {!matches.length && <p className="tag-dropdown-empty" role="status">{selectedIds.length>=30?"You can add up to 30 tags.":options.length?"No tags match your search.":"All available tags have been added."}</p>}
      </div>}
    </> : <p className="form-hint">Create tags in the Tags screen to add them here.</p>}
  </fieldset>;
}
