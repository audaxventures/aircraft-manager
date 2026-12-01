"use client";

import * as React from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DateInput } from "@/components/ui/date-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SlideOver } from "@/components/shared/slide-over";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { saveTodo, deleteTodo } from "@/lib/actions/todos";
import { cn } from "@/lib/utils";
import {
  TODO_PRIORITY_LABELS,
  TODO_STATUS_LABELS,
  type TodoCategoryDto,
  type TodoDto,
  type TodoPriority,
  type TodoStatus,
} from "@/lib/todos-shared";

interface TodoFormValue {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  dueDate: string;
  status: TodoStatus;
  priority: TodoPriority;
}

export interface TodoFormDefaults {
  dueDate?: string;
  status?: TodoStatus;
}

function toFormValue(todo: TodoDto | null, defaults: TodoFormDefaults): TodoFormValue {
  if (todo) {
    return {
      id: todo.id,
      title: todo.title,
      description: todo.description ?? "",
      categoryId: todo.categoryId ?? "",
      dueDate: todo.dueDate ?? "",
      status: todo.status,
      priority: todo.priority,
    };
  }
  return {
    id: "",
    title: "",
    description: "",
    categoryId: "",
    dueDate: defaults.dueDate ?? "",
    status: defaults.status ?? "TODO",
    priority: "NORMAL",
  };
}

interface TodoFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  todo: TodoDto | null;
  defaults?: TodoFormDefaults;
  categories: TodoCategoryDto[];
  onManageCategories: () => void;
}

const PRIORITIES: TodoPriority[] = ["LOW", "NORMAL", "HIGH"];

// The parent remounts this (via `key`) each time it opens, so state is
// initialised fresh from `todo`/`defaults` without a reset effect.
function TodoForm({ open, onOpenChange, todo, defaults = {}, categories, onManageCategories }: TodoFormProps) {
  const [value, setValue] = React.useState<TodoFormValue>(() => toFormValue(todo, defaults));
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const isEditing = !!value.id;
  // An archived category stays selectable on a to-do that already uses it.
  const categoryOptions = categories.filter((c) => !c.archived || c.id === value.categoryId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const result = await saveTodo({
      id: value.id || undefined,
      title: value.title,
      description: value.description,
      categoryId: value.categoryId || undefined,
      dueDate: value.dueDate,
      status: value.status,
      priority: value.priority,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast.success(isEditing ? "To-do updated" : "To-do added");
    onOpenChange(false);
  }

  async function handleDelete() {
    if (!value.id) return;
    setDeleting(true);
    const result = await deleteTodo(value.id);
    setDeleting(false);
    setConfirmDelete(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("To-do deleted");
    onOpenChange(false);
  }

  return (
    <>
      <SlideOver
        open={open}
        onOpenChange={onOpenChange}
        title={isEditing ? "Edit to-do" : "Add to-do"}
        description="Only you can see your to-dos."
        footer={
          <>
            {isEditing && (
              <Button
                type="button"
                variant="outline"
                className="mr-auto text-destructive hover:text-destructive"
                onClick={() => setConfirmDelete(true)}
                disabled={deleting}
              >
                <Trash2 /> Delete
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" form="todo-form" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </>
        }
      >
        <form id="todo-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="todo-title">Title</Label>
            <Input
              id="todo-title"
              value={value.title}
              onChange={(e) => setValue((v) => ({ ...v, title: e.target.value }))}
              placeholder="e.g. Renew insurance certificate"
              autoFocus={!isEditing}
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="todo-category">Category</Label>
              <button type="button" onClick={onManageCategories} className="text-xs font-medium text-primary hover:underline">
                Manage categories
              </button>
            </div>
            <Select
              value={value.categoryId || "none"}
              onValueChange={(categoryId) => setValue((v) => ({ ...v, categoryId: categoryId === "none" ? "" : categoryId }))}
            >
              <SelectTrigger id="todo-category">
                <SelectValue placeholder="No category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No category</SelectItem>
                {categoryOptions.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    <span className="mr-1.5 inline-block size-2.5 rounded-full align-middle" style={{ backgroundColor: c.color }} />
                    {c.name}
                    {c.archived ? " (archived)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="todo-due">Due date</Label>
              <DateInput id="todo-due" value={value.dueDate} onChange={(e) => setValue((v) => ({ ...v, dueDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="todo-status">Status</Label>
              <Select value={value.status} onValueChange={(status) => setValue((v) => ({ ...v, status: status as TodoStatus }))}>
                <SelectTrigger id="todo-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(TODO_STATUS_LABELS) as TodoStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {TODO_STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Priority</Label>
            <div className="flex w-fit items-center rounded-full border bg-card p-0.5" role="radiogroup" aria-label="Priority">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={value.priority === p}
                  onClick={() => setValue((v) => ({ ...v, priority: p }))}
                  className={cn(
                    "rounded-full px-3 py-1 text-sm font-medium transition-colors",
                    value.priority === p ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {TODO_PRIORITY_LABELS[p]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="todo-notes">Notes</Label>
            <Textarea
              id="todo-notes"
              rows={6}
              value={value.description}
              onChange={(e) => setValue((v) => ({ ...v, description: e.target.value }))}
              placeholder="Details, links, contacts…"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </form>
      </SlideOver>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this to-do?"
        description="This permanently deletes the to-do. To keep a record of it instead, mark it as done."
        pending={deleting}
        onConfirm={handleDelete}
      />
    </>
  );
}

export { TodoForm };
