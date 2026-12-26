import { localDate, priorities } from "./model.js";

export const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function currentMonth(date = new Date()) {
  return localDate(date).slice(0, 7);
}

export function moveMonth(month, offset) {
  const date = new Date(`${month}-01T12:00:00`);
  date.setMonth(date.getMonth() + offset);
  return currentMonth(date);
}

export function monthLabel(month) {
  return new Date(`${month}-01T12:00:00`).toLocaleDateString(undefined, {
    month: "long", year: "numeric",
  });
}

export function dayLabel(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
}

// Six weeks are shown consistently, including adjacent-month cells. Noon avoids
// UTC and daylight-saving shifts around local midnight.
export function monthDays(month) {
  const first = new Date(`${month}-01T12:00:00`);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    const date = localDate(day);
    return { date, number: day.getDate(), inMonth: date.startsWith(`${month}-`) };
  });
}

export function tasksByDate(tasks) {
  const grouped = new Map();
  for (const task of tasks) {
    if (!task.due) continue;
    const day = grouped.get(task.due) || [];
    day.push(task);
    grouped.set(task.due, day);
  }
  for (const day of grouped.values()) {
    day.sort((a, b) => Number(a.completed) - Number(b.completed) || priorities.indexOf(b.priority) - priorities.indexOf(a.priority) || String(a.createdAt).localeCompare(String(b.createdAt)));
  }
  return grouped;
}
