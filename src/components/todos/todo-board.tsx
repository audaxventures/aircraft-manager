"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { Check, CheckCircle2, Circle, CircleDashed, Ellipsis, GripVertical, Pencil, Plus, StickyNote } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CategoryChip, DueBadge, PriorityFlag } from "@/components/todos/todo-badges";
import { TODO_STATUS_LABELS, dueState, type TodoDto, type TodoStatus } from "@/lib/todos-shared";

type Column = { status: Exclude<TodoStatus, "DONE">; title: string; icon: typeof Circle; accent: string };

const COLUMNS: Column[] = [
  { status: "TODO", title: "To do", icon: Circle, accent: "bg-blue-500" },
  { status: "IN_PROGRESS", title: "In progress", icon: CircleDashed, accent: "bg-amber-500" },
];

interface TodoBoardProps {
  todos: TodoDto[];
  todayKey: string;
  completedCount: number;
  onMove: (todo: TodoDto, status: TodoStatus) => void;
  onEdit: (todo: TodoDto) => void;
  onAdd: (status: TodoStatus) => void;
  onShowCompleted: () => void;
}

function TodoBoard({ todos, todayKey, completedCount, onMove, onEdit, onAdd, onShowCompleted }: TodoBoardProps) {
  const [activeId, setActiveId] = React.useState<string | null>(null);
  // Stable id so dnd-kit's accessibility ids match between server and client render.
  const dndId = React.useId();
  const sensors = useSensors(
    // A small movement threshold keeps a plain click opening the to-do.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    // Space picks up / drops a card; Enter is left free to open it.
    useSensor(KeyboardSensor, { keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] } })
  );

  const active = activeId ? todos.find((t) => t.id === activeId) ?? null : null;

  function handleDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
  }

  function handleDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const todo = todos.find((t) => t.id === e.active.id);
    const target = e.over?.id as TodoStatus | undefined;
    if (!todo || !target || target === todo.status) return;
    onMove(todo, target);
  }

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_280px]">
        {COLUMNS.map((col) => {
          const items = todos.filter((t) => t.status === col.status);
          return (
            <BoardColumn key={col.status} column={col} count={items.length} onAdd={() => onAdd(col.status)}>
              {items.length === 0 ? (
                <p className="rounded-md border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                  {col.status === "TODO" ? "Nothing to do. Add a to-do or drag one here." : "Drag a to-do here when you start on it."}
                </p>
              ) : (
                items.map((todo) => (
                  <DraggableCard key={todo.id} todo={todo} todayKey={todayKey} onMove={onMove} onEdit={onEdit} hidden={todo.id === activeId} />
                ))
              )}
            </BoardColumn>
          );
        })}
        <DoneDropZone completedCount={completedCount} dragging={activeId !== null} onShowCompleted={onShowCompleted} />
      </div>

      <DragOverlay dropAnimation={null}>
        {active ? <TodoCard todo={active} todayKey={todayKey} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function BoardColumn({
  column,
  count,
  onAdd,
  children,
}: {
  column: Column;
  count: number;
  onAdd: () => void;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.status });
  const Icon = column.icon;
  return (
    <section
      ref={setNodeRef}
      aria-label={`${column.title} column`}
      className={cn(
        "flex min-h-[220px] flex-col rounded-lg border bg-secondary/30 transition-colors",
        isOver && "border-primary/50 bg-primary/5 ring-2 ring-primary/20"
      )}
    >
      <header className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className={cn("size-2 rounded-full", column.accent)} />
          <Icon className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">{column.title}</h2>
          <span className="rounded-full bg-card px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">{count}</span>
        </div>
        <Button variant="ghost" size="icon" className="size-7" onClick={onAdd} aria-label={`Add to-do to ${column.title}`}>
          <Plus className="size-4" />
        </Button>
      </header>
      <div className="flex flex-1 flex-col gap-2 p-2">{children}</div>
    </section>
  );
}

