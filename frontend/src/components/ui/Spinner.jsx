import { cn } from "../../lib/utils";

const Spinner = ({ className, size = "md", ...props }) => {
  const sizes = {
    sm: "w-5 h-5",
    md: "w-8 h-8",
    lg: "w-12 h-12",
  };
  return (
    <div
      className={cn(
        "flex h-full w-full items-center justify-center rounded-full border-2 border-t-brand-600 border-border animate-spin",
        sizes[size],
        className
      )}
      role="status"
      aria-label="Loading"
      {...props}
    />
  );
};

export default Spinner;
