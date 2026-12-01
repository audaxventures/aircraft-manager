"use client";

import * as React from "react";
import { toast } from "sonner";
import { AlertTriangle, CalendarDays, CalendarRange, CircleDashed, Kanban, ListTodo, Plus, Search, Tags, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCard } from "@/components/shared/kpi-card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { TodoBoard } from "@/components/todos/todo-board";
import { TodoCalendar } from "@/components/todos/todo-calendar";
import { TodoCompleted } from "@/components/todos/todo-completed";
import { TodoForm, type TodoFormDefaults } from "@/components/todos/todo-form";
import { TodoCategoriesManager } from "@/components/todos/todo-categories-manager";
import { useTodayKey } from "@/components/todos/todo-badges";
import { clearCompletedTodos, setTodoStatus } from "@/lib/actions/todos";
import {
  TODO_PRIORITY_LABELS,
  TODO_STATUS_LABELS,
  compareTodos,
  daysBetweenKeys,
  type TodoCategoryDto,
  type TodoDto,
  type TodoPriority,
  type TodoStatus,
} from "@/lib/todos-shared";

export type TodoView = "board" | "calendar";

interface TodosViewProps {
  open: TodoDto[];
  completed: TodoDto[];
  categories: TodoCategoryDto[];
  initialView: TodoView;
  serverTodayKey: string;
}

type Lists = { open: TodoDto[]; completed: TodoDto[] };
type StatusChange = { id: string; status: TodoStatus };

function applyStatus(lists: Lists, change: StatusChange): Lists {
  const todo = lists.open.find((t) => t.id === change.id) ?? lists.completed.find((t) => t.id === change.id);
  if (!todo) return lists;
  const updated: TodoDto = {
    ...todo,
    status: change.status,
    completedAt: change.status === "DONE" ? new Date().toISOString() : null,
  };
  const open = lists.open.filter((t) => t.id !== change.id);
  const completed = lists.completed.filter((t) => t.id !== change.id);
  return change.status === "DONE" ? { open, completed: [updated, ...completed] } : { open: [...open, updated], completed };
}

