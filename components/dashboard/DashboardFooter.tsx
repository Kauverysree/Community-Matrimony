import Link from "next/link";
import { Camera, Globe, MessageCircle, Play } from "lucide-react";

const LINKS = [
  { label: "About", href: "/dashboard/company" },
  { label: "Privacy", href: "/dashboard/legal" },
  { label: "Terms", href: "/dashboard/legal" },
  { label: "Contact", href: "/dashboard/help-support" },
  { label: "FAQ", href: "/dashboard/help-support" },
  { label: "Customer Support", href: "/dashboard/help-support" },
];
// lucide-react no longer ships trademarked brand icons; generic stand-ins
// represent the social links row until real assets/icons are supplied.
const SOCIALS = [Globe, Camera, MessageCircle, Play];

export function DashboardFooter() {
  return (
    <footer className="no-print relative mt-6 border-t border-member-line bg-white/50 py-7">
      <div className="relative z-10 mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 text-center">
        <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13px] text-member-muted">
          {LINKS.map((link) => (
            <Link key={link.label} href={link.href} className="hover:text-wed-fuchsia">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex gap-3">
          {SOCIALS.map((Icon, i) => (
            <span
              key={i}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-wed-blush text-wed-fuchsia"
            >
              <Icon className="h-4 w-4" />
            </span>
          ))}
        </div>
        <p className="text-xs text-member-muted">© {new Date().getFullYear()} Community Matrimony. All rights reserved.</p>
      </div>
    </footer>
  );
}
