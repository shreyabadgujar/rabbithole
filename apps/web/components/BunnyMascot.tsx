import * as React from "react";
import { cn } from "@/lib/utils";

export type BunnyMood = "idle" | "sweeping" | "thinking";

interface BunnyMascotProps {
  mood?: BunnyMood;
  size?: number;
  className?: string;
}

export function BunnyMascot({
  mood = "idle",
  size = 44,
  className,
}: BunnyMascotProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "shrink-0 select-none",
        mood === "sweeping" && "animate-bounce",
        className
      )}
      role="img"
      aria-label="Woodland bunny peeking through leaves"
    >
      <circle cx="32" cy="34" r="24" fill="#E6EFEA" />

      <path
        d="M22 29C18 19 19 10 24 9C28 8 29 17 28 28"
        fill="#FDFBF7"
        stroke="#261E18"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23 25C21 18 21.5 12.5 24 12C26 11.8 26.5 17.5 26 25"
        fill="#F2EAE1"
      />
      <path
        d="M36 28C36 17 39 9 44 10C49 11 47 20 42 29"
        fill="#FDFBF7"
        stroke="#261E18"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M38 25C38.5 17.5 40.5 12.5 43 13C45.2 13.5 44 19 40.5 25"
        fill="#F2EAE1"
      />

      <ellipse
        cx="32"
        cy="39"
        rx="17"
        ry="15"
        fill="#FDFBF7"
        stroke="#261E18"
        strokeWidth="2"
      />

      {mood === "thinking" ? (
        <>
          <path
            d="M23.5 37.5C24.5 36.2 26.5 36.2 27.5 37.5"
            stroke="#261E18"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M36.5 37.5C37.5 36.2 39.5 36.2 40.5 37.5"
            stroke="#261E18"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <circle cx="25.5" cy="37" r="2" fill="#261E18" />
          <circle cx="38.5" cy="37" r="2" fill="#261E18" />
        </>
      )}

      <ellipse cx="32" cy="41" rx="1.7" ry="1.1" fill="#7C5338" />
      <path
        d="M29.5 43C30.4 44.2 31.6 44.2 32 42.7C32.4 44.2 33.6 44.2 34.5 43"
        stroke="#261E18"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d="M27 52C18 52 12 46 12 38C21 38 27 44 27 52Z"
        fill="#2B4C3F"
      />
      <path
        d="M37 52C46 52 52 46 52 38C43 38 37 44 37 52Z"
        fill="#2B4C3F"
      />
      <path
        d="M26 51C21 46 17 42 13 39M38 51C43 46 47 42 51 39"
        stroke="#FDFBF7"
        strokeOpacity="0.8"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M27 52C23 48 20 44 17 41M37 52C41 48 44 44 47 41"
        stroke="#E6EFEA"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  );
}
