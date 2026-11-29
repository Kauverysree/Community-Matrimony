import type { LucideIcon } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function SectionCard({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="member-shadow border-member-line">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-heading text-[18px] font-semibold text-wed-mulberry">
          {Icon && <Icon className="h-[18px] w-[18px] text-wed-fuchsia" strokeWidth={1.6} />}
          {title}
        </CardTitle>
        {description && <CardDescription className="text-member-muted">{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
