"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Search,
  SlidersHorizontal,
  Download,
  FileSpreadsheet,
  Plus,
  MoreVertical,
  Eye,
  Pencil,
  Trash2,
  Ban,
  CheckCircle2,
  XCircle,
  Send,
} from "lucide-react";

import { cn } from "@/lib/utils";
import type { Gender, Profile } from "@/lib/admin/dummy-data";
import { exportProfilesToCsv, exportProfilesToExcel } from "@/lib/admin/export";
import { Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Pagination } from "@/components/ui/pagination";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { VerificationBadge, StatusBadge, SubscriptionBadge } from "@/components/admin/profiles/ProfileBadges";
import { ProfileFilterBar, EMPTY_FILTERS, type ProfileFilters } from "@/components/admin/profiles/ProfileFilterBar";

const PAGE_SIZE = 10;

export function ProfileManagementView({ gender, profiles }: { gender: Gender; profiles: Profile[] }) {
  const label = gender === "bride" ? "Bride" : "Groom";
  const basePath = gender === "bride" ? "/admin/brides" : "/admin/grooms";

  const [search, setSearch] = React.useState("");
  const [filters, setFilters] = React.useState<ProfileFilters>(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());

  const options = React.useMemo(
    () => ({
      communities: Array.from(new Set(profiles.map((p) => p.community))).sort(),
      religions: Array.from(new Set(profiles.map((p) => p.religion))).sort(),
      states: Array.from(new Set(profiles.map((p) => p.state))).sort(),
      education: Array.from(new Set(profiles.map((p) => p.education))).sort(),
      occupations: Array.from(new Set(profiles.map((p) => p.occupation))).sort(),
    }),
    [profiles],
  );

  const filtered = React.useMemo(() => {
    return profiles.filter((p) => {
      if (search && !`${p.name} ${p.profileId} ${p.city}`.toLowerCase().includes(search.toLowerCase())) return false;
      if (filters.community && p.community !== filters.community) return false;
      if (filters.religion && p.religion !== filters.religion) return false;
      if (filters.state && p.state !== filters.state) return false;
      if (filters.education && p.education !== filters.education) return false;
      if (filters.occupation && p.occupation !== filters.occupation) return false;
      if (filters.subscription && p.subscription !== filters.subscription) return false;
      if (filters.verification && p.verification !== filters.verification) return false;
      if (filters.status && p.status !== filters.status) return false;
      if (filters.minAge && p.age < Number(filters.minAge)) return false;
      if (filters.maxAge && p.age > Number(filters.maxAge)) return false;
      return true;
    });
  }, [profiles, search, filters]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const toggleAll = () => {
    if (selected.size === pageItems.length) setSelected(new Set());
    else setSelected(new Set(pageItems.map((p) => p.id)));
  };
  const toggleOne = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const notify = (action: string, profile: Profile) => toast.success(`${action}: ${profile.name}`);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={`Search ${label.toLowerCase()} profiles…`}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowFilters((v) => !v)}>
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </Button>
          <Button variant="outline" size="sm" onClick={() => exportProfilesToCsv(filtered, `${gender}-profiles.csv`)}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => exportProfilesToExcel(filtered, `${gender}-profiles.xls`)}>
            <FileSpreadsheet className="h-4 w-4" /> Export Excel
          </Button>
          <Link href={`${basePath}/new`} className={cn(buttonVariants({ size: "sm" }))}>
            <Plus className="h-4 w-4" /> Create Profile
          </Link>
        </div>
      </div>

      {showFilters && (
        <ProfileFilterBar
          filters={filters}
          onChange={(f) => {
            setFilters(f);
            setPage(1);
          }}
          options={options}
        />
      )}

      {selected.size > 0 && (
        <div className="flex items-center justify-between rounded-lg bg-admin-primary-light px-4 py-2 text-sm font-medium text-admin-primary">
          <span>{selected.size} profile(s) selected</span>
          <div className="flex gap-2">
            <button className="hover:underline" onClick={() => toast.success(`Approved ${selected.size} profiles`)}>
              Approve
            </button>
            <button className="hover:underline" onClick={() => toast.success(`Notification sent to ${selected.size} profiles`)}>
              Notify
            </button>
            <button className="hover:underline" onClick={() => setSelected(new Set())}>
              Clear
            </button>
          </div>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[840px] text-left text-sm">
            <thead className="border-b border-admin-border bg-admin-surface-2/60 text-[11px] uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="w-10 px-4 py-3.5">
                  <Checkbox checked={pageItems.length > 0 && selected.size === pageItems.length} onChange={toggleAll} />
                </th>
                <th className="px-3 py-3.5">{label}</th>
                <th className="px-3 py-3.5">Community &amp; City</th>
                <th className="px-3 py-3.5">Education &amp; Occupation</th>
                <th className="px-3 py-3.5">Plan</th>
                <th className="px-3 py-3.5">Verification</th>
                <th className="px-3 py-3.5">Status</th>
                <th className="w-10 px-3 py-3.5" />
              </tr>
            </thead>
            <tbody>
              {pageItems.map((p) => (
                <tr key={p.id} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                  <td className="px-4 py-3.5">
                    <Checkbox checked={selected.has(p.id)} onChange={() => toggleOne(p.id)} />
                  </td>
                  <td className="px-3 py-3.5">
                    <Link href={`${basePath}/${p.id}`} className="flex items-center gap-3">
                      <Avatar alt={p.name} size={38} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-zinc-800 hover:text-admin-primary dark:text-zinc-100">
                          {p.name}
                        </span>
                        <span className="block text-xs text-zinc-400">{p.profileId} · {p.age} yrs</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3.5">
                    <span className="block text-zinc-700 dark:text-zinc-200">{p.community}</span>
                    <span className="block text-xs text-zinc-400">{p.city}</span>
                  </td>
                  <td className="px-3 py-3.5">
                    <span className="block text-zinc-700 dark:text-zinc-200">{p.education}</span>
                    <span className="block text-xs text-zinc-400">{p.occupation}</span>
                  </td>
                  <td className="px-3 py-3.5"><SubscriptionBadge tier={p.subscription} /></td>
                  <td className="px-3 py-3.5"><VerificationBadge status={p.verification} /></td>
                  <td className="px-3 py-3.5"><StatusBadge status={p.status} /></td>
                  <td className="px-3 py-3.5">
                    <DropdownMenu>
                      <DropdownMenuTrigger>
                        <button className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-admin-surface-2 hover:text-zinc-700 dark:hover:text-zinc-200">
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuLinkItem href={`${basePath}/${p.id}`}>
                          <Eye className="h-4 w-4" /> View
                        </DropdownMenuLinkItem>
                        <DropdownMenuLinkItem href={`${basePath}/${p.id}/edit`}>
                          <Pencil className="h-4 w-4" /> Edit
                        </DropdownMenuLinkItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => notify("Approved", p)}>
                          <CheckCircle2 className="h-4 w-4" /> Approve
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => notify("Rejected", p)}>
                          <XCircle className="h-4 w-4" /> Reject
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => notify("Suspended", p)}>
                          <Ban className="h-4 w-4" /> Suspend
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => notify("Notification sent", p)}>
                          <Send className="h-4 w-4" /> Send Notification
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onSelect={() => notify("Deleted", p)}
                          className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-4 w-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
              {pageItems.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center text-sm text-zinc-400">
                    No profiles match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-admin-border p-4">
          <Pagination page={currentPage} pageCount={pageCount} total={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </div>
      </Card>
    </div>
  );
}

export function cnHover(active: boolean) {
  return cn(active && "bg-admin-surface-2");
}
