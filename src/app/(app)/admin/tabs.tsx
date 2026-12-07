"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/admin", label: "วันนี้" },
  { href: "/admin/leaves", label: "คำขอลา" },
  { href: "/admin/users", label: "พนักงาน" },
];

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <nav className="mb-4 grid grid-cols-3 gap-1 rounded-2xl bg-slate-200/70 p-1">
      {tabs.map((t) => {
        const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`rounded-xl py-2 text-center text-sm font-medium ${active ? "bg-white text-teal-800 shadow-sm" : "text-slate-600"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
