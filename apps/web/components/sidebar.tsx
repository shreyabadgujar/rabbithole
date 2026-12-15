"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Layers, MessageSquareText, Network, Rabbit } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Spirals Feed",
    icon: Layers,
    description: "Swept sessions & briefs",
  },
  {
    href: "/ask",
    label: "Ask Your Rabbithole",
    icon: MessageSquareText,
    description: "Semantic RAG search",
  },
  {
    href: "/warren",
    label: "Warren",
    icon: Network,
    description: "Knowledge graph",
  },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-zinc-800/80 bg-zinc-950/90 md:w-64 md:border-b-0 md:border-r">
      <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-4">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/10 text-violet-400 transition-colors group-hover:bg-violet-500/20">
            <Rabbit className="h-4 w-4" />
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-sm font-semibold tracking-tight text-zinc-100 lowercase">
              rabbithole
            </span>
            <span className="text-[11px] text-zinc-500">
              tab hoarder &amp; synthesizer
            </span>
          </div>
        </Link>
      </div>

      <nav className="flex flex-row gap-1 overflow-x-auto p-3 md:flex-1 md:flex-col">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                isActive
                  ? "bg-zinc-900 text-zinc-50 border border-zinc-800"
                  : "text-zinc-400 hover:bg-zinc-900/50 hover:text-zinc-200 border border-transparent"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  isActive ? "text-violet-400" : "text-zinc-500"
                )}
              />
              <div className="flex flex-col">
                <span className="font-medium leading-none">{item.label}</span>
                <span className="mt-1 hidden text-[11px] text-zinc-500 md:block">
                  {item.description}
                </span>
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="hidden border-t border-zinc-800/80 p-4 md:block">
        <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-3">
          <p className="font-mono text-[11px] text-zinc-400">
            POST /api/ingest
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Sweep open tabs from the Chrome extension to synthesize briefs.
          </p>
        </div>
      </div>
    </aside>
  );
}
