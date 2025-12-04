import React from "react";
import { NavLink } from "react-router-dom";
import styles from "./Sidebar.module.css";

function Sidebar({ isOpen, onClose, token, userName, userRole, handleLogout }) {
  if (!token) return null;

  const canView = (allowedRoles) =>
    token && userRole && allowedRoles.includes(userRole);
  const isMobile = window.innerWidth < 769;

  return (
    <>
      {isMobile && isOpen && (
        <div className={styles.overlay} onClick={onClose}></div>
      )}

      <aside className={`${styles.sidebar} ${isOpen ? styles.open : ""}`}>
        <div className={styles.content} onClick={(e) => e.stopPropagation()}>
          {isMobile && (
            <button className={styles.close} onClick={onClose}>
              ×
            </button>
          )}

          {token && (
            <nav className={styles.menu}>
              <ul>
                {/* Dashboard & Admin Tools */}
                {canView(["admin", "company_admin", "platform_admin"]) && (
                  <li>
                    <NavLink
                      to="/dashboard"
                      className={({ isActive }) =>
                        isActive ? styles.active : ""
                      }
                    >
                      🏠 Dashboard
                    </NavLink>
                  </li>
                )}

                {canView(["admin", "platform_admin"]) && (
                  <li>
                    <NavLink
                      to="/companies"
                      className={({ isActive }) =>
                        isActive ? styles.active : ""
                      }
                    >
                      🏢 Companies
                    </NavLink>
                  </li>
                )}

                {canView(["admin", "company_admin", "platform_admin"]) && (
                  <>
                    <li>
                      <NavLink
                        to="/company-profile"
                        className={({ isActive }) =>
                          isActive ? styles.active : ""
                        }
                      >
                        📝 Company Profile
                      </NavLink>
                    </li>
                    <li>
                      <NavLink
                        to="/users"
                        className={({ isActive }) =>
                          isActive ? styles.active : ""
                        }
                      >
                        👥 Users
                      </NavLink>
                    </li>
                    <li>
                      <NavLink
                        to="/projects"
                        className={({ isActive }) =>
                          isActive ? styles.active : ""
                        }
                      >
                        🏗️ Projects
                      </NavLink>
                    </li>
                  </>
                )}

                {/* Materials (storekeeper + admin + company_admin + platform_admin) */}
                {canView([
                  "admin",
                  "storekeeper",
                  "company_admin",
                  "platform_admin",
                ]) && (
                  <>
                  <li>
                    <NavLink
                      to="/materials"
                      className={({ isActive }) =>
                        isActive ? styles.active : ""
                      }
                    >
                      📦 Materials
                    </NavLink>
                  </li>
                      <li>
      <NavLink
        to="/tools"
        className={({ isActive }) =>
          isActive ? styles.active : ""
        }
      >
        🔨 Tools
      </NavLink>
    </li>
    </>
                )}

                {/* Requests, Notifications, Reports (worker, engineer, pm, etc.) */}
{canView([
  "worker",
  "engineer",
  "pm",
  "storekeeper",
  "admin",
  "company_admin",
  "platform_admin",
]) && (
  <>
    <li>
      <NavLink
        to="/requests"
        className={({ isActive }) => (isActive ? styles.active : "")}
      >
        📥 Requests
      </NavLink>
    </li>

    <li>
      <NavLink
        to="/returns"
        className={({ isActive }) => (isActive ? styles.active : "")}
      >
        ♻️ Returns
      </NavLink>
    </li>

    {/* <li>
      <NavLink
        to="/tools"
        className={({ isActive }) => (isActive ? styles.active : "")}
      >
        🔨 Tools
      </NavLink>
    </li> */}
<li>
  <NavLink
    to="/tool-management"
    className={({ isActive }) => (isActive ? styles.active : "")}
  >
    🔧 Tool Request & Return
  </NavLink>
</li>
    <li>
      <NavLink
        to="/notifications"
        className={({ isActive }) => (isActive ? styles.active : "")}
      >
        🔔 Notifications
      </NavLink>
    </li>

    <li>
      <NavLink
        to="/reports"
        className={({ isActive }) => (isActive ? styles.active : "")}
      >
        📊 Reports
      </NavLink>
    </li>
  </>
)}

              </ul>
            </nav>
          )}

          {/* Footer / User Info */}
          <div className={styles.mobileUserInfo}>
            {!token ? (
              <>
                <NavLink to="/login" className={styles.link}>
                  Login
                </NavLink>
                <NavLink to="/signup" className={styles.link}>
                  Sign Up
                </NavLink>
              </>
            ) : (
              <>
                <span className={styles.welcomeText}>
                  Welcome, {userName} ({userRole})
                </span>
                <button onClick={handleLogout} className={styles.logoutButton}>
                  Logout
                </button>
              </>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
