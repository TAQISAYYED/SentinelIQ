import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { flattenError } from "../../utils/dataTransforms";
import Button from "../../components/ui/Button";
import InputField from "../../components/ui/InputField";
import usePageTitle from "../../hooks/usePageTitle";
import "../../components/ui/Button.css";
import "../../components/ui/InputField.css";
import "./LoginPage.css";

export default function LoginPage() {
  usePageTitle("Login");

  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!identifier.trim() || !password.trim()) {
      setError("Please enter email and password.");
      return;
    }

    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      const redirectTo = location.state?.from?.pathname || "/dashboard";
      navigate(redirectTo, { replace: true });
    } catch (requestError) {
      setError(flattenError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-page">
      <article className="auth-card">
        <header>
          <h1>Welcome Back</h1>
          <p>Sign in to monitor refinery machine health and predictive alerts.</p>
        </header>

        {error ? <p className="auth-error">{error}</p> : null}

        <form onSubmit={handleSubmit} className="auth-form">
          <InputField
            label="Email"
            type="text"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder="you@company.com"
            autoFocus
          />

          <InputField
            label="Password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
          />

          <Button type="submit" disabled={submitting}>
            {submitting ? "Signing in..." : "Login"}
          </Button>
        </form>

        <footer>
          <span>Need an account?</span>
          <Link to="/register">Register</Link>
        </footer>
      </article>
    </section>
  );
}
