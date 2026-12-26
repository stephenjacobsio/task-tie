import React, {useEffect, useRef, useState} from "react";
import {Icon} from "./icons.jsx";
import {matchingTags, moveSelection, tagHue} from "./tagSelection.js";

/** Shared compact tag menu. The parent controls opening and selection semantics. */
export function TagDropdown({tags,listId,onChoose,onDismiss,emptyMessage,emptyTitle,mode="add",selectedId=""}) {
  const search=useRef(null);
  const panel=useRef(null);
  const [query,setQuery]=useState("");
  const [active,setActive]=useState(0);
  const matches=matchingTags(tags,query);
  useEffect(()=>{(search.current||panel.current)?.focus();},[tags.length===0]);
  useEffect(()=>{document.getElementById(`${listId}-${active}`)?.scrollIntoView({block:"nearest"});},[active,listId]);
  function choose(id) {
    onChoose(id);setQuery("");setActive(0);
    if(mode==="add") search.current?.focus();
  }
  function keyDown(event) {
    if(event.key==="Escape") {event.preventDefault();event.stopPropagation();onDismiss();return;}
    if(event.key==="ArrowDown"||event.key==="ArrowUp") {
      event.preventDefault();setActive(previous=>moveSelection(previous,event.key==="ArrowDown"?1:-1,matches.length));
    } else if(event.key==="Enter"&&event.target===search.current) {
      event.preventDefault();if(matches[active]) choose(matches[active].id);
    }
  }
  if(!tags.length&&emptyTitle) return <div ref={panel} tabIndex={-1} className="tag-dropdown empty-tag-dropdown" id={listId} role="listbox" aria-label="Available tags" onKeyDown={keyDown}><span className="empty-tag-icon"><Icon name="tag" size={18}/></span><div><strong>{emptyTitle}</strong><p>{emptyMessage}</p></div></div>;
  return <div ref={panel} className="tag-dropdown" onKeyDown={keyDown}>
    <div className="tag-dropdown-search"><Icon name="search" size={16}/><input ref={search} role="combobox" aria-label="Search tags" aria-autocomplete="list" aria-expanded="true" aria-controls={listId} aria-activedescendant={matches[active]?`${listId}-${active}`:undefined} placeholder="Find a tag…" value={query} onChange={event=>{setQuery(event.target.value);setActive(0);}}/></div>
    <ul role="listbox" aria-label="Available tags" className="tag-dropdown-options" id={listId}>
      {matches.map((tag,index)=><li role="option" key={tag.id} id={`${listId}-${index}`} aria-selected={index===active} className={index===active?"active-tag-option":""} style={{"--tag-hue":tagHue(tag.id)}} onMouseEnter={()=>setActive(index)} onMouseDown={event=>event.preventDefault()} onClick={()=>choose(tag.id)}><Icon name="tag" size={16}/><span>{tag.name}</span>{mode==="add"?<Icon name="plus" size={15}/>:selectedId===tag.id?<span className="filter-check"><Icon name="check" size={15}/></span>:null}</li>)}
    </ul>
    {!matches.length&&<p className="tag-dropdown-empty" role="status">{tags.length?"No tags match your search.":emptyMessage}</p>}
  </div>;
}
