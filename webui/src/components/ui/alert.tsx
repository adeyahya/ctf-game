import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva("relative w-full rounded-md border px-3 py-2.5 text-sm leading-snug", {
  variants: {
    variant: {
      default: "border-border bg-muted text-foreground",
      pass: "border-pass/30 bg-pass-soft text-pass",
      fail: "border-fail/30 bg-fail-soft text-fail",
      draft: "border-draft/30 bg-draft-soft text-draft",
      learn: "border-learn/30 bg-learn-soft text-learn",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {}

export function Alert({ className, variant, ...props }: AlertProps) {
  return <div role="status" className={cn(alertVariants({ variant }), className)} {...props} />;
}
