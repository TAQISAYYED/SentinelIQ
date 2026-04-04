import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { flattenError } from "../../utils/dataTransforms";
import Button from "../../components/ui/Button";
import InputField from "../../components/ui/InputField";
import usePageTitle from "../../hooks/usePageTitle";
import "../../components/ui/Button.css";
import "../../components/ui/InputField.css";
import "./RegisterPage.css";

const initialForm = {
  username: "",
  email: "",
  password: "",
  first_name: "",
  last_name: "",
};

export default function RegisterPage() {
  usePageTitle("Register");

  const navigate = useNavigate();
  const { register } = useAuth();
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await register(form);
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      setError(flattenError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="register-page">
      <article className="register-card">
        <header>
          <h1>Create Account</h1>
          <p>Configure SentinelIQ access for operations engineers.</p>
        </header>

        {error ? <p className="register-error">{error}</p> : null}

        <form onSubmit={handleSubmit} className="register-form">
          <div className="register-grid">
            <InputField label="First Name" name="first_name" value={form.first_name} onChange={updateField} />
            <InputField label="Last Name" name="last_name" value={form.last_name} onChange={updateField} />
          </div>

          <InputField label="Username" name="username" value={form.username} onChange={updateField} required />
          <InputField label="Email" name="email" type="email" value={form.email} onChange={updateField} required />
          <InputField
            label="Password"
            name="password"
            type="password"
            minLength={8}
            value={form.password}
            onChange={updateField}
            required
          />

          <Button type="submit" disabled={submitting}>
            {submitting ? "Creating..." : "Create Account"}
          </Button>
        </form>

        <footer>
          <span>Already registered?</span>
          <Link to="/login">Sign In</Link>
        </footer>
      </article>
    </section>
  );
}

