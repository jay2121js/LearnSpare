import { cn } from "../../lib/utils";

const EmptyState = ({ 
  icon: Icon, 
  title, 
  description, 
  action, 
  className, 
  ...props 
}) => {
  return (
    <div
      className={cn("flex flex-col items-center justify-center text-center py-20 px-6", className)}
      {...props}
    >
      {Icon && <Icon className="w-12 h-12 mx-auto text-text-muted mb-4" aria-hidden="true" />}
      {title && (
        <h3 className="text-lg font-semibold text-text-primary mb-2">{title}</h3>
      )}
      {description && (
        <p className="text-sm text-text-muted max-w-xs mb-6">{description}</p>
      )}
      {action}
    </div>
  );
};

export default EmptyState;
