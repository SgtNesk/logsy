export default function Card({ children, className = "", hover = true, ...props }) {
  return (
    <div
      className={`bg-white rounded-lg border border-slate-200 ${
        hover ? "hover:shadow-md transition-shadow" : ""
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
