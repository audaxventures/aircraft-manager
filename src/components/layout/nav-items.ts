import {
  LayoutDashboard,
  PlaneTakeoff,
  Receipt,
  Timer,
  BadgeCheck,
  FileBarChart,
  CalendarDays,
  ClipboardList,
  ListTodo,
  Settings,
  type LucideIcon,
} from "lucide-react";

import type { PageKey } from "@/lib/page-access";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  // Omitted for Settings, which is always Owner-only regardless of allowedPages.
  key?: PageKey;
  // Shown to every signed-in user without needing to be granted. Used for
  // personal pages (To Do's) whose data is already private to each user.
  everyone?: boolean;
}

export const navItems: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard, key: "dashboard" },
  { label: "Trips", href: "/trips", icon: PlaneTakeoff, key: "trips" },
  { label: "Costs", href: "/costs", icon: Receipt, key: "costs" },
  { label: "Schedule", href: "/schedule", icon: CalendarDays, key: "schedule" },
  { label: "To Do's", href: "/todos", icon: ListTodo, everyone: true },
  { label: "Duty Days", href: "/duty-days", icon: Timer, key: "duty-days" },
  { label: "Currency", href: "/currency", icon: BadgeCheck, key: "currency" },
  { label: "Reports", href: "/reports", icon: FileBarChart, key: "reports" },
  { label: "Weekly Reports", href: "/weekly-reports", icon: ClipboardList, key: "weekly-reports" },
  { label: "Settings", href: "/settings", icon: Settings },
];
