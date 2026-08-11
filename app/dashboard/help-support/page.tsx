"use client";

import { useState } from "react";
import { HelpCircle, LifeBuoy, MessageSquare, Send, Ticket } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ComingSoon } from "@/components/dashboard/ComingSoon";
import { SUPPORT_FAQS, SUPPORT_TICKETS } from "@/lib/demo/matrimony-mock";

export default function HelpSupportPage() {
  const [openFaq, setOpenFaq] = useState<string | null>(SUPPORT_FAQS[0]?.id ?? null);
  const openTickets = SUPPORT_TICKETS.filter((t) => t.status === "Open").length;

  return (
    <>
      <ModuleHeader icon={HelpCircle} title="Help & Support" description="Get answers fast, chat with our team, or raise a support ticket." />

      <StatTileRow>
        <StatTile icon={HelpCircle} label="FAQs" value={SUPPORT_FAQS.length} />
        <StatTile icon={Ticket} label="Open Tickets" value={openTickets} />
        <StatTile icon={MessageSquare} label="Avg. Response" value="< 2 hrs" />
        <StatTile icon={LifeBuoy} label="Support Rating" value="4.8 / 5" />
      </StatTileRow>

      <Tabs defaultValue="faqs">
        <TabsList>
          <TabsTrigger value="live-chat">Live Chat</TabsTrigger>
          <TabsTrigger value="contact">Contact Support</TabsTrigger>
          <TabsTrigger value="faqs">FAQs</TabsTrigger>
          <TabsTrigger value="feedback">Feedback</TabsTrigger>
          <TabsTrigger value="ticket">Raise a Ticket</TabsTrigger>
        </TabsList>

        <TabsContent value="live-chat">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
              <MessageSquare className="h-8 w-8 text-wed-rose" />
              <p className="text-sm font-medium text-wed-mulberry">Our support team is online</p>
              <p className="max-w-sm text-xs text-zinc-500">Average wait time is under 2 minutes. Start a live chat for immediate assistance.</p>
              <ComingSoon triggerClassName="inline-flex h-10 items-center justify-center rounded-full bg-wed-flamingo px-6 text-sm font-semibold text-white hover:bg-wed-raspberry">
                Start Live Chat
              </ComingSoon>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contact">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col gap-3 p-6 text-sm text-zinc-600">
              <p><span className="font-medium text-wed-mulberry">Phone:</span> +91 44 4567 8900 (9 AM – 9 PM, all days)</p>
              <p><span className="font-medium text-wed-mulberry">Email:</span> support@communitymatrimony.com</p>
              <p><span className="font-medium text-wed-mulberry">WhatsApp:</span> +91 98765 43210</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="faqs">
          <div className="flex flex-col gap-2">
            {SUPPORT_FAQS.map((f) => (
              <Card key={f.id} className="border-wed-rose/30">
                <button
                  className="flex w-full items-center justify-between p-4 text-left"
                  onClick={() => setOpenFaq(openFaq === f.id ? null : f.id)}
                >
                  <span className="text-sm font-medium text-wed-brown">{f.q}</span>
                  <span className="text-wed-flamingo">{openFaq === f.id ? "–" : "+"}</span>
                </button>
                {openFaq === f.id && <p className="border-t border-wed-rose/15 p-4 text-sm text-zinc-500">{f.a}</p>}
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="feedback">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col gap-4 p-6">
              <div className="flex flex-col gap-1.5">
                <Label>Your Feedback</Label>
                <Textarea placeholder="Tell us what's working well or what we could improve…" rows={4} />
              </div>
              <ComingSoon triggerClassName="inline-flex h-10 w-fit items-center justify-center gap-1.5 rounded-full bg-wed-flamingo px-6 text-sm font-semibold text-white hover:bg-wed-raspberry">
                <Send className="h-3.5 w-3.5" /> Submit Feedback
              </ComingSoon>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ticket">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="border-wed-rose/30">
              <CardContent className="flex flex-col gap-4 p-6">
                <div className="flex flex-col gap-1.5">
                  <Label>Subject</Label>
                  <Input placeholder="Briefly describe your issue" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Details</Label>
                  <Textarea placeholder="Provide as much detail as possible…" rows={4} />
                </div>
                <ComingSoon triggerClassName="inline-flex h-10 w-fit items-center justify-center rounded-full bg-wed-flamingo px-6 text-sm font-semibold text-white hover:bg-wed-raspberry">
                  Raise Ticket
                </ComingSoon>
              </CardContent>
            </Card>
            <div className="flex flex-col gap-3">
              {SUPPORT_TICKETS.map((t) => (
                <Card key={t.id} className="flex items-center justify-between border-wed-rose/30 p-4">
                  <div>
                    <p className="text-sm font-medium text-wed-brown">{t.subject}</p>
                    <p className="text-xs text-zinc-500">Updated {t.updatedOn}</p>
                  </div>
                  <Badge variant={t.status === "Open" ? "warning" : "success"}>{t.status}</Badge>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}
