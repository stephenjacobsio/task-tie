export function availableTags(tags, selectedIds) {
  const selected = new Set(selectedIds);
  return tags.filter(tag => !selected.has(tag.id));
}

export function addTag(selectedIds, id, tags) {
  if (!id || selectedIds.includes(id) || selectedIds.length >= 30 || !tags.some(tag => tag.id === id)) return selectedIds;
  return [...selectedIds, id];
}

export function removeTag(selectedIds, id) {
  return selectedIds.filter(tagId => tagId !== id);
}

// Stable colors across all task editors, without adding a database setting.
export function tagHue(id) {
  const hues = [215, 265, 160, 30, 330];
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hues[hash % hues.length];
}

export function matchingTags(tags, query) {
  const key = query.trim().toLocaleLowerCase();
  return tags.filter(tag => tag.name.toLocaleLowerCase().includes(key));
}

export function moveSelection(index, direction, length) {
  return length ? (index + direction + length) % length : 0;
}
