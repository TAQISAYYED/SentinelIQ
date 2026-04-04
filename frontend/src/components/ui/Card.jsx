import "./Card.css";

export default function Card({ title, subtitle, actions, children, className = "" }) {
  return (
    <section className={`ui-card ${className}`.trim()}>
      {title || subtitle || actions ? (
        <header className="ui-card__header">
          <div>
            {title ? <h3>{title}</h3> : null}
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          {actions ? <div className="ui-card__actions">{actions}</div> : null}
        </header>
      ) : null}
      <div className="ui-card__body">{children}</div>
    </section>
  );
}
