"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "New order" },
  { href: "/orders", label: "Orders" },
];

export function Nav() {
  const path = usePathname();
  return (
    <header className="nav">
      <strong>Order desk</strong>
      <nav>
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={path === l.href ? "page" : undefined}
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
