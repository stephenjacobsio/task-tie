import test from "node:test";
import assert from "node:assert/strict";
import {addTag, availableTags, matchingTags, moveSelection, removeTag, tagHue} from "../src/tagSelection.js";

const tags=[{id:"work",name:"Work"},{id:"errands",name:"Errands"},{id:"urgent",name:"Urgent"}];
test("Dropdown lists only unselected tags and preserves selected association IDs",()=>{
  const original=["work"];
  const selected=addTag(original,"urgent",tags);
  assert.deepEqual(selected,["work","urgent"]);
  assert.deepEqual(original,["work"]);
  assert.deepEqual(availableTags(tags,selected).map(t=>t.id),["errands"]);
});
test("Selection excludes duplicates, unknown tags and blank choices",()=>{
  const selected=["work"];
  for(const id of ["work","missing",""]) assert.equal(addTag(selected,id,tags),selected);
});
test("Removed pill restores tag to the dropdown",()=>{
  const selected=removeTag(["work","urgent"],"work");
  assert.deepEqual(selected,["urgent"]);
  assert.deepEqual(availableTags(tags,selected).map(t=>t.id),["work","errands"]);
});
test("Tag colors are stable and selection honors API cap",()=>{
  assert.equal(tagHue("work"),tagHue("work"));
  const full=Array.from({length:30},(_,i)=>String(i));
  assert.equal(addTag(full,"work",tags),full);
});

test("Tag search is case-insensitive, trimmed, and handles a no-match state",()=>{
  assert.deepEqual(matchingTags(tags,"  URG ").map(t=>t.id),["urgent"]);
  assert.deepEqual(matchingTags(tags,""),tags);
  assert.deepEqual(matchingTags(tags,"missing"),[]);
});
test("Arrow navigation wraps and gracefully handles zero matches",()=>{
  assert.equal(moveSelection(0,-1,3),2);
  assert.equal(moveSelection(2,1,3),0);
  assert.equal(moveSelection(0,1,0),0);
});
