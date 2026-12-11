import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground border-primary",
        outline: "border-border text-foreground",
        good: "bg-good-soft text-good border-good/40",
        warn: "bg-warn-soft text-[oklch(0.5_0.12_70)] border-warn/50",
        bad: "bg-bad-soft text-bad border-bad/40",
        brand: "bg-brand-soft text-brand border-brand/40",
      },
    },
    defaultVariants: { variant: "outline" },
  },
);

export function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
