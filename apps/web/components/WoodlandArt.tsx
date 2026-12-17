import type { ReactNode } from "react";

interface WoodlandArtProps {
  className?: string;
}

export function BurrowBunnyMascot({
  className = "",
  reading = false,
}: WoodlandArtProps & { reading?: boolean }) {
  return (
    <svg
      viewBox="0 0 160 132"
      className={`gentle-float ${className}`}
      role="img"
      aria-label={reading ? "Woodland bunny reading by a lantern" : "Woodland bunny"}
    >
      <ellipse cx="79" cy="117" rx="50" ry="7" fill="#593A24" opacity=".12" />
      <g stroke="#593A24" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M56 54C47 29 48 7 59 5c12-2 17 20 18 44M83 48c2-24 10-42 21-39 12 3 6 25-2 48"
          fill="#FAF4E8"
          strokeWidth="2.5"
        />
        <path
          d="M59 37c-3-15-2-24 2-25 5-1 8 11 9 23m27 6c3-14 7-22 11-21 5 1 1 13-3 25"
          fill="#E8D9C3"
          stroke="none"
        />
        <ellipse cx="77" cy="78" rx="38" ry="34" fill="#FAF4E8" strokeWidth="2.5" />
        <ellipse cx="64" cy="75" rx="2.4" ry="3" fill="#593A24" stroke="none" />
        <ellipse cx="90" cy="75" rx="2.4" ry="3" fill="#593A24" stroke="none" />
        <path d="M74 83q3-3 6 0-3 5-6 0" fill="#C97A2B" stroke="none" />
        <path d="M78 87q-4 5-8 1m8-1q4 5 8 1" fill="none" strokeWidth="1.5" />
        <path d="M49 103q28 12 56-1l-4 12q-23 10-48 0z" fill="#3F6240" strokeWidth="2" />
        <path d="M72 108l-3 13 9-5 8 6-1-15" fill="#3F6240" strokeWidth="2" />
        <path d="M38 107q-8-10-14 0m18 7q-13-5-17 5m89-13q8-10 14 0m-18 7q13-5 17 5" fill="#78946A" strokeWidth="2" />
        <path d="M31 108l-7-7m12 13-10 2m99-8 7-7m-12 13 10 2" fill="none" strokeWidth="1.5" />
      </g>
      <path d="M41 110q-8-7-13 0 5 7 13 0m77 0q8-7 13 0-5 7-13 0" fill="#91A87A" />
      <g fill="#F3D5A5">
        <path d="M35 79l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
        <circle cx="119" cy="67" r="2.3" />
        <circle cx="124" cy="84" r="1.6" />
      </g>
      {reading && (
        <g stroke="#593A24" strokeLinejoin="round" strokeWidth="1.8">
          <path d="M100 96q9-5 17 1v18q-8-6-17-1z" fill="#F3D5A5" />
          <path d="M117 97q9-5 17 0v18q-8-5-17 0z" fill="#EFE4D2" />
          <path d="M117 97v18" fill="none" />
          <path d="M104 101l8-2m-8 6 8-2m10-1 8 1m-8 4 8 1" fill="none" stroke="#8C6239" strokeWidth="1" />
          <path d="M134 77h13l-2 4h-9zM136 81h9l2 15h-13z" fill="#C97A2B" />
          <path d="M138 77q-1-6 3-6t3 6m-4 10v5" fill="none" />
          <path d="M139 92h3" fill="none" />
        </g>
      )}
    </svg>
  );
}

export function BotanicalSprig({ className = "" }: WoodlandArtProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      fill="none"
    >
      <path d="M12 54C21 42 32 27 51 9" stroke="#3F6240" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M18 45c-8-1-12-7-11-13 7 0 12 4 13 10m7-9c-1-8 3-13 9-15 2 7-1 12-7 16m1 0c8 1 13 6 12 12-7 0-12-3-15-9m7-14c-1-7 3-12 9-14 2 6 0 11-6 15" fill="#78946A" stroke="#3F6240" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M10 55h38" stroke="#8C6239" strokeWidth="1.4" strokeLinecap="round" opacity=".65" />
    </svg>
  );
}

export function CloverAccent({ className = "" }: WoodlandArtProps) {
  return (
    <svg
      viewBox="0 0 40 44"
      className={className}
      aria-hidden="true"
      fill="none"
    >
      <path d="M20 22v18" stroke="#3F6240" strokeWidth="2" strokeLinecap="round" />
      <path d="M18 19C9 21 5 17 7 12c2-5 9-4 12 3 3-7 10-8 13-3 2 5-2 9-11 7 7 4 6 11 1 12-5 0-7-4-3-9-5 6-11 5-12 1-1-5 4-8 11-5z" fill="#78946A" stroke="#3F6240" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="20" cy="21" r="2" fill="#F3D5A5" />
    </svg>
  );
}

export function LanternGlowBadge({
  children,
  className = "",
}: WoodlandArtProps & { children?: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-[#C97A2B]/35 bg-[#F3D5A5] px-2.5 py-1 text-[#593A24] shadow-sm ${className}`}
    >
      <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0" aria-hidden="true" fill="none">
        <path d="M6 5h8l-1 2v8H7V7z" fill="#C97A2B" stroke="#593A24" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M7 5q0-3 3-3t3 3m-3 3v4m-2 2h4" stroke="#593A24" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M8 8h4v4H8z" fill="#FAF4E8" opacity=".85" />
      </svg>
      {children}
    </span>
  );
}
