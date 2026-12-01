"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";

type ActionResult = { ok: true } | { ok: false; error: string };

// To-dos are private: every action resolves the signed-in user and only
// ever touches rows whose userId matches, so one user can't read or change
// another's to-dos even by calling an action with someone else's id.
async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id || null;
}

function revalidate() {
  revalidatePath("/todos");
  revalidatePath("/");
}

const NOT_SIGNED_IN: ActionResult = { ok: false, error: "You need to be signed in." };
const NOT_FOUND: ActionResult = { ok: false, error: "That to-do no longer exists." };

const todoSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "Title is required").max(200, "Title is too long"),
  description: z.string().max(5000).optional(),
  categoryId: z.string().optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid due date")
    .optional()
    .or(z.literal("")),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).default("TODO"),
  priority: z.enum(["LOW", "NORMAL", "HIGH"]).default("NORMAL"),
});

export async function saveTodo(input: unknown): Promise<ActionResult> {
  const userId = await currentUserId();
  if (!userId) return NOT_SIGNED_IN;

  const parsed = todoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const { id, title, description, categoryId, dueDate, status, priority } = parsed.data;

  if (categoryId) {
    const owned = await prisma.todoCategory.count({ where: { id: categoryId, userId } });
    if (!owned) return { ok: false, error: "Select a valid category." };
  }

  const data = {
    title,
    description: description?.trim() || null,
    categoryId: categoryId || null,
    dueDate: dueDate ? new Date(`${dueDate}T00:00:00Z`) : null,
    status,
    priority,
  };

  if (id) {
    const existing = await prisma.todo.findFirst({ where: { id, userId }, select: { status: true, completedAt: true } });
    if (!existing) return NOT_FOUND;
    const completedAt = status === "DONE" ? existing.completedAt ?? new Date() : null;
    await prisma.todo.update({ where: { id }, data: { ...data, completedAt } });
  } else {
    await prisma.todo.create({ data: { ...data, userId, completedAt: status === "DONE" ? new Date() : null } });
  }

  revalidate();
  return { ok: true };
}

const statusSchema = z.enum(["TODO", "IN_PROGRESS", "DONE"]);

export async function setTodoStatus(id: string, status: unknown): Promise<ActionResult> {
  const userId = await currentUserId();
  if (!userId) return NOT_SIGNED_IN;
  const parsed = statusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, error: "Invalid status" };

  const result = await prisma.todo.updateMany({
    where: { id, userId },
    data: { status: parsed.data, completedAt: parsed.data === "DONE" ? new Date() : null },
  });
  if (result.count === 0) return NOT_FOUND;

  revalidate();
  return { ok: true };
}

export async function deleteTodo(id: string): Promise<ActionResult> {
  const userId = await currentUserId();
  if (!userId) return NOT_SIGNED_IN;
  await prisma.todo.deleteMany({ where: { id, userId } });
  revalidate();
  return { ok: true };
}

export async function clearCompletedTodos(): Promise<ActionResult> {
  const userId = await currentUserId();
  if (!userId) return NOT_SIGNED_IN;
  await prisma.todo.deleteMany({ where: { userId, status: "DONE" } });
  revalidate();
  return { ok: true };
}

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Name is required").max(60, "Name is too long"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour"),
});

export async function saveTodoCategory(input: unknown): Promise<ActionResult> {
  const userId = await currentUserId();
  if (!userId) return NOT_SIGNED_IN;
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const { id, name, color } = parsed.data;

  try {
    if (id) {
      const result = await prisma.todoCategory.updateMany({ where: { id, userId }, data: { name, color } });
      if (result.count === 0) return { ok: false, error: "That category no longer exists." };
    } else {
      const count = await prisma.todoCategory.count({ where: { userId } });
      await prisma.todoCategory.create({ data: { userId, name, color, sortOrder: count } });
    }
  } catch {
    return { ok: false, error: "You already have a category with that name." };
  }

  revalidate();
  return { ok: true };
}

export async function setTodoCategoryArchived(id: string, archived: boolean): Promise<ActionResult> {
  const userId = await currentUserId();
  if (!userId) return NOT_SIGNED_IN;
  await prisma.todoCategory.updateMany({ where: { id, userId }, data: { archived } });
  revalidate();
  return { ok: true };
}
