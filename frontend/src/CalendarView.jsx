import React, { useMemo, useState } from "react";
import { Icon } from "./icons.jsx";
import { TaskRow } from "./components.jsx";
import { dayLabel, monthDays, monthLabel, moveMonth, tasksByDate, weekdayNames } from "./calendar.js";

function CalendarTask({ task, onEdit, onToggle, busy }) {
  return (
    <div className={`calendar-task${task.completed ? " is-complete" : ""}`}>
      <button
        className={`calendar-check completion${task.completed ? " checked" : ""}`}
        aria-label={`${task.completed ? "Reopen" : "Complete"} ${task.title}`}
        aria-pressed={task.completed}
        disabled={busy}
        onClick={() => onToggle(task)}
      >
        {task.completed && <Icon name="check" size={11} />}
      </button>
      <button className="calendar-task-title" title={task.title} aria-label={`Edit ${task.title}`} onClick={() => onEdit(task)}>
        {task.title}
      </button>
      {task.recurrence && task.recurrence !== "none" && <span className="calendar-repeat" title={`Repeats ${task.recurrence}`} aria-label={`Repeats ${task.recurrence}`}><Icon name="repeat" size={13}/></span>}
      {task.priority !== "none" && <span className={`priority ${task.priority}`} title={`${task.priority} priority`} aria-label={`${task.priority} priority`}><Icon name="flag" size={13} /></span>}
    </div>
  );
}

export function CalendarView({ tasks, projects, tags, today, onAdd, onEdit, onToggle, busy }) {
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const grouped = useMemo(() => tasksByDate(tasks), [tasks]);
  const days = useMemo(() => monthDays(month), [month]);
  const selectedTasks = grouped.get(selectedDate) || [];
  const heading = monthLabel(month);

  function changeMonth(offset) {
    const next = moveMonth(month, offset);
    setMonth(next);
    setSelectedDate(next === today.slice(0, 7) ? today : `${next}-01`);
  }

  function selectDay(date) {
    setSelectedDate(date);
    if (date.slice(0, 7) !== month) setMonth(date.slice(0, 7));
  }

  return (
    <section className="calendar-view" aria-label="Task calendar">
      <div className="calendar-header">
        <h2 aria-live="polite">{heading}</h2>
        <div className="calendar-navigation">
          <button className="secondary calendar-arrow" type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><Icon name="chevronLeft" size={17} /></button>
          <button className="secondary" type="button" onClick={() => { setMonth(today.slice(0, 7)); setSelectedDate(today); }}>Today</button>
          <button className="secondary calendar-arrow" type="button" aria-label="Next month" onClick={() => changeMonth(1)}><Icon name="chevronRight" size={17} /></button>
        </div>
      </div>
      <div className="calendar-weekdays" aria-hidden="true">
        {weekdayNames.map(name => <span key={name}><span className="weekday-full">{name.slice(0,3)}</span><span className="weekday-short">{name.slice(0,2)}</span></span>)}
      </div>
      <div className="calendar-grid" role="list" aria-label={`Days of ${heading}`}>
        {days.map(day => {
          const dayTasks = grouped.get(day.date) || [];
          const label = dayLabel(day.date);
          return (
            <div key={day.date} role="listitem" aria-label={label} className={`calendar-day${day.inMonth ? "" : " outside-month"}${day.date === selectedDate ? " selected-day" : ""}`}>
              <div className="calendar-day-top">
                <button className={`calendar-day-number${day.date === today ? " current-day" : ""}`} type="button" aria-label={`Select ${label}, ${dayTasks.length} ${dayTasks.length === 1 ? "task" : "tasks"}`} aria-pressed={day.date === selectedDate} aria-current={day.date === today ? "date" : undefined} onClick={() => selectDay(day.date)}>{day.number}</button>
                <button className="icon-button calendar-day-add" type="button" aria-label={`Add task on ${label}`} title={`Add task on ${label}`} onClick={() => onAdd(day.date)}><Icon name="plus" size={14} /></button>
              </div>
              <div className="calendar-task-list">
                {dayTasks.map(task => <CalendarTask key={task.id} task={task} onEdit={onEdit} onToggle={onToggle} busy={busy === task.id} />)}
              </div>
              {dayTasks.length > 0 && <span className="calendar-mobile-count" aria-hidden="true">{dayTasks.length}</span>}
            </div>
          );
        })}
      </div>
      <section className="calendar-agenda" aria-labelledby="agenda-title">
        <div className="calendar-agenda-heading">
          <div><h2 id="agenda-title">{dayLabel(selectedDate)}</h2><p>{selectedTasks.length ? `${selectedTasks.length} ${selectedTasks.length === 1 ? "task" : "tasks"} scheduled` : "No tasks scheduled"}</p></div>
          <button className="secondary" type="button" onClick={() => onAdd(selectedDate)}><Icon name="plus" size={16} /> Add task</button>
        </div>
        {!!selectedTasks.length && <ul className="task-list">{selectedTasks.map(task => <TaskRow key={task.id} task={task} tags={tags} project={projects.find(p => p.id === task.projectId)} today={today} showProject onToggle={onToggle} onEdit={onEdit} busy={busy === task.id} />)}</ul>}
      </section>
    </section>
  );
}
