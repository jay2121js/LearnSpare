import { cn } from "../../lib/utils";
import { X } from "lucide-react";
import { useEffect } from "react";

const Modal = ({ 
  isOpen, 
  onClose, 
  title, 
  className, 
  contentClassName, 
  children, 
  closeOnBackdropClick = true, 
  showCloseButton = true,
  ...props 
}) => {

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [isOpen,onClose]);

  if (!isOpen) return null;
  const handleBackdropClick = (e) => {
    if (closeOnBackdropClick && e.target === e.currentTarget) onClose();
  };

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center",
        className
      )}
      onClick={handleBackdropClick}
      {...props}
    >
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" aria-hidden="true" />
      <div
        className={cn(
          "relative w-full max-w-lg mx-auto p-4",
          contentClassName
        )}
      >
        <div className="bg-surface rounded-xl border border-border shadow-lg">
          {title || showCloseButton && (
            <div className="flex items-center justify-between p-4 border-b border-border">
              {title && <h3 className="text-lg font-semibold text-text-primary">{title}</h3>}
              <button
                onClick={onClose}
                className="rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text-primary transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
          <div className="p-4">{children}</div>
        </div>
      </div>
    </div>
  );
};

export default Modal;
