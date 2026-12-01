"use client";

import * as React from "react";
import { CalendarClock, Flag } from "lucide-react";

import { cn } from "@/lib/utils";
import { dueLabel, dueState, localTodayKey, type TodoPriority } from "@/lib/todos-shared";

const noopSubscribe = () => () => {};

/**
 * The viewer's local "today" (YYYY-MM-DD). During server rendering and
 * hydration it uses `serverTodayKey`, then switches to the browser's own
 * local date, so due-date labels match the user's time zone without a
 * hydration mismatch.
 */
export function useTodayKey(serverTodayKey: string) {
  return React.useSyncExternalStore(noopSubscribe, () => localTodayKey(), () => serverTodayKey);
}

export function CategoryChip({ name, color, className }: { name: string | null; color: string | null; className?: string }) {
  if (!name) return null;
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 truncate rounded-full border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground",
        className
      )}
    >
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color ?? "#a3a3a3" }} />
      <span className="truncate">{name}</span>
    </span>
  );
}

const DUE_CLASSES = {
  overdue: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60",
  today: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/60",
  soon: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/60",
  later: "bg-secondary text-muted-foreground border-transparent",
  none: "bg-secondary text-muted-foreground border-transparent",
} as const;

export function DueBadge({ dueDate, todayKey, className }: { dueDate: string | null; todayKey: string; className?: string }) {
  if (!dueDate) return null;
  const state = dueState(dueDate, todayKey);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums",
        DUE_CLASSES[state],
        className
      )}
    >
      <CalendarClock className="size-3" />
      {dueLabel(dueDate, todayKey)}
    </span>
  );
}

export function PriorityFlag({ priority, withLabel = false }: { priority: TodoPriority; withLabel?: boolean }) {
  if (priority === "NORMAL" && !withLabel) return null;
  const tone =
    priority === "HIGH" ? "text-red-600 dark:text-red-400" : priority === "LOW" ? "text-muted-foreground" : "text-blue-600 dark:text-blue-400";
  const label = priority === "HIGH" ? "High" : priority === "LOW" ? "Low" : "Normal";
  return (
    <span className={cn("inline-flex items-center gap-1 text-[11px] font-medium", tone)} title={`${label} priority`}>
      <Flag className={cn("size-3", priority === "HIGH" && "fill-current")} />
      {withLabel || priority === "HIGH" ? label : null}
    </span>
  );
}