function TodosView({ open, completed, categories, initialView, serverTodayKey }: TodosViewProps) {
  const todayKey = useTodayKey(serverTodayKey);
  const [view, setView] = React.useState<TodoView>(initialView);
  const [lists, applyOptimistic] = React.useOptimistic<Lists, StatusChange>({ open, completed }, applyStatus);
  const [, startTransition] = React.useTransition();

  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [priorityFilter, setPriorityFilter] = React.useState<"all" | TodoPriority>("all");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TodoDto | null>(null);
  const [formDefaults, setFormDefaults] = React.useState<TodoFormDefaults>({});
  const [formKey, setFormKey] = React.useState(0);
  const [categoriesOpen, setCategoriesOpen] = React.useState(false);
  const [completedOpen, setCompletedOpen] = React.useState(true);
  const [confirmClear, setConfirmClear] = React.useState(false);
  const [clearing, setClearing] = React.useState(false);
  const completedRef = React.useRef<HTMLElement>(null);

  function changeView(next: TodoView) {
    setView(next);
    const url = new URL(window.location.href);
    if (next === "board") url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    window.history.replaceState(null, "", url);
  }

  function openNew(defaults: TodoFormDefaults = {}) {
    setEditing(null);
    setFormDefaults(defaults);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  function openEdit(todo: TodoDto) {
    setEditing(todo);
    setFormDefaults({});
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  function move(todo: TodoDto, status: TodoStatus, { undoable = true } = {}) {
    const previous = todo.status;
    startTransition(async () => {
      applyOptimistic({ id: todo.id, status });
      const result = await setTodoStatus(todo.id, status);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (!undoable) return;
      const message =
        status === "DONE" ? `Completed "${todo.title}"` : previous === "DONE" ? `Reopened "${todo.title}"` : `Moved to ${TODO_STATUS_LABELS[status]}`;
      toast.success(message, {
        action: { label: "Undo", onClick: () => move({ ...todo, status }, previous, { undoable: false }) },
      });
    });
  }

  async function handleClearCompleted() {
    setClearing(true);
    const result = await clearCompletedTodos();
    setClearing(false);
    setConfirmClear(false);
    if (!result.ok) toast.error(result.error);
    else toast.success("Completed to-dos cleared");
  }

  const matches = React.useCallback(
    (t: TodoDto) => {
      if (categoryFilter === "none" ? t.categoryId !== null : categoryFilter !== "all" && t.categoryId !== categoryFilter) return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      const q = search.trim().toLowerCase();
      if (q && !t.title.toLowerCase().includes(q) && !(t.description ?? "").toLowerCase().includes(q)) return false;
      return true;
    },
    [categoryFilter, priorityFilter, search]
  );

  const filteredOpen = React.useMemo(() => lists.open.filter(matches).sort(compareTodos), [lists.open, matches]);
  const filteredCompleted = React.useMemo(() => lists.completed.filter(matches), [lists.completed, matches]);
  const filtersActive = search !== "" || categoryFilter !== "all" || priorityFilter !== "all";

  const stats = React.useMemo(() => {
    let inProgress = 0;
    let overdue = 0;
    let dueThisWeek = 0;
    for (const t of lists.open) {
      if (t.status === "IN_PROGRESS") inProgress++;
      if (t.dueDate) {
        const days = daysBetweenKeys(todayKey, t.dueDate);
        if (days < 0) overdue++;
        else if (days <= 6) dueThisWeek++;
      }
    }
    return { open: lists.open.length, inProgress, overdue, dueThisWeek };
  }, [lists.open, todayKey]);

  const activeCategories = categories.filter((c) => !c.archived);

  return (
    <div>
      <PageHeader
        title="To Do's"
        description="Your private task list: plan, track and tick things off."
        icon={ListTodo}
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="flex items-center rounded-full border bg-card p-0.5" role="tablist" aria-label="View">
              {(
                [
                  { key: "board", label: "Board", icon: Kanban },
                  { key: "calendar", label: "Calendar", icon: CalendarDays },
                ] as const
              ).map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={view === key}
                  onClick={() => changeView(key)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium transition-colors",
                    view === key ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="size-4" />
                  {label}
                </button>
              ))}
            </div>
            <Button className="rounded-full" onClick={() => openNew()}>
              <Plus /> Add to-do
            </Button>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard orientation="horizontal" label="Open" value={stats.open} accent="blue" icon={ListTodo} />
        <KpiCard orientation="horizontal" label="In progress" value={stats.inProgress} accent="amber" icon={CircleDashed} />
        <KpiCard
          orientation="horizontal"
          label="Overdue"
          value={stats.overdue}
          sublabel={stats.overdue > 0 ? "Needs attention" : "All on track"}
          accent={stats.overdue > 0 ? "violet" : "emerald"}
          icon={AlertTriangle}
        />
        <KpiCard orientation="horizontal" label="Due in next 7 days" value={stats.dueThisWeek} accent="teal" icon={CalendarRange} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search to-dos"
            aria-label="Search to-dos"
            className="h-8 pl-8"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="h-8 w-44" aria-label="Category">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {activeCategories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                <span className="mr-1.5 inline-block size-2.5 rounded-full align-middle" style={{ backgroundColor: c.color }} />
                {c.name}
              </SelectItem>
            ))}
            <SelectItem value="none">No category</SelectItem>
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={(v) => setPriorityFilter(v as "all" | TodoPriority)}>
          <SelectTrigger className="h-8 w-36" aria-label="Priority">
            <SelectValue placeholder="All priorities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            {(["HIGH", "NORMAL", "LOW"] as const).map((p) => (
              <SelectItem key={p} value={p}>
                {TODO_PRIORITY_LABELS[p]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filtersActive && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs"
            onClick={() => {
              setSearch("");
              setCategoryFilter("all");
              setPriorityFilter("all");
            }}
          >
            <X className="size-3.5" /> Clear filters
          </Button>
        )}
        <Button variant="outline" size="sm" className="ml-auto h-8" onClick={() => setCategoriesOpen(true)}>
          <Tags /> Categories
        </Button>
      </div>

      <div className="space-y-6">
        {view === "board" ? (
          <TodoBoard
            todos={filteredOpen}
            todayKey={todayKey}
            completedCount={filteredCompleted.length}
            onMove={move}
            onEdit={openEdit}
            onAdd={(status) => openNew({ status })}
            onShowCompleted={() => {
              setCompletedOpen(true);
              requestAnimationFrame(() => completedRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
            }}
          />
        ) : (
          <TodoCalendar
            todos={filteredOpen}
            todayKey={todayKey}
            onEdit={openEdit}
            onAddOnDate={(dueDate) => openNew({ dueDate })}
          />
        )}

        <TodoCompleted
          ref={completedRef}
          todos={filteredCompleted}
          open={completedOpen}
          onOpenChange={setCompletedOpen}
          onReopen={(t) => move(t, "TODO")}
          onEdit={openEdit}
          onClearAll={() => setConfirmClear(true)}
        />
      </div>

      <TodoForm
        key={formKey}
        open={formOpen}
        onOpenChange={setFormOpen}
        todo={editing}
        defaults={formDefaults}
        categories={categories}
        onManageCategories={() => setCategoriesOpen(true)}
      />
      <TodoCategoriesManager open={categoriesOpen} onOpenChange={setCategoriesOpen} categories={categories} />
      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear all completed to-dos?"
        description="This permanently deletes every completed to-do in your list. Open to-dos aren't affected."
        confirmLabel="Clear completed"
        pendingLabel="Clearing…"
        pending={clearing}
        onConfirm={handleClearCompleted}
      />
    </div>
  );
}

export { TodosView };
