import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#3F6240]/20 bg-[#E3ECE1] text-[#3F6240]",
        secondary: "border-[#D6C3A5] bg-[#EFE4D2] text-[#593A24]",
        synthesizing:
          "border-[#C97A2B]/35 bg-[#F3D5A5] text-[#593A24]",
        completed:
          "border-[#C97A2B]/35 bg-[#F3D5A5] text-[#593A24]",
        failed: "border-[#8C6239]/40 bg-[#EFE4D2] text-[#593A24]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
