import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";

export default function Dashboard() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const cards = [
    { icon: "🌡️", title: "Sensor Readings", desc: "Submit pump/valve data", path: "/sensor-form" },
    { icon: "⚠️", title: "Alerts", desc: "View anomaly alerts", path: "/alerts" },
    { icon: "📊", title: "Predictions", desc: "ML-based predictions", path: "/predictions" },
    { icon: "📝", title: "Reports", desc: "Maintenance reports", path: "/reports" },
  ];

  return (
    <div style={styles.container}>
      <div style={styles.topBar}>
        <h1 style={styles.logo}>SentinelIQ</h1>
        <div style={styles.userInfo}>
          <span style={styles.username}>👤 {user?.username || "Admin"}</span>
          <button onClick={handleLogout} style={styles.logoutBtn}>Logout</button>
        </div>
      </div>
      <div style={styles.content}>
        <h2 style={styles.welcome}>Welcome to SentinelIQ Dashboard</h2>
        <p style={styles.subtitle}>Your sensor monitoring system is running.</p>
        <div style={styles.grid}>
          {cards.map((card) => (
            <div
              key={card.title}
              style={styles.card}
              onClick={() => navigate(card.path)}
            >
              <div style={styles.cardIcon}>{card.icon}</div>
              <h3 style={styles.cardTitle}>{card.title}</h3>
              <p style={styles.cardDesc}>{card.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: { minHeight: "100vh", background: "#0f172a", color: "#f1f5f9" },
  topBar: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "1rem 2rem", background: "#1e293b", borderBottom: "1px solid #334155",
  },
  logo: { color: "#3b82f6", margin: 0 },
  userInfo: { display: "flex", alignItems: "center", gap: "1rem" },
  username: { color: "#94a3b8" },
  logoutBtn: {
    padding: "0.5rem 1rem", background: "#ef4444", color: "#fff",
    border: "none", borderRadius: "6px", cursor: "pointer",
  },
  content: { padding: "2rem" },
  welcome: { color: "#f1f5f9", marginBottom: "0.5rem" },
  subtitle: { color: "#94a3b8", marginBottom: "2rem" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem" },
  card: {
    background: "#1e293b", padding: "1.5rem", borderRadius: "12px",
    border: "1px solid #334155", cursor: "pointer", transition: "border-color 0.2s",
  },
  cardIcon: { fontSize: "2rem", marginBottom: "0.75rem" },
  cardTitle: { color: "#f1f5f9", margin: "0 0 0.5rem" },
  cardDesc: { color: "#94a3b8", fontSize: "0.85rem", margin: 0 },
};