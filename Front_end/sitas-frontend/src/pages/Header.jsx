import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import axios from 'axios';
import styles from './Header.module.css';
import Sidebar from './Sidebar';

const API_URL = import.meta.env.VITE_API_URL;

function Header() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const userName = localStorage.getItem('userName') || 'User';
  const userRole = localStorage.getItem('role') || '';

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  // Fetch unread notification count
  useEffect(() => {
    if (!token) return;

    const fetchUnreadCount = async () => {
      try {
        const res = await axios.get(`${API_URL}/notifications/count/unread`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setUnreadCount(res.data.count || 0);
      } catch (err) {
        console.error('Error fetching unread count:', err);
      }
    };

    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000); // Poll every 30 seconds
    return () => clearInterval(interval);
  }, [token]);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  return (
    <>
      <header className={styles.header}>
        <div className={styles.appInfo}>
          <NavLink to={token ? "/dashboard" : "/login"} className={styles.appTitle}>
            SITAS Pro
          </NavLink>
        </div>

        {/* Desktop user info: hide on mobile */}
        <div className={styles.userInfoDesktop}>
          {!token ? (
            <>
              <NavLink to="/login" className={styles.link}>Login</NavLink>
              <NavLink to="/signup" className={styles.link}>Sign Up</NavLink>
            </>
          ) : (
            <>
              <NavLink to="/notifications" className={styles.notificationIcon}>
                🔔
                {unreadCount > 0 && (
                  <span className={styles.notificationBadge}>{unreadCount}</span>
                )}
              </NavLink>
              <span className={styles.welcomeText}>
                Welcome, {userName} {userRole && `(${userRole})`}
              </span>
              <button onClick={handleLogout} className={styles.logoutButton}>Logout</button>
            </>
          )}
        </div>

        {/* Hamburger for mobile */}
        <button className={styles.hamburger} onClick={toggleSidebar}>☰</button>
      </header>

      {/* Sidebar drawer */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={toggleSidebar}
        token={token}
        userName={userName}
        userRole={userRole}
        handleLogout={handleLogout}
      />
    </>
  );
}

export default Header;
