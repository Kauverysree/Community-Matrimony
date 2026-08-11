import { Mic, Paperclip, Video } from "lucide-react";

import { MOCK_MESSAGES } from "@/lib/demo/dashboard-mock";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { ComingSoon } from "./ComingSoon";
import { SectionHeading } from "./SectionHeading";

export function MessagesWidget() {
  return (
    <section>
      <SectionHeading title="Messages" subtitle="Recent conversations" />
      <Card className="border-wed-rose/30">
        <CardContent className="divide-y divide-wed-rose/15 p-0">
          {MOCK_MESSAGES.map((message) => (
            <div key={message.id} className="flex items-center gap-3 p-4">
              <div className="relative">
                <Avatar alt={message.name} size={36} />
                {message.online && (
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-wed-brown">{message.name}</p>
                <p className="truncate text-xs text-zinc-500">{message.snippet}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="text-xs text-zinc-400">{message.timeAgo}</span>
                {message.unread > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-wed-flamingo px-1 text-xs font-semibold text-white">
                    {message.unread}
                  </span>
                )}
              </div>
            </div>
          ))}
          <div className="flex items-center justify-center gap-4 p-3 text-zinc-400">
            <ComingSoon triggerClassName="flex items-center gap-1 text-xs hover:text-wed-flamingo">
              <Mic className="h-4 w-4" /> Voice
            </ComingSoon>
            <ComingSoon triggerClassName="flex items-center gap-1 text-xs hover:text-wed-flamingo">
              <Video className="h-4 w-4" /> Video
            </ComingSoon>
            <ComingSoon triggerClassName="flex items-center gap-1 text-xs hover:text-wed-flamingo">
              <Paperclip className="h-4 w-4" /> Attachments
            </ComingSoon>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
