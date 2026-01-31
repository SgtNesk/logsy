export default function Button({
  children,
  variant = "primary",
  size = "md",
  disabled = false,
  onClick,
  className = "",
  ...props
}) {
  const baseStyles = "font-medium rounded-lg transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed";

  const variants = {
    primary: "bg-slate-900 text-white hover:bg-slate-800 shadow-sm hover:shadow-md",
    secondary: "bg-slate-200 text-slate-900 hover:bg-slate-300 shadow-sm",
    success: "bg-green-600 text-white hover:bg-green-700 shadow-sm hover:shadow-md",
    danger: "bg-red-600 text-white hover:bg-red-700 shadow-sm hover:shadow-md",
    warning: "bg-amber-600 text-white hover:bg-amber-700 shadow-sm hover:shadow-md",
    ghost: "bg-transparent text-slate-700 hover:bg-slate-100",
    outline: "border-2 border-slate-300 text-slate-900 hover:bg-slate-50",
  };

  const sizes = {
    sm: "px-3 py-1.5 text-sm",
    md: "px-4 py-2 text-sm",
    lg: "px-6 py-3 text-base",
  };

  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
