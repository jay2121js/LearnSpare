import React from "react";
import { cn } from "../../lib/utils";

const badgeVariants = {
  default: "border-transparent bg-brand-600 text-white px-2.5 py-0.5 rounded-full text-xs font-medium",
  secondary:
    "border-transparent bg-surface-muted text-text-secondary px-2.5 py-0.5 rounded-full text-xs font-medium",
  destructive:
    "border-transparent bg-error text-white px-2.5 py-0.5 rounded-full text-xs font-medium",
  outline: "border-border text-text-primary px-2.5 py-0.5 rounded-full text-xs font-medium",
  success:
    "border-transparent bg-success-light text-success px-2.5 py-0.5 rounded-full text-xs font-medium",
  info:
    "border-transparent bg-info-light text-info px-2.5 py-0.5 rounded-full text-xs font-medium",
};

const Badge = React.forwardRef(({ className, variant = "default", ...props }, ref) => (
  <div
    ref={ref}
    className={cn("inline-flex items-center rounded-full border", badgeVariants[variant], className)}
    {...props}
  />
));
Badge.displayName = "Badge";

export default Badge;
