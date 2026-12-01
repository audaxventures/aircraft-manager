"use client";

import * as React from "react";
import { toast } from "sonner";
import { Archive, ArchiveRestore, Check, Pencil, Plus, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SlideOver } from "@/components/shared/slide-over";
import { saveTodoCategory, setTodoCategoryArchived } from "@/lib/actions/todos";
import { cn } from "@/lib/utils";
import { TODO_CATEGORY_PALETTE, type TodoCategoryDto } from "@/lib/todos-shared";

interface TodoCategoriesManagerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: TodoCategoryDto[];
}

function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {TODO_CATEGORY_PALETTE.map((swatch) => (
        <button
          key={swatch}
          type="button"
          onClick={() => onChange(swatch)}
          className="flex size-6 items-center justify-center rounded-full"
          style={{ backgroundColor: swatch, boxShadow: value === swatch ? `0 0 0 2px var(--background), 0 0 0 4px ${swatch}` : undefined }}
          aria-label={`Colour ${swatch}`}
          aria-pressed={value === swatch}
        >
          {value === swatch && <Check className="size-3 text-white" />}
        </button>
      ))}
    </div>
  );
}

function CategoryEditor({
  initial,
  onDone,
  submitLabel,
}: {
  initial?: TodoCategoryDto;
  onDone: () => void;
  submitLabel: string;
}) {
  const [name, setName] = React.useState(initial?.name ?? "");
  const [color, setColor] = React.useState(initial?.color ?? TODO_CATEGORY_PALETTE[0]);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const result = await saveTodoCategory({ id: initial?.id, name, color });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast.success(initial ? "Category updated" : "Category added");
    if (!initial) {
      setName("");
    }
    onDone();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5 rounded-lg border bg-secondary/30 p-3">
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Category name" aria-label="Category name" required />
      <ColorPicker value={color} onChange={setColor} />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        {initial && (
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            <X /> Cancel
          </Button>
        )}
        <Button type="submit" size="sm" disabled={saving}>
          {initial ? <Check /> : <Plus />} {saving ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function TodoCategoriesManager({ open, onOpenChange, categories }: TodoCategoriesManagerProps) {
  const [editingId, setEditingId] = React.useState<string | null>(null);

  async function toggleArchive(c: TodoCategoryDto) {
    const result = await setTodoCategoryArchived(c.id, !c.archived);
    if (!result.ok) toast.error(result.error);
    else toast.success(c.archived ? "Category restored" : "Category archived");
  }

  return (
    <SlideOver
      open={open}
      onOpenChange={onOpenChange}
      title="To-do categories"
      description="Your categories are private to you. Archiving one hides it from new to-dos and filters; existing to-dos keep it."
    >
      <div className="space-y-5">
        <CategoryEditor onDone={() => {}} submitLabel="Add category" />

        {categories.length === 0 ? (
          <p className="text-sm text-muted-foreground">No categories yet. Add one above, e.g. Maintenance, Admin or Crew.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card">
            {categories.map((c) =>
              editingId === c.id ? (
                <li key={c.id} className="p-2">
                  <CategoryEditor initial={c} onDone={() => setEditingId(null)} submitLabel="Save" />
                </li>
              ) : (
                <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                    <span className={cn("truncate", c.archived && "text-muted-foreground line-through")}>{c.name}</span>
                    {c.archived && <Badge variant="outline">Archived</Badge>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button variant="ghost" size="icon" className="size-7" onClick={() => setEditingId(c.id)} aria-label={`Edit ${c.name}`}>
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => toggleArchive(c)}
                      aria-label={c.archived ? `Restore ${c.name}` : `Archive ${c.name}`}
                      title={c.archived ? "Restore" : "Archive"}
                    >
                      {c.archived ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />}
                    </Button>
                  </div>
                </li>
              )
            )}
          </ul>
        )}
      </div>
    </SlideOver>
  );
}

export { TodoCategoriesManager };
