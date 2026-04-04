import { Activity, Bell, FileText, History, LayoutDashboard, LogOut } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "./Sidebar.css";

const navItems = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "Alerts", to: "/alerts", icon: Bell },
  { label: "Reports", to: "/reports", icon: FileText },
  { label: "History", to: "/history", icon: History },
  { label: "Predict", to: "/predict", icon: Activity },
];

export default function Sidebar({ isOpen, onClose }) {
  const navigate = useNavigate();
  const { logout, user } = useAuth();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <>
      <aside className={`crm-sidebar ${isOpen ? "crm-sidebar--open" : ""}`}>
        <button type="button" className="crm-sidebar__brand" onClick={() => navigate("/dashboard")}>
          <span className="crm-sidebar__brand-mark">SI</span>
          <span className="crm-sidebar__brand-text">SentinelIQ</span>
        </button>

        <nav className="crm-sidebar__nav" aria-label="Sidebar">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  isActive ? "crm-sidebar__link crm-sidebar__link--active" : "crm-sidebar__link"
                }
                onClick={onClose}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="crm-sidebar__footer">
          <article className="crm-sidebar__upgrade-card">
            <p>Upgrade your insights</p>
            <small>Enable deeper anomaly analytics and longer retention.</small>
          </article>

          <div className="crm-sidebar__user-row">
            <span className="crm-sidebar__avatar">{(user?.username || "S").slice(0, 1).toUpperCase()}</span>
            <div>
              <strong>{user?.username || "Sentinel User"}</strong>
              <small>{user?.email || "No email"}</small>
            </div>
          </div>

          <button type="button" className="crm-sidebar__logout" onClick={handleLogout}>
            <LogOut size={15} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {isOpen ? <button className="crm-sidebar__backdrop" type="button" onClick={onClose} aria-label="Close menu" /> : null}
    </>
  );
}
