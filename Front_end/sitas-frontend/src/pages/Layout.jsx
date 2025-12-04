import React from "react";
import { Outlet } from "react-router-dom";
import Header from "./Header";
import Footer from "./Footer";
import Sidebar from "./Sidebar";
import styles from "./Layout.module.css";

export default function Layout() {
  // Manage sidebar open state for mobile
  const [isSidebarOpen, setSidebarOpen] = React.useState(false);

  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/login";
  };

  return (
    <div className={styles.layout}>
      <header className={styles.header}><Header toggleSidebar={() => setSidebarOpen(!isSidebarOpen)} /></header>
      <Sidebar isOpen={isSidebarOpen} onClose={() => setSidebarOpen(false)} handleLogout={handleLogout} />
      <main className={styles.content}><Outlet /></main>
      <footer className={styles.footer}><Footer /></footer>
    </div>
  );
}
