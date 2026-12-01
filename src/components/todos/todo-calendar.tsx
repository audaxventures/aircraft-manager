"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, CalendarCheck, CalendarOff, Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CategoryChip, PriorityFlag } from "@/components/todos/todo-badges";
import { compareTodos, dueState, type TodoDto } from "@/lib/todos-shared";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function keyOf(d: Date) {
  return d.toISOString().slice(0, 10);
}

interface TodoCalendarProps {
  todos: TodoDto[];
  todayKey: string;
  onEdit: (todo: TodoDto) => void;
  onAddOnDate: (dateKey: string) => void;
}

function TodoCalendar({ todos, todayKey, onEdit, onAddOnDate }: TodoCalendarProps) {
  const [cursor, setCursor] = React.useState(() => ({
    year: Number(todayKey.slice(0, 4)),
    month: Number(todayKey.slice(5, 7)) - 1,
  }));
  const { year, month } = cursor;

  const byDate = React.useMemo(() => {
    const map = new Map<string, TodoDto[]>();
    for (const t of todos) {
      if (!t.dueDate) continue;
      const list = map.get(t.dueDate) ?? [];
      list.push(t);
      map.set(t.dueDate, list);
    }
    for (const list of map.values()) list.sort(compareTodos);
    return map;
  }, [todos]);

  const undated = todos.filter((t) => !t.dueDate && t.status !== "DONE").sort(compareTodos);
  const startWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const days = Array.from({ length: 42 }, (_, i) => new Date(Date.UTC(year, month, 1 - startWeekday + i)));

  function shift(delta: number) {
    setCursor(({ year: y, month: m }) => {
      const d = new Date(Date.UTC(y, m + delta, 1));
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
    });
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
      <div className="overflow-hidden rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-primary px-4 py-3 text-primary-foreground">
          <div className="flex items-center gap-3">
            <CalendarCheck className="size-5 shrink-0" />
            <div>
              <div className="text-sm font-semibold">
                {MONTHS[month]} {year}
              </div>
              <div className="text-xs text-primary-foreground/70">To-dos on their due dates · click a day to add one</div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
              onClick={() => shift(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
              onClick={() => setCursor({ year: Number(todayKey.slice(0, 4)), month: Number(todayKey.slice(5, 7)) - 1 })}
            >
              Today
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
              onClick={() => shift(1)}
              aria-label="Next month"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-7 border-b bg-secondary/30">
              {WEEKDAYS.map((d) => (
                <div key={d} className="px-2 py-2 text-center text-xs font-medium text-muted-foreground">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day) => {
                const key = keyOf(day);
                return (
                  <DayCell
                    key={key}
                    dateKey={key}
                    day={day.getUTCDate()}
                    items={byDate.get(key) ?? []}
                    inMonth={day.getUTCMonth() === month}
                    isToday={key === todayKey}
                    todayKey={todayKey}
                    onEdit={onEdit}
                    onAdd={() => onAddOnDate(key)}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <aside className="h-fit rounded-lg border bg-card">
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <CalendarOff className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">No due date</h2>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">{undated.length}</span>
        </div>
        {undated.length === 0 ? (
          <p className="px-4 py-4 text-xs text-muted-foreground">Every open to-do has a due date.</p>
        ) : (
          <ul className="divide-y">
            {undated.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => onEdit(t)} className="w-full px-4 py-2.5 text-left hover:bg-secondary/50">
                  <div className="text-sm font-medium text-foreground">{t.title}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <CategoryChip name={t.categoryName} color={t.categoryColor} />
                    <PriorityFlag priority={t.priority} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}

function Pill({ todo, todayKey, onEdit, size = "sm" }: { todo: TodoDto; todayKey: string; onEdit: (t: TodoDto) => void; size?: "sm" | "md" }) {
  const done = todo.status === "DONE";
  const overdue = !done && dueState(todo.dueDate, todayKey) === "overdue";
  const color = todo.categoryColor ?? "#64748b";
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onEdit(todo);
      }}
      title={`${todo.title}${todo.categoryName ? ` · ${todo.categoryName}` : ""}${done ? " · Done" : todo.status === "IN_PROGRESS" ? " · In progress" : ""}`}
      className={cn(
        "flex w-full items-center gap-1 truncate rounded text-left font-medium text-white",
        size === "sm" ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-1 text-xs",
        done && "line-through opacity-50",
        overdue && "ring-2 ring-red-500 ring-offset-1 ring-offset-card"
      )}
      style={{ backgroundColor: color }}
    >
      {done && <Check className="size-3 shrink-0" />}
      {todo.status === "IN_PROGRESS" && <span className="size-1.5 shrink-0 rounded-full bg-white/90" aria-hidden />}
      <span className="truncate">{todo.title}</span>
    </button>
  );
}

function DayCell({
  dateKey,
  day,
  items,
  inMonth,
  isToday,
  todayKey,
  onEdit,
  onAdd,
}: {
  dateKey: string;
  day: number;
  items: TodoDto[];
  inMonth: boolean;
  isToday: boolean;
  todayKey: string;
  onEdit: (t: TodoDto) => void;
  onAdd: () => void;
}) {
  const [overflowOpen, setOverflowOpen] = React.useState(false);
  const visible = items.slice(0, 3);
  const overflow = items.length - visible.length;

  return (
    <div
      onClick={onAdd}
      role="button"
      tabIndex={-1}
      aria-label={`Add to-do due ${dateKey}`}
      className={cn(
        "group min-h-[104px] cursor-pointer border-r border-b p-1.5 transition-colors last:border-r-0 hover:bg-secondary/30 [&:nth-child(7n)]:border-r-0",
        !inMonth && "bg-secondary/10"
      )}
    >
      <div className="mb-1 flex items-center justify-between">
        <div
          className={cn(
            "flex size-5 items-center justify-center rounded-full text-xs",
            isToday ? "bg-primary font-semibold text-primary-foreground" : inMonth ? "text-foreground" : "text-muted-foreground/50"
          )}
        >
          {day}
        </div>
        <span className="text-[11px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">+ Add</span>
      </div>
      <div className="space-y-1">
        {visible.map((t) => (
          <Pill key={t.id} todo={t} todayKey={todayKey} onEdit={onEdit} />
        ))}
        {overflow > 0 && (
          <Popover open={overflowOpen} onOpenChange={setOverflowOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                onClick={(e) => e.stopPropagation()}
                className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                +{overflow} more
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-64 space-y-1.5 p-2" align="start" onClick={(e) => e.stopPropagation()}>
              {items.map((t) => (
                <Pill
                  key={t.id}
                  todo={t}
                  todayKey={todayKey}
                  size="md"
                  onEdit={(todo) => {
                    setOverflowOpen(false);
                    onEdit(todo);
                  }}
                />
              ))}
            </PopoverContent>
          </Popover>
        )}
      </div>
    </div>
  );
}

export { TodoCalendar };