function DoneDropZone({
  completedCount,
  dragging,
  onShowCompleted,
}: {
  completedCount: number;
  dragging: boolean;
  onShowCompleted: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: "DONE" });
  return (
    <section
      ref={setNodeRef}
      aria-label="Done drop zone"
      className={cn(
        "flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-4 text-center transition-colors md:col-span-2 xl:col-span-1",
        isOver
          ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30"
          : dragging
            ? "border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/10"
            : "border-border bg-card"
      )}
    >
      <div className="flex size-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-300">
        <CheckCircle2 className="size-5" />
      </div>
      <div className="text-sm font-semibold text-foreground">Done</div>
      <p className="text-xs text-muted-foreground">
        {dragging ? "Drop to mark complete" : "Drag a card here, or tick its circle, to mark it done."}
      </p>
      {completedCount > 0 && !dragging && (
        <button type="button" onClick={onShowCompleted} className="text-xs font-medium text-primary hover:underline">
          {completedCount} completed · view
        </button>
      )}
    </section>
  );
}

function DraggableCard({
  todo,
  todayKey,
  onMove,
  onEdit,
  hidden,
}: {
  todo: TodoDto;
  todayKey: string;
  onMove: (todo: TodoDto, status: TodoStatus) => void;
  onEdit: (todo: TodoDto) => void;
  hidden: boolean;
}) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id: todo.id });
  return (
    <div ref={setNodeRef} className={cn(hidden && "opacity-30")}>
      <TodoCard todo={todo} todayKey={todayKey} onMove={onMove} onEdit={onEdit} dragHandleProps={{ ...listeners, ...attributes }} />
    </div>
  );
}

function TodoCard({
  todo,
  todayKey,
  onMove,
  onEdit,
  dragHandleProps,
  overlay,
}: {
  todo: TodoDto;
  todayKey: string;
  onMove?: (todo: TodoDto, status: TodoStatus) => void;
  onEdit?: (todo: TodoDto) => void;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
  overlay?: boolean;
}) {
  const overdue = dueState(todo.dueDate, todayKey) === "overdue";
  const otherStatus: TodoStatus = todo.status === "TODO" ? "IN_PROGRESS" : "TODO";

  return (
    <div
      {...dragHandleProps}
      role="button"
      tabIndex={0}
      aria-label={`${todo.title}. ${TODO_STATUS_LABELS[todo.status]}. Press space to pick up and move.`}
      onClick={() => onEdit?.(todo)}
      onKeyDown={(e) => {
        dragHandleProps?.onKeyDown?.(e);
        if (e.key === "Enter") onEdit?.(todo);
      }}
      className={cn(
        "group relative cursor-grab touch-manipulation rounded-md border bg-card p-3 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 active:cursor-grabbing",
        overdue && "border-l-4 border-l-red-500",
        overlay && "rotate-1 cursor-grabbing shadow-lg ring-2 ring-primary/30"
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onMove?.(todo, "DONE");
          }}
          className="group/check mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-muted-foreground/40 text-transparent transition-colors hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-950/40"
          aria-label={`Mark "${todo.title}" done`}
          title="Mark done"
        >
          <Check className="size-3" strokeWidth={3} />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm leading-snug font-medium break-words text-foreground">{todo.title}</p>
            <div className="-mt-1 -mr-1 flex shrink-0 items-center">
              <GripVertical className="size-4 text-muted-foreground/40 opacity-0 transition-opacity group-hover:opacity-100" />
              {!overlay && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`More actions for "${todo.title}"`}
                    >
                      <Ellipsis className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenuItem onSelect={() => onMove?.(todo, otherStatus)}>
                      {otherStatus === "IN_PROGRESS" ? <CircleDashed /> : <Circle />} Move to {TODO_STATUS_LABELS[otherStatus]}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => onMove?.(todo, "DONE")}>
                      <CheckCircle2 /> Mark done
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => onEdit?.(todo)}>
                      <Pencil /> Edit
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>

          {todo.description && <p className="mt-1 line-clamp-2 text-xs whitespace-pre-line text-muted-foreground">{todo.description}</p>}

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <CategoryChip name={todo.categoryName} color={todo.categoryColor} />
            <DueBadge dueDate={todo.dueDate} todayKey={todayKey} />
            <PriorityFlag priority={todo.priority} />
            {todo.description && <StickyNote className="size-3 text-muted-foreground" aria-label="Has notes" />}
          </div>
        </div>
      </div>
    </div>
  );
}

export { TodoBoard, TodoCard };
