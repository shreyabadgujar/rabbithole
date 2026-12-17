"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Layers, Leaf, MessageSquareText, Network } from "lucide-react";
import {
  BurrowBunnyMascot,
  LanternGlowBadge,
} from "@/components/WoodlandArt";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Spirals Feed",
    icon: Layers,
    description: "Burrow index",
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
    <aside className="wood-grain-panel flex w-full shrink-0 flex-col border-b border-[#8C6239] text-[#FAF3E6] md:min-h-screen md:w-72 md:border-b-0 md:border-r">
      <div className="relative border-b border-[#8C6239]/80 px-5 py-5">
        <LanternGlowBadge className="absolute left-2 top-1 border-0 bg-transparent p-1 text-[#F3D5A5] shadow-none [&>svg]:h-5 [&>svg]:w-5" />
        <Link href="/" className="group flex items-center gap-3 pt-2">
          <div className="flex h-16 w-[76px] shrink-0 items-center justify-center rounded-2xl border border-[#8C6239]/70 bg-[#432A19]/55 shadow-inner transition-transform duration-200 group-hover:-translate-y-0.5">
            <BurrowBunnyMascot className="h-14 w-[68px]" />
          </div>
          <div className="flex flex-col">
            <span className="font-serif text-2xl font-semibold tracking-tight text-[#FAF3E6] lowercase">
              rabbithole
            </span>
            <span className="text-[10px] font-medium tracking-wide text-[#F3D5A5]">
              Woodland Research Journal
            </span>
          </div>
        </Link>
      </div>

      <nav className="flex flex-row gap-2 overflow-x-auto p-3 md:flex-1 md:flex-col md:gap-2.5 md:p-4">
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
                "flex shrink-0 items-center gap-3 rounded-xl border px-3.5 py-3 text-sm transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] md:w-full",
                isActive
                  ? "wooden-plaque translate-x-1 text-[#3B2C20]"
                  : "border-transparent text-[#FAF3E6] hover:border-[#8C6239] hover:bg-[#FAF3E6]/5 hover:text-[#F3D5A5] hover:shadow-[0_0_18px_rgba(243,213,165,0.12)]"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  isActive ? "text-[#3F6240]" : "text-[#F3D5A5]"
                )}
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold leading-none">{item.label}</span>
                <span className="mt-1 hidden text-[11px] opacity-75 md:block">
                  {item.description}
                </span>
              </div>
              {isActive && <Leaf className="h-3.5 w-3.5 shrink-0 text-[#3F6240]" />}
            </Link>
          );
        })}
      </nav>

      <div className="hidden border-t border-[#8C6239]/80 p-4 md:block">
        <div className="rounded-xl border border-[#8C6239]/80 bg-[#432A19]/70 p-4 shadow-inner">
          <p className="font-serif text-sm italic text-[#F3D5A5]">
            “Deeper down the burrow...”
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-[#FAF3E6]/75">
            Gather open pages and follow the threads through your field journal.
          </p>
        </div>
      </div>
    </aside>
  );
}
