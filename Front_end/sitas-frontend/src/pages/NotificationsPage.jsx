import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import styles from "./NotificationsPage.module.css";

const API_URL = import.meta.env.VITE_API_URL;

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("All");
  const [filter, setFilter] = useState("all"); // all, unread, read
  const [typeFilter, setTypeFilter] = useState("all"); // all, request, return, tool, low_stock
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedNotifications, setSelectedNotifications] = useState([]);
  const [bulkDeleteMode, setBulkDeleteMode] = useState(false);
  const [deleteConfirmModal, setDeleteConfirmModal] = useState({ open: false, id: null, isBulk: false });
  
  const token = localStorage.getItem("token");
  const userRole = localStorage.getItem("role") || "worker";
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  // Fetch initial data (companies for platform admin, projects for others)
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const userRes = await axios.get(`${API_URL}/auth/me`, authHeaders);
        const userData = userRes.data;

        if (["platform_admin", "admin"].includes(userData.role)) {
          // Platform admin: fetch all companies
          const companiesRes = await axios.get(`${API_URL}/companies`, authHeaders);
          setCompanies(companiesRes.data || []);
          setLoading(false);
        } else if (userData.company?._id) {
          // Company admin or other roles: auto-select their company
          const companyId = userData.company._id;
          setSelectedCompanyId(companyId);
          await loadCompanyProjects(companyId);
        }
      } catch (err) {
        console.error("Error fetching initial data", err);
        setError(err.response?.data?.msg || "Failed to load initial data");
        setLoading(false);
      }
    };
    fetchInitialData();
  }, []);

  // Load projects for selected company
  const loadCompanyProjects = useCallback(async (companyId) => {
    if (!companyId) {
      setProjects([]);
      setSelectedProjectId("All");
      return;
    }

    try {
      let res;
      if (["worker", "engineer", "pm", "storekeeper"].includes(userRole)) {
        // Fetch only assigned projects
        res = await axios.get(`${API_URL}/projects/assigned`, authHeaders);
      } else {
        // Fetch all company projects
        res = await axios.get(`${API_URL}/companies/${companyId}/projects`, authHeaders);
      }
      setProjects(res.data || []);
      setSelectedProjectId("All");
    } catch (err) {
      console.error("Error fetching projects", err);
      setError(err.response?.data?.msg || "Failed to load projects");
    }
  }, [userRole]);

  // Handle company change (for platform admin)
  const handleCompanyChange = (e) => {
    const companyId = e.target.value;
    setSelectedCompanyId(companyId);
    setSelectedProjectId("All");
    setNotifications([]);

    if (companyId) {
      loadCompanyProjects(companyId);
    } else {
      setProjects([]);
    }
  };

  // Fetch notifications
  useEffect(() => {
    if (!selectedCompanyId && ["platform_admin", "admin"].includes(userRole)) {
      setLoading(false);
      return;
    }

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000); // Poll every 30 seconds
    return () => clearInterval(interval);
  }, [selectedCompanyId, selectedProjectId]);

  const fetchNotifications = async () => {
    if (!selectedCompanyId && ["platform_admin", "admin"].includes(userRole)) {
      return;
    }

    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (selectedCompanyId) params.append("companyId", selectedCompanyId);
      if (selectedProjectId) params.append("projectId", selectedProjectId);

      const res = await axios.get(`${API_URL}/notifications?${params.toString()}`, authHeaders);
      setNotifications(res.data || []);
    } catch (err) {
      console.error("Error fetching notifications:", err);
      setError(err.response?.data?.msg || "Failed to fetch notifications");
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id) => {
    try {
      await axios.put(`${API_URL}/notifications/${id}/read`, {}, authHeaders);
      fetchNotifications();
    } catch (err) {
      console.error("Error marking read:", err);
    }
  };

  const markAllAsRead = async () => {
    try {
      const unreadIds = filteredNotifications.filter(n => !n.isRead).map(n => n._id);
      await Promise.all(unreadIds.map(id => 
        axios.put(`${API_URL}/notifications/${id}/read`, {}, authHeaders)
      ));
      fetchNotifications();
    } catch (err) {
      console.error("Error marking all as read:", err);
    }
  };

  const openDeleteConfirm = (id) => {
    setDeleteConfirmModal({ open: true, id, isBulk: false });
  };

  const deleteNotification = async () => {
    const { id } = deleteConfirmModal;
    
    try {
      await axios.delete(`${API_URL}/notifications/${id}`, authHeaders);
      setDeleteConfirmModal({ open: false, id: null, isBulk: false });
      fetchNotifications();
    } catch (err) {
      console.error("Error deleting:", err);
      alert(err.response?.data?.msg || "Failed to delete notification");
    }
  };

  const toggleSelectNotification = (id) => {
    setSelectedNotifications(prev =>
      prev.includes(id) ? prev.filter(nid => nid !== id) : [...prev, id]
    );
  };

  const selectAllNotifications = () => {
    setSelectedNotifications(filteredNotifications.map(n => n._id));
  };

  const deselectAllNotifications = () => {
    setSelectedNotifications([]);
  };

  const openBulkDeleteConfirm = () => {
    if (selectedNotifications.length === 0) return;
    setDeleteConfirmModal({ open: true, id: null, isBulk: true });
  };

  const deleteSelectedNotifications = async () => {
    try {
      await Promise.all(
        selectedNotifications.map(id => axios.delete(`${API_URL}/notifications/${id}`, authHeaders))
      );
      setSelectedNotifications([]);
      setBulkDeleteMode(false);
      setDeleteConfirmModal({ open: false, id: null, isBulk: false });
      fetchNotifications();
    } catch (err) {
      console.error("Error deleting notifications:", err);
      alert("Failed to delete some notifications");
    }
  };

  // Get notification icon and color based on type
  const getNotificationStyle = (type) => {
    switch (type) {
      case "request_flow":
        return { icon: "📝", color: "#2196f3", bg: "#e3f2fd" };
      case "low_stock":
        return { icon: "⚠️", color: "#ff9800", bg: "#fff3e0" };
      case "material_return":
        return { icon: "↩️", color: "#9c27b0", bg: "#f3e5f5" };
      case "tool_request":
        return { icon: "🔧", color: "#4caf50", bg: "#e8f5e9" };
      case "tool_return":
        return { icon: "🔙", color: "#00bcd4", bg: "#e0f7fa" };
      default:
        return { icon: "🔔", color: "#607d8b", bg: "#eceff1" };
    }
  };

  // Filter notifications
  const filteredNotifications = notifications.filter(n => {
    // Filter by read status
    if (filter === "unread" && n.isRead) return false;
    if (filter === "read" && !n.isRead) return false;

    // Filter by type
    if (typeFilter === "request" && n.type !== "request_flow") return false;
    if (typeFilter === "return" && n.type !== "material_return") return false;
    if (typeFilter === "tool" && !["tool_request", "tool_return"].includes(n.type)) return false;
    if (typeFilter === "low_stock" && n.type !== "low_stock") return false;

    return true;
  });

  const unreadCount = notifications.filter(n => !n.isRead).length;

  if (loading && !selectedCompanyId) {
    return <div className={styles.container}>Loading...</div>;
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>
          🔔 Notifications
          {unreadCount > 0 && <span className={styles.badge}>{unreadCount}</span>}
        </h1>
      </div>

      {/* Info boxes for guidance */}
      {["platform_admin", "admin"].includes(userRole) && !selectedCompanyId && (
        <div className={styles.infoBox}>
          <p>💡 Please select a company to view notifications.</p>
        </div>
      )}

      {/* Company selector (for platform_admin and admin) */}
      {["platform_admin", "admin"].includes(userRole) && (
        <div className={styles.selectorGroup}>
          <label>Select Company:</label>
          <select
            value={selectedCompanyId}
            onChange={handleCompanyChange}
            className={styles.companySelect}
          >
            <option value="">-- Select Company --</option>
            {companies.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Project selector (shown after company is selected) */}
      {selectedCompanyId && projects.length > 0 && (
        <div className={styles.selectorGroup}>
          <label>Filter by Project:</label>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className={styles.input}
          >
            <option value="All">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Filters */}
      {selectedCompanyId && (
        <div className={styles.filterBar}>
          <div className={styles.filterGroup}>
            <button
              className={`${styles.filterBtn} ${filter === "all" ? styles.active : ""}`}
              onClick={() => setFilter("all")}
            >
              All ({notifications.length})
            </button>
            <button
              className={`${styles.filterBtn} ${filter === "unread" ? styles.active : ""}`}
              onClick={() => setFilter("unread")}
            >
              Unread ({unreadCount})
            </button>
            <button
              className={`${styles.filterBtn} ${filter === "read" ? styles.active : ""}`}
              onClick={() => setFilter("read")}
            >
              Read ({notifications.length - unreadCount})
            </button>
          </div>

          <div className={styles.filterGroup}>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className={styles.typeFilter}
            >
              <option value="all">All Types</option>
              <option value="request">Material Requests</option>
              <option value="return">Material Returns</option>
              <option value="tool">Tool Requests/Returns</option>
              <option value="low_stock">Low Stock Alerts</option>
            </select>
          </div>

          {unreadCount > 0 && (
            <button className={styles.markAllBtn} onClick={markAllAsRead}>
              Mark All as Read
            </button>
          )}
          
          <button 
            className={styles.bulkDeleteToggle} 
            onClick={() => {
              setBulkDeleteMode(!bulkDeleteMode);
              setSelectedNotifications([]);
            }}
          >
            {bulkDeleteMode ? "Cancel Selection" : "Select Multiple"}
          </button>
        </div>
      )}

      {/* Bulk actions bar */}
      {bulkDeleteMode && selectedNotifications.length > 0 && (
        <div className={styles.bulkActions}>
          <span>{selectedNotifications.length} selected</span>
          <button onClick={selectAllNotifications}>Select All</button>
          <button onClick={deselectAllNotifications}>Deselect All</button>
          <button className={styles.deleteSelectedBtn} onClick={openBulkDeleteConfirm}>
            Delete Selected
          </button>
          <button className={styles.cancelSelectionBtn} onClick={() => {
            setBulkDeleteMode(false);
            setSelectedNotifications([]);
          }}>
            Cancel
          </button>
        </div>
      )}

      {/* Show loading or error states */}
      {loading && selectedCompanyId && (
        <div className={styles.loading}>Loading notifications...</div>
      )}
      {error && <div className={styles.error}>{error}</div>}

      {/* Notifications list */}
      {!selectedCompanyId && ["platform_admin", "admin"].includes(userRole) ? (
        <div className={styles.emptyState}>
          <p>Select a company to view notifications</p>
        </div>
      ) : filteredNotifications.length === 0 ? (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>🔕</div>
          <p>No notifications found</p>
          <small>You're all caught up!</small>
        </div>
      ) : (
        <div className={styles.notificationsList}>
          {filteredNotifications.map((n) => {
            const style = getNotificationStyle(n.type);
            return (
              <div
                key={n._id}
                className={`${styles.notificationCard} ${n.isRead ? styles.read : styles.unread}`}
              >
                {bulkDeleteMode && (
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={selectedNotifications.includes(n._id)}
                    onChange={() => toggleSelectNotification(n._id)}
                  />
                )}

                <div className={styles.iconWrapper} style={{ backgroundColor: style.bg }}>
                  <span className={styles.icon} style={{ color: style.color }}>
                    {style.icon}
                  </span>
                </div>

                <div className={styles.content}>
                  <div className={styles.titleRow}>
                    <h3 className={styles.notificationTitle}>{n.title || "Notification"}</h3>
                    {!n.isRead && <span className={styles.unreadDot}></span>}
                  </div>

                  <p className={styles.message}>{n.message}</p>

                  <div className={styles.meta}>
                    {n.projectId?.name && (
                      <span className={styles.metaItem}>
                        📁 {n.projectId.name}
                      </span>
                    )}
                    {n.materialId?.name && (
                      <span className={styles.metaItem}>
                        📦 {n.materialId.name}
                      </span>
                    )}
                    <span className={styles.metaItem}>
                      🕒 {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className={styles.actions}>
                  {!n.isRead && (
                    <button
                      className={styles.readBtn}
                      onClick={() => markAsRead(n._id)}
                      title="Mark as read"
                    >
                      ✓
                    </button>
                  )}
                  <button
                    className={styles.deleteBtn}
                    onClick={() => openDeleteConfirm(n._id)}
                    title="Delete"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmModal.open && (
        <div className={styles.modalOverlay} onClick={() => setDeleteConfirmModal({ open: false, id: null, isBulk: false })}>
          <div className={styles.deleteModal} onClick={(e) => e.stopPropagation()}>
            <h3>Confirm Delete</h3>
            <p>
              {deleteConfirmModal.isBulk
                ? `Are you sure you want to delete ${selectedNotifications.length} notification(s)?`
                : "Are you sure you want to delete this notification?"}
            </p>
            <div className={styles.modalActions}>
              <button
                className={styles.confirmDeleteBtn}
                onClick={deleteConfirmModal.isBulk ? deleteSelectedNotifications : deleteNotification}
              >
                Delete
              </button>
              <button
                className={styles.cancelBtn}
                onClick={() => setDeleteConfirmModal({ open: false, id: null, isBulk: false })}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
