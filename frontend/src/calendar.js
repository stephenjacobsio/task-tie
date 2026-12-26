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

// Date-only recurrence arithmetic. UTC day ordinals are independent of DST
// and browser timezone; month projections follow the API's clamp-and-repeat rule.
const dayMs = 86400000;
const ordinal = (date) => Date.parse(`${date}T00:00:00Z`) / dayMs;
const dateFromOrdinal = (day) => new Date(day * dayMs).toISOString().slice(0,10);
const monthIndex = (date) => Number(date.slice(0,4))*12 + Number(date.slice(5,7))-1;
function daysInMonth(index) {
  const year=Math.floor(index/12), month=index%12+1;
  if(month===2) return year%4===0&&(year%100!==0||year%400===0)?29:28;
  return [4,6,9,11].includes(month)?30:31;
}
function dateInMonth(index,day) {
  const year=Math.floor(index/12),month=index%12+1;
  return `${String(year).padStart(4,"0")}-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
}

export function occurrenceDates(task,start,end) {
  if(!task.due || task.due>end || start>end) return [];
  if(task.completed || !["daily","weekly","monthly"].includes(task.recurrence)) {
    return task.due>=start?[task.due]:[];
  }
  if(task.recurrence!=="monthly") {
    const step=task.recurrence==="daily"?1:7;
    const due=ordinal(task.due), first=ordinal(start), last=ordinal(end);
    const dates=[];
    // Skip directly to the first in-range occurrence, even for very old tasks.
    for(let day=due+Math.max(0,Math.ceil((first-due)/step))*step;day<=last;day+=step) {
      dates.push(dateFromOrdinal(day));
    }
    return dates;
  }
  const originalMonth=monthIndex(task.due);
  const firstMonth=Math.max(originalMonth,monthIndex(start));
  const lastMonth=monthIndex(end);
  let day=Number(task.due.slice(8,10));
  // Consecutive month-end advances can clamp down to 28. At most 24 months
  // guarantee a non-leap February, so old monthly series stay bounded.
  for(let month=originalMonth+1;month<=Math.min(firstMonth,originalMonth+24);month++) {
    day=Math.min(day,daysInMonth(month));
  }
  const dates=[];
  for(let month=firstMonth;month<=lastMonth;month++) {
    day=Math.min(day,daysInMonth(month));
    const date=dateInMonth(month,day);
    if(date>=start&&date<=end&&date>=task.due) dates.push(date);
  }
  return dates;
}

export function calendarOccurrencesByDate(tasks,start,end) {
  const grouped=new Map();
  for(const task of tasks) {
    for(const date of occurrenceDates(task,start,end)) {
      const day=grouped.get(date)||[];
      day.push({...task,occurrenceDate:date,projected:date!==task.due});
      grouped.set(date,day);
    }
  }
  for(const day of grouped.values()) {
    day.sort((a,b)=>Number(a.completed)-Number(b.completed)||Number(a.projected)-Number(b.projected)||priorities.indexOf(b.priority)-priorities.indexOf(a.priority)||String(a.createdAt).localeCompare(String(b.createdAt)));
  }
  return grouped;
}
