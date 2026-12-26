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
  type LucideIcon,
} from "lucide-react";
import type { JSX } from "react";
import { AccountMenu } from "@/components/AccountMenu";
import { ThemeMenu } from "@/components/ThemeMenu";

interface Destination {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** The pages you work in. These scroll when they do not fit. */
const primary: Destination[] = [
  { href: "/start", label: "Start here", icon: Compass },
  { href: "/", label: "Atlas", icon: GitBranch },
  { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { href: "/course", label: "Course", icon: GraduationCap },
  { href: "/practice", label: "Practice", icon: Code2 },
  { href: "/internships", label: "Internships", icon: Briefcase },
  { href: "/opportunities", label: "Opportunities", icon: CalendarClock },
  { href: "/orderbook", label: "Order book", icon: CandlestickChart },
];


const itemClass = (active: boolean): string =>
  `inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors lg:px-3 ${
    active
      ? "bg-[var(--surface-raised)] text-[var(--foreground)]"
      : "text-[var(--muted)] hover:text-[var(--foreground)]"
  }`;

export function Nav(): JSX.Element {
  const pathname = usePathname();

  const item = ({ href, label, icon: Icon }: Destination): JSX.Element => {
    const active = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={itemClass(active)}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        {/* Label collapses to the icon on narrow screens but stays in the
            accessibility tree. */}
        <span className="sr-only lg:not-sr-only">{label}</span>
      </Link>
    );
  };

  return (
    <header className="relative z-40 flex h-14 shrink-0 items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:gap-6">
      <Link
        href="/"
        className="shrink-0 text-sm font-semibold tracking-tight whitespace-nowrap"
      >
        CareerCompass
      </Link>

      {/* Eight destinations do not fit on a phone. Scrolling keeps every one
          reachable; hiding some behind a menu would bury the pages a new
          user most needs. min-w-0 is what lets this shrink rather than
          pushing the pinned group off the edge. */}
      <nav
        aria-label="Main"
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {primary.map(item)}
      </nav>

      {/* Settings and Account used to sit at the end of the same strip as the
          eight working pages, which made them the first things to fall off a
          narrow window. They are about you rather than about the work, so
          they live behind the avatar now - the shape every other site uses -
          and the strip is shorter for it. */}
      <div className="flex shrink-0 items-center gap-1.5">
        <ThemeMenu />
        <AccountMenu />
      </div>
    </header>
  );
}
