import { cn } from "../../lib/utils";

const Separator = ({ className, ...props }) => (
  <div
    className={cn("relative flex w-full items-center border-t border-border", className)}
    {...props}
  />
);

export default Separator;
