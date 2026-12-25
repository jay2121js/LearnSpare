import { cn } from "../../lib/utils";
import { RefreshCw } from "lucide-react";

const ErrorState = ({ 
  title = "Something went wrong", 
  description, 
  onRetry, 
  className, 
  ...props 
}) => {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center py-20 px-6",
        className
      )}
      {...props}
    >
      <div className="w-12 h-12 rounded-full bg-error-light flex items-center justify-center mb-4">
        <span className="text-error font-bold">!</span>
      </div>
      <h3 className="text-lg font-semibold text-text-primary mb-2">{title}</h3>
      {description && (
        <p className="text-sm text-text-muted max-w-xs mb-6">{description}</p>
      )}
      {onRetry && (
        <button
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500 transition-colors shadow-sm"
        >
          <RefreshCw className="w-4 h-4" /> Try Again
        </button>
      )}
    </div>
  );
};

export default ErrorState;
