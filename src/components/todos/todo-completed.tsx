"use client";

import * as React from "react";
import { CheckCircle2, ChevronDown, RotateCcw, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CategoryChip } from "@/components/todos/todo-badges";
import type { TodoDto } from "@/lib/todos-shared";

const INITIAL_VISIBLE = 8;

const completedFormatter = new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", year: "numeric" });

interface TodoCompletedProps {
  todos: TodoDto[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReopen: (todo: TodoDto) => void;
  onEdit: (todo: TodoDto) => void;
  onClearAll: () => void;
}

const TodoCompleted = React.forwardRef<HTMLElement, TodoCompletedProps>(function TodoCompleted(
  { todos, open, onOpenChange, onReopen, onEdit, onClearAll },
  ref
) {
  const [showAll, setShowAll] = React.useState(false);
  const visible = showAll ? todos : todos.slice(0, INITIAL_VISIBLE);

  return (
    <section ref={ref} className="scroll-mt-6 overflow-hidden rounded-lg border bg-card shadow-sm">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-secondary/30"
      >
        <div className="flex items-center gap-3">
          <div className="flex size-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-300">
            <CheckCircle2 className="size-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-foreground">Completed tasks</div>
            <div className="text-xs text-muted-foreground">
              {todos.length === 0 ? "Nothing completed yet" : `${todos.length} completed · most recent first`}
            </div>
          </div>
        </div>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && todos.length > 0 && (
        <div className="border-t">
          <ul className="divide-y">
            {visible.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => onReopen(t)}
                  className="group flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white hover:bg-secondary hover:text-foreground"
                  aria-label={`Reopen "${t.title}"`}
                  title="Reopen"
                >
                  <CheckCircle2 className="size-5 group-hover:hidden" />
                  <RotateCcw className="hidden size-3 group-hover:block" />
                </button>
                <button type="button" onClick={() => onEdit(t)} className="min-w-0 flex-1 text-left">
                  <div className="truncate text-sm text-muted-foreground line-through decoration-muted-foreground/50">{t.title}</div>
                </button>
                <div className="hidden shrink-0 sm:block">
                  <CategoryChip name={t.categoryName} color={t.categoryColor} />
                </div>
                <div className="w-28 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                  {t.completedAt ? completedFormatter.format(new Date(t.completedAt)) : ""}
                </div>
                <Button variant="ghost" size="sm" className="hidden h-7 shrink-0 px-2 text-xs md:inline-flex" onClick={() => onReopen(t)}>
                  <RotateCcw className="size-3" /> Reopen
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2 border-t px-4 py-2">
            {todos.length > INITIAL_VISIBLE ? (
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setShowAll((v) => !v)}>
                {showAll ? "Show fewer" : `Show all ${todos.length}`}
              </Button>
            ) : (
              <span />
            )}
            <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive hover:text-destructive" onClick={onClearAll}>
              <Trash2 className="size-3" /> Clear completed
            </Button>
          </div>
        </div>
      )}
    </section>
  );
});

export { TodoCompleted };
