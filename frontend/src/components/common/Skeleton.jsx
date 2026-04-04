import "./Skeleton.css";

export function SkeletonBlock({ width = "100%", height = "14px", className = "" }) {
  const compact = height === "12px";
  const fullWidth = width === "100%";
  const classes = ["skeleton"];

  if (compact) {
    classes.push("skeleton--compact");
  }

  if (!fullWidth && width === "auto") {
    classes.push("skeleton--auto");
  }

  if (className) {
    classes.push(className);
  }

  return <span className={classes.join(" ")} />;
}

export function SkeletonTable({ rows = 6, cols = 5 }) {
  return (
    <div className="skeleton-table">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div className="skeleton-table__row" key={`row-${rowIndex}`}>
          {Array.from({ length: cols }).map((__, colIndex) => (
            <SkeletonBlock key={`col-${rowIndex}-${colIndex}`} height="12px" />
          ))}
        </div>
      ))}
    </div>
  );
}
