import "./InputField.css";

export default function InputField({
  label,
  error,
  as = "input",
  className = "",
  children,
  ...props
}) {
  const Element = as;

  return (
    <label className={`ui-input ${className}`.trim()}>
      {label ? <span className="ui-input__label">{label}</span> : null}
      {as === "select" ? (
        <select className={`ui-input__control ${error ? "ui-input__control--error" : ""}`} {...props}>
          {children}
        </select>
      ) : (
        <Element className={`ui-input__control ${error ? "ui-input__control--error" : ""}`} {...props}>
          {children}
        </Element>
      )}
      {error ? <small className="ui-input__error">{error}</small> : null}
    </label>
  );
}
