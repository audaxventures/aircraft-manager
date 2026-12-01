// Client-safe to-do types and helpers (no Prisma imports).

export type TodoStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type TodoPriority = "LOW" | "NORMAL" | "HIGH";

export interface TodoDto {
  id: string;
  title: string;
  description: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  /** Date-only "YYYY-MM-DD", or null when the to-do has no due date. */
  dueDate: string | null;
  status: TodoStatus;
  priority: TodoPriority;
  completedAt: string | null;
  createdAt: string;
}

export interface TodoCategoryDto {
  id: string;
  name: string;
  color: string;
  sortOrder: number;
  archived: boolean;
}

export const TODO_STATUS_LABELS: Record<TodoStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  DONE: "Done",
};

export const TODO_PRIORITY_LABELS: Record<TodoPriority, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
};

export const TODO_CATEGORY_PALETTE = [
  "#2a78d6",
  "#008300",
  "#e87ba4",
  "#eda100",
  "#1baf7a",
  "#eb6834",
  "#4a3aa7",
  "#e34948",
];

/** Today's date as "YYYY-MM-DD" in the viewer's local time zone. */
export function localTodayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Whole days from `fromKey` to `toKey` (both "YYYY-MM-DD"). */
export function daysBetweenKeys(fromKey: string, toKey: string): number {
  return Math.round((Date.parse(`${toKey}T00:00:00Z`) - Date.parse(`${fromKey}T00:00:00Z`)) / 86400000);
}

export type DueState = "overdue" | "today" | "soon" | "later" | "none";

export function dueState(dueDate: string | null, todayKey: string): DueState {
  if (!dueDate) return "none";
  const days = daysBetweenKeys(todayKey, dueDate);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  if (days <= 3) return "soon";
  return "later";
}

export function dueLabel(dueDate: string | null, todayKey: string): string {
  if (!dueDate) return "No due date";
  const days = daysBetweenKeys(todayKey, dueDate);
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days === -1) return "1 day overdue";
  if (days < 0) return `${-days} days overdue`;
  const formatted = new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${dueDate}T00:00:00Z`)
  );
  return days <= 6 ? `Due ${formatted} (${days}d)` : `Due ${formatted}`;
}

const PRIORITY_RANK: Record<TodoPriority, number> = { HIGH: 0, NORMAL: 1, LOW: 2 };

/** Open to-dos ordered by urgency: earliest due date first (no date last), then priority, then oldest. */
export function compareTodos(a: TodoDto, b: TodoDto): number {
  if (a.dueDate !== b.dueDate) {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  if (a.priority !== b.priority) return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  return a.createdAt < b.createdAt ? -1 : 1;
}
