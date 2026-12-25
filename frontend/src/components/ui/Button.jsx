import React from "react";
import { cn } from "../../lib/utils";

const buttonVariants = {
  primary:
    "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 focus-visible:ring-brand-500 transition-colors disabled:opacity-50 disabled:pointer-events-none shadow-sm",
  secondary:
    "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-text-primary bg-surface-hover border border-border hover:bg-surface focus-visible:ring-brand-500 transition-colors disabled:opacity-50 disabled:pointer-events-none shadow-sm",
  outline:
    "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-text-primary border border-border hover:bg-surface-muted hover:text-text-primary focus-visible:ring-brand-500 transition-colors disabled:opacity-50 disabled:pointer-events-none",
  ghost:
    "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-text-muted hover:bg-surface-muted hover:text-text-primary focus-visible:ring-brand-500 transition-colors disabled:opacity-50 disabled:pointer-events-none",
  danger:
    "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-white bg-error hover:bg-error/90 focus-visible:ring-error transition-colors disabled:opacity-50 disabled:pointer-events-none shadow-sm",
  link:
    "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-brand-600 hover:text-brand-700 hover:underline focus-visible:ring-brand-500 transition-colors disabled:opacity-50 disabled:pointer-events-none",
};

const Button = React.forwardRef(({ className, variant = "primary", size = "default", asChild = false, disabled, ...props }, ref) => {
  const Comp = asChild ? (props.child || props.as || "button") : "button";
  return (
    <Comp
      ref={ref}
      disabled={disabled}
      className={cn(buttonVariants[variant], sizeClasses[size], className)}
      {...props}
    />
  );
});

Button.displayName = "Button";

const sizeClasses = {
  sm: "px-3 py-1.5 text-xs",
  default: "px-4 py-2.5 text-sm",
  lg: "px-6 py-3 text-base",
};

export default Button;
