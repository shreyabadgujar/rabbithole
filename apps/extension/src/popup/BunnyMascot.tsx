interface BunnyMascotProps {
  mood?: "idle" | "sweeping";
  size?: number;
}

export function BunnyMascot({ mood = "idle", size = 40 }: BunnyMascotProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${mood === "sweeping" ? "animate-bounce" : ""}`}
      aria-label="rabbithole woodland bunny mascot"
    >
      <circle cx="32" cy="33" r="30" fill="#593A24" stroke="#C89D6C" strokeWidth="2" />
      <path
        d="M22 28C18 17 20 7 25 7C30 7 29 18 28 28"
        fill="#FAF4E8"
        stroke="#261E18"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M36 28C36 17 39 8 44 9C49 10 46 21 42 29"
        fill="#FAF4E8"
        stroke="#261E18"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <ellipse cx="32" cy="39" rx="18" ry="16" fill="#FAF4E8" stroke="#261E18" strokeWidth="1.8" />
      <path
        d="M21 45C26 48 38 48 43 44L41 50C36 53 28 53 23 50L21 45Z"
        fill="#528253"
        stroke="#325033"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M39 49L42 56L45 50" fill="#528253" stroke="#325033" strokeWidth="1" strokeLinejoin="round" />
      <circle cx="26" cy="38" r="1.8" fill="#261E18" />
      <circle cx="38" cy="38" r="1.8" fill="#261E18" />
      <path
        d="M30 42.5C31.3 41.3 32.7 41.3 34 42.5C33 44.6 31 44.6 30 42.5Z"
        fill="#7C5338"
      />
      <path d="M30.5 46C31.4 47.2 32.6 47.2 33.5 46" stroke="#261E18" strokeWidth="1.3" strokeLinecap="round" />
      <path
        d="M47 24C49 19 53 17 57 17C56 22 53 26 48 27C51 26 54 27 56 30C51 31 47 29 46 26"
        fill="#528253"
        stroke="#325033"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M47 27L54 20" stroke="#D6E4CF" strokeWidth="1" strokeLinecap="round" />
      <circle cx="13" cy="23" r="1.5" fill="#F3D5A5" />
    </svg>
  );
}
