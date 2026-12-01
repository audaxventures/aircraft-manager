import { prisma } from "@/lib/db";
import type { TodoCategoryDto, TodoDto } from "@/lib/todos-shared";

// Every query here takes the signed-in user's id and filters on it: to-dos
// are private, so nothing in this module ever reads across users.

const COMPLETED_LIMIT = 200;

type TodoRow = Awaited<ReturnType<typeof findTodos>>[number];

function findTodos(userId: string, where: object, take?: number) {
  return prisma.todo.findMany({
    where: { userId, ...where },
    include: { category: { select: { name: true, color: true } } },
    orderBy: [{ completedAt: "desc" }, { dueDate: "asc" }, { createdAt: "asc" }],
    ...(take ? { take } : {}),
  });
}

function toDto(t: TodoRow): TodoDto {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    categoryId: t.categoryId,
    categoryName: t.category?.name ?? null,
    categoryColor: t.category?.color ?? null,
    dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
    status: t.status,
    priority: t.priority,
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
  };
}

export async function getTodosForUser(userId: string): Promise<{ open: TodoDto[]; completed: TodoDto[] }> {
  const [open, completed] = await Promise.all([
    findTodos(userId, { status: { not: "DONE" } }),
    findTodos(userId, { status: "DONE" }, COMPLETED_LIMIT),
  ]);
  return { open: open.map(toDto), completed: completed.map(toDto) };
}

/** Open to-dos that have a due date, soonest first (overdue included), for the dashboard. */
export async function getUpcomingTodos(userId: string, limit = 5): Promise<TodoDto[]> {
  const rows = await prisma.todo.findMany({
    where: { userId, status: { not: "DONE" }, dueDate: { not: null } },
    include: { category: { select: { name: true, color: true } } },
    orderBy: [{ dueDate: "asc" }, { priority: "desc" }, { createdAt: "asc" }],
    take: limit,
  });
  return rows.map(toDto);
}

export async function getTodoCategories(userId: string, includeArchived = false): Promise<TodoCategoryDto[]> {
  return prisma.todoCategory.findMany({
    where: { userId, ...(includeArchived ? {} : { archived: false }) },
    select: { id: true, name: true, color: true, sortOrder: true, archived: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}
