"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { Menu, X } from "lucide-react";
import ApiStatus from "./ApiStatus";

const LINKS = [
  { href: "/", label: "Scan" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/history", label: "History" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/api-docs", label: "API" },
  { href: "/about", label: "About" },
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <svg width="26" height="18" viewBox="0 0 26 18" aria-hidden>
        <rect x="1" y="1" width="24" height="16" rx="2.5" fill="#fff" stroke="#16181d" strokeWidth="2" />
        <rect x="2" y="2" width="4" height="14" fill="#1d3f94" />
        <path d="M9 9h13" stroke="#f2c200" strokeWidth="2.5" />
      </svg>
      <span className="text-[15px] font-semibold tracking-tight">AutoScan</span>
    </Link>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={clsx(
                  "rounded px-2.5 py-1.5 text-sm transition-colors",
                  active(l.href) ? "bg-ink/[0.06] font-medium text-ink" : "text-ink-soft hover:text-ink",
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <ApiStatus />
          <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-line px-4 py-2 md:hidden">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={clsx("block py-2 text-sm", active(l.href) ? "font-medium text-ink" : "text-ink-soft")}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
