"use client";

import * as React from "react";
import { toast } from "sonner";
import { Send, Bell, MessageSquare, Mail } from "lucide-react";

import { RECENT_ACTIVITIES } from "@/lib/admin/dummy-data";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Avatar } from "@/components/ui/avatar";
import { FormField } from "@/components/admin/profiles/wizard/FormField";

const TEMPLATES = ["Custom Message", "Profile Approved", "Payment Reminder", "New Match Alert", "Subscription Expiry"];
const AUDIENCES = ["All Brides", "All Grooms", "Premium Members", "By Community", "By Location"];

export default function NotificationsPage() {
  const send = (channel: string) => (e: React.FormEvent) => {
    e.preventDefault();
    toast.success(`${channel} notification queued for delivery`);
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Notifications" }]} />
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Notification Center</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Compose and broadcast Push, SMS, or Email campaigns.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Compose Campaign</CardTitle>
            <CardDescription>Choose a channel and target audience</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="push">
              <TabsList>
                <TabsTrigger value="push"><Bell className="mr-1 inline h-3.5 w-3.5" /> Push</TabsTrigger>
                <TabsTrigger value="sms"><MessageSquare className="mr-1 inline h-3.5 w-3.5" /> SMS</TabsTrigger>
                <TabsTrigger value="email"><Mail className="mr-1 inline h-3.5 w-3.5" /> Email</TabsTrigger>
              </TabsList>
              {["push", "sms", "email"].map((channel) => (
                <TabsContent key={channel} value={channel}>
                  <form onSubmit={send(channel.toUpperCase())} className="flex flex-col gap-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField label="Template">
                        <Select defaultValue={TEMPLATES[0]}>{TEMPLATES.map((t) => <option key={t}>{t}</option>)}</Select>
                      </FormField>
                      <FormField label="Send To">
                        <Select defaultValue={AUDIENCES[0]}>{AUDIENCES.map((a) => <option key={a}>{a}</option>)}</Select>
                      </FormField>
                    </div>
                    {channel === "email" && (
                      <FormField label="Subject"><Input placeholder="Email subject line" /></FormField>
                    )}
                    <FormField label="Message" required>
                      <Textarea placeholder={`Write your ${channel} message…`} required />
                    </FormField>
                    <Button type="submit" className="self-end">
                      <Send className="h-4 w-4" /> Send {channel.toUpperCase()}
                    </Button>
                  </form>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Notifications</CardTitle>
            <CardDescription>Latest system events</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {RECENT_ACTIVITIES.slice(0, 6).map((a) => (
              <div key={a.id} className="flex items-start gap-2.5 rounded-lg border border-admin-border p-2.5">
                <Avatar src={a.avatar} alt={a.title} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-100">{a.title}</p>
                  <p className="truncate text-xs text-zinc-400">{a.description}</p>
                </div>
                <span className="shrink-0 text-[11px] text-zinc-400">{a.time}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
