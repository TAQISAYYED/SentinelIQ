import "./InlineMessage.css";

export default function InlineMessage({ kind = "info", message }) {
  if (!message) {
    return null;
  }

  return <div className={`inline-message inline-message--${kind}`}>{message}</div>;
}
