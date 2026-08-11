"use client";

import * as React from "react";
import { toast } from "sonner";
import { Search, Send } from "lucide-react";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

interface Ticket {
  id: string;
  subject: string;
  requester: string;
  avatar: string;
  priority: "low" | "medium" | "high";
  status: "open" | "in_progress" | "resolved";
  updatedOn: string;
  messages: { from: string; text: string; time: string }[];
}

const TICKETS: Ticket[] = [
  { id: "TCK-2291", subject: "Unable to upload Aadhaar document", requester: "Ananya Sharma", avatar: "https://i.pravatar.cc/100?img=5", priority: "high", status: "open", updatedOn: "10 min ago", messages: [{ from: "Ananya Sharma", text: "The upload keeps failing at 90%.", time: "10 min ago" }] },
  { id: "TCK-2288", subject: "Refund not credited for cancelled plan", requester: "Karthik Iyer", avatar: "https://i.pravatar.cc/100?img=12", priority: "high", status: "in_progress", updatedOn: "1 hour ago", messages: [{ from: "Karthik Iyer", text: "I cancelled my Gold plan 5 days ago, no refund yet.", time: "1 hour ago" }, { from: "Support Priya", text: "Checking with the finance team, will update shortly.", time: "45 min ago" }] },
  { id: "TCK-2280", subject: "Profile photo not showing correctly", requester: "Divya Nair", avatar: "https://i.pravatar.cc/100?img=25", priority: "medium", status: "in_progress", updatedOn: "3 hours ago", messages: [{ from: "Divya Nair", text: "My profile picture appears cropped incorrectly.", time: "3 hours ago" }] },
  { id: "TCK-2265", subject: "Request to merge duplicate profiles", requester: "Vijay Reddy", avatar: "https://i.pravatar.cc/100?img=33", priority: "low", status: "resolved", updatedOn: "1 day ago", messages: [{ from: "Vijay Reddy", text: "I accidentally created two profiles.", time: "2 days ago" }, { from: "Admin Rekha", text: "Merged successfully, please check now.", time: "1 day ago" }] },
];

export default function SupportTicketsPage() {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [active, setActive] = React.useState<Ticket | null>(null);
  const [reply, setReply] = React.useState("");

  const filtered = TICKETS.filter(
    (t) => `${t.subject} ${t.requester}`.toLowerCase().includes(search.toLowerCase()) && (!statusFilter || t.status === statusFilter),
  );

  const sendReply = () => {
    toast.success("Reply sent to " + active?.requester);
    setReply("");
    setActive(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Support Tickets" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Support Tickets</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{filtered.length} tickets matching your filters.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tickets…" className="pl-9" />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {filtered.map((ticket) => (
          <Card key={ticket.id} className="flex cursor-pointer flex-col gap-3 p-4 transition-shadow hover:shadow-md sm:flex-row sm:items-center" onClick={() => setActive(ticket)}>
            <Avatar src={ticket.avatar} alt={ticket.requester} size={40} />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-zinc-800 dark:text-zinc-100">{ticket.subject}</p>
              <p className="text-xs text-zinc-400">{ticket.id} · {ticket.requester} · Updated {ticket.updatedOn}</p>
            </div>
            <Badge variant={ticket.priority === "high" ? "danger" : ticket.priority === "medium" ? "warning" : "secondary"}>
              {ticket.priority} priority
            </Badge>
            <Badge variant={ticket.status === "resolved" ? "success" : ticket.status === "in_progress" ? "info" : "warning"}>
              {ticket.status.replace("_", " ")}
            </Badge>
          </Card>
        ))}
        {filtered.length === 0 && <p className="py-16 text-center text-sm text-zinc-400">No tickets found.</p>}
      </div>

      <Dialog open={!!active} onOpenChange={(v) => !v && setActive(null)}>
        {active && (
          <DialogContent onClose={() => setActive(null)} className="max-w-xl">
            <DialogHeader>
              <DialogTitle>{active.subject}</DialogTitle>
              <DialogDescription>{active.id} · {active.requester}</DialogDescription>
            </DialogHeader>
            <div className="flex max-h-64 flex-col gap-3 overflow-y-auto scrollbar-thin">
              {active.messages.map((m, i) => (
                <div key={i} className="rounded-lg border border-admin-border p-3">
                  <p className="text-sm text-zinc-700 dark:text-zinc-200">{m.text}</p>
                  <p className="mt-1 text-xs text-zinc-400">{m.from} · {m.time}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-2">
              <Textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Type your reply…" />
              <Button className="self-end" onClick={sendReply}>
                <Send className="h-4 w-4" /> Send Reply
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
