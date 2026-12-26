import React, {useRef} from "react";
import {Icon} from "./icons.jsx";
import {addTag, availableTags, removeTag, tagHue} from "./tagSelection.js";

export function TagPicker({tags, selectedIds, onChange}) {
  const select = useRef(null);
  const options = availableTags(tags, selectedIds);
  const selected = selectedIds.map(id => tags.find(tag => tag.id === id)).filter(Boolean);
  function remove(id) {
    onChange(removeTag(selectedIds,id));
    select.current?.focus();
  }
  return <fieldset className="tag-picker">
    <legend>Tags <small>(optional)</small></legend>
    {tags.length > 0 ? <>
      {selected.length > 0 && <ul className="selected-tag-pills" aria-label="Selected tags">
        {selected.map(tag => <li key={tag.id}><button type="button" className="selected-tag-pill" style={{"--tag-hue":tagHue(tag.id)}} aria-label={`Remove ${tag.name} tag`} onClick={()=>remove(tag.id)}><span>{tag.name}</span><Icon name="close" size={13}/></button></li>)}
      </ul>}
      <select ref={select} aria-label="Add a tag" value="" onChange={event=>onChange(addTag(selectedIds,event.target.value,tags))}>
        <option value="" disabled>{selectedIds.length >= 30 ? "30 tags maximum" : options.length ? "+ Add a tag" : "All tags added"}</option>
        {selectedIds.length < 30 && options.map(tag => <option value={tag.id} key={tag.id}>{tag.name}</option>)}
      </select>
    </> : <p className="form-hint">Create tags in the Tags screen to add them here.</p>}
  </fieldset>;
}
