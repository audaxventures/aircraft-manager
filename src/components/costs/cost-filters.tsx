"use client";

import * as React from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";

import { DateRangeFilter } from "@/components/shared/date-range-filter";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface CostFiltersProps {
  vendors?: { id: string; name: string }[];
}

function CostFilters({ vendors = [] }: CostFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const type = searchParams.get("type") ?? "all";
  const vendorId = searchParams.get("vendor") ?? "all";

  function updateParams(next: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value === null || value === "") params.delete(key);
      else params.set(key, value);
    }
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <Tabs value={type} onValueChange={(v) => updateParams({ type: v === "all" ? null : v })}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="FIXED">Fixed</TabsTrigger>
          <TabsTrigger value="DIRECT">Direct</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap items-center gap-2">
        {vendors.length > 0 && (
          <Select value={vendorId} onValueChange={(v) => updateParams({ vendor: v === "all" ? null : v })}>
            <SelectTrigger className="h-8 w-40" aria-label="Vendor">
              <SelectValue placeholder="All vendors" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All vendors</SelectItem>
              {vendors.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <DateRangeFilter />
      </div>
    </div>
  );
}

export { CostFilters };
