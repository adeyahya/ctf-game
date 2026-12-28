import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-xs font-medium leading-tight whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-muted text-muted-foreground",
        outline: "border-border bg-transparent text-muted-foreground",
        defender: "border-transparent bg-defender-soft text-defender",
        attacker: "border-transparent bg-attacker-soft text-attacker",
        learn: "border-transparent bg-learn-soft text-learn",
        pass: "border-transparent bg-pass-soft text-pass",
        fail: "border-transparent bg-fail-soft text-fail",
        draft: "border-transparent bg-draft-soft text-draft",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
