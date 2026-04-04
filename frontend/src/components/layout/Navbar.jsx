import { Bell, Menu, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Button from "../ui/Button";
import "./Navbar.css";

export default function Navbar({ mode = "public", onMenuToggle }) {
  const navigate = useNavigate();
  const { user } = useAuth();

  if (mode === "app") {
    return (
      <header className="crm-topbar">
        <div className="crm-topbar__left">
          <button type="button" className="crm-topbar__menu" onClick={onMenuToggle} aria-label="Toggle sidebar">
            <Menu size={18} />
          </button>
          <div className="crm-topbar__search">
            <Search size={16} />
            <input type="search" placeholder="Search machines, alerts, reports..." />
          </div>
        </div>

        <div className="crm-topbar__right">
          <button type="button" className="crm-topbar__icon" aria-label="Notifications">
            <Bell size={16} />
          </button>

          <button type="button" className="crm-topbar__profile" onClick={() => navigate("/dashboard")}>
            <span className="crm-topbar__avatar">{(user?.username || "S").slice(0, 1).toUpperCase()}</span>
            <span>
              <strong>{user?.username || "User"}</strong>
              <small>{user?.email || "SentinelIQ"}</small>
            </span>
          </button>
        </div>
      </header>
    );
  }

  return (
    <header className="public-topbar">
      <div className="public-topbar__inner">
        <button type="button" className="public-topbar__brand" onClick={() => navigate("/")}>
          <span className="public-topbar__logo">SI</span>
          <span>SentinelIQ</span>
        </button>

        <div className="public-topbar__actions">
          {user ? (
            <Button size="sm" onClick={() => navigate("/dashboard")}>
              Dashboard
            </Button>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => navigate("/register")}>
                Register
              </Button>
              <Button size="sm" onClick={() => navigate("/login")}>
                Login
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
