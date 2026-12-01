"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, ChevronRight, ListTodo, Plus } from "lucide-react";

import { cn } from "@/lib/utils";
import { CategoryChip, DueBadge, PriorityFlag, useTodayKey } from "@/components/todos/todo-badges";
import { setTodoStatus } from "@/lib/actions/todos";
import { dueState, type TodoDto } from "@/lib/todos-shared";

interface UpcomingTodosProps {
  todos: TodoDto[];
  serverTodayKey: string;
}

function UpcomingTodos({ todos, serverTodayKey }: UpcomingTodosProps) {
  const todayKey = useTodayKey(serverTodayKey);
  const [visible, hide] = React.useOptimistic(todos, (list: TodoDto[], id: string) => list.filter((t) => t.id !== id));
  const [, startTransition] = React.useTransition();

  function complete(todo: TodoDto) {
    startTransition(async () => {
      hide(todo.id);
      const result = await setTodoStatus(todo.id, "DONE");
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Completed "${todo.title}"`, {
        action: {
          label: "Undo",
          onClick: () => startTransition(async () => void (await setTodoStatus(todo.id, todo.status))),
        },
      });
    });
  }

  return (
    <section className="mb-6 overflow-hidden rounded-lg border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-3 bg-primary px-4 py-3 text-primary-foreground">
        <div className="flex items-center gap-3">
          <ListTodo className="size-5 shrink-0" />
          <div>
            <h2 className="text-sm font-semibold">Up next</h2>
            <p className="text-xs text-primary-foreground/70">Your to-dos coming due soonest</p>
          </div>
        </div>
        <Link
          href="/todos"
          className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-medium hover:bg-white/25"
        >
          View all <ChevronRight className="size-3.5" />
        </Link>
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5">
          <p className="text-sm text-muted-foreground">Nothing coming due. You&apos;re all caught up.</p>
          <Link href="/todos" className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            <Plus className="size-4" /> Add a to-do
          </Link>
        </div>
      ) : (
        <ul className="divide-y">
          {visible.map((t) => {
            const overdue = dueState(t.dueDate, todayKey) === "overdue";
            return (
              <li key={t.id} className={cn("flex items-center gap-3 px-4 py-2.5", overdue && "bg-red-50/50 dark:bg-red-950/10")}>
                <button
                  type="button"
                  onClick={() => complete(t)}
                  className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-muted-foreground/40 text-transparent transition-colors hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-950/40"
                  aria-label={`Mark "${t.title}" done`}
                  title="Mark done"
                >
                  <Check className="size-3" strokeWidth={3} />
                </button>
                <Link href="/todos" className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-foreground hover:underline">{t.title}</div>
                  {t.status === "IN_PROGRESS" && <div className="text-[11px] text-amber-600 dark:text-amber-400">In progress</div>}
                </Link>
                <div className="hidden shrink-0 items-center gap-2 sm:flex">
                  <CategoryChip name={t.categoryName} color={t.categoryColor} />
                  <PriorityFlag priority={t.priority} />
                </div>
                <DueBadge dueDate={t.dueDate} todayKey={todayKey} className="shrink-0" />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export { UpcomingTodos };
