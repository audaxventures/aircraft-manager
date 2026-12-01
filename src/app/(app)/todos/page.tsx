import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { TodosView } from "@/components/todos/todos-view";
import { getTodoCategories, getTodosForUser } from "@/lib/todos";

interface TodosPageProps {
  searchParams: Promise<{ view?: string }>;
}

export default async function TodosPage({ searchParams }: TodosPageProps) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");

  const params = await searchParams;
  const [{ open, completed }, categories] = await Promise.all([getTodosForUser(userId), getTodoCategories(userId, true)]);

  return (
    <TodosView
      open={open}
      completed={completed}
      categories={categories}
      initialView={params.view === "calendar" ? "calendar" : "board"}
      serverTodayKey={new Date().toISOString().slice(0, 10)}
    />
  );
}
