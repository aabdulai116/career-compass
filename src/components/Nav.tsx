"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  CandlestickChart,
  Code2,
  CalendarClock,
  Compass,
  GitBranch,
  GraduationCap,
  LayoutGrid,
  Settings,
  UserRound,
} from "lucide-react";
import { ThemeMenu } from "@/components/ThemeMenu";

const links = [
  { href: "/start", label: "Start here", icon: Compass },
  { href: "/", label: "Atlas", icon: GitBranch },
  { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { href: "/course", label: "Course", icon: GraduationCap },
  { href: "/practice", label: "Practice", icon: Code2 },
  { href: "/internships", label: "Internships", icon: Briefcase },
  { href: "/opportunities", label: "Opportunities", icon: CalendarClock },
  { href: "/orderbook", label: "Order book", icon: CandlestickChart },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/account", label: "Account", icon: UserRound },
];

export function Nav() {
  const pathname = usePathname();

  return (
    <header className="relative z-40 flex h-14 shrink-0 items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:gap-6">
      <Link href="/" className="flex min-w-0 items-baseline gap-2">
        <span className="truncate text-sm font-semibold tracking-tight whitespace-nowrap">
          CareerCompass
        </span>
        <span className="hidden font-mono text-[10px] whitespace-nowrap text-[var(--muted)] lg:inline">
          summer 2028
        </span>
      </Link>

      {/* Ten destinations do not fit on a phone. Scrolling keeps every one
          reachable; hiding some behind a menu would bury the pages a new
          user most needs. */}
      <nav
        aria-label="Main"
        className="ml-auto flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] lg:ml-0 [&::-webkit-scrollbar]:hidden"
      >
        {links.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors lg:px-3 ${
                active
                  ? "bg-[var(--surface-raised)] text-[var(--foreground)]"
                  : "text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {/* Label collapses to the icon on narrow screens but stays in the
                  accessibility tree. */}
              <span className="sr-only lg:not-sr-only">{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* The nav takes the right edge on narrow screens and the left on wide
          ones, so the toggle follows it rather than being pinned. */}
      <div className="shrink-0 lg:ml-auto">
        <ThemeMenu />
      </div>
    </header>
  );
}
