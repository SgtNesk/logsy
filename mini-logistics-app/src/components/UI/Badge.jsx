export default function Badge({
  children,
  variant = "default",
  className = "",
  ...props
}) {
  const variants = {
    default: "bg-slate-100 text-slate-900",
    primary: "bg-blue-100 text-blue-900",
    success: "bg-green-100 text-green-900",
    warning: "bg-amber-100 text-amber-900",
    danger: "bg-red-100 text-red-900",
    info: "bg-cyan-100 text-cyan-900",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
