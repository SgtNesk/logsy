import ReactDOM from "react-dom";
import Button from "./Button";

export default function Dialog({
  open,
  onClose,
  title,
  children,
  actions,
  size = "md",
}) {
  if (!open) return null;

  const sizes = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
  };

  const dialogContent = (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className={`bg-white rounded-lg shadow-2xl w-full ${sizes[size]} max-h-[90vh] overflow-y-auto`}>
        {/* Header */}
        {title && (
          <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
            <h3 className="text-lg font-bold text-slate-900">{title}</h3>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 text-2xl leading-none"
            >
              ×
            </button>
          </div>
        )}

        {/* Content */}
        <div className="px-6 py-6">
          {children}
        </div>

        {/* Footer */}
        {actions && (
          <div className="px-6 py-4 border-t border-slate-200 flex gap-3 justify-end">
            {actions}
          </div>
        )}
      </div>
    </div>
  );

  return ReactDOM.createPortal(dialogContent, document.body);
}
