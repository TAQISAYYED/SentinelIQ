import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import "./AppShell.css";

export default function AppShell({ children }) {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="app-shell__content">
        <Navbar mode="app" onMenuToggle={() => setSidebarOpen((prev) => !prev)} />
        <main className="app-shell__main">{children ?? <Outlet />}</main>
      </div>
    </div>
  );
}
