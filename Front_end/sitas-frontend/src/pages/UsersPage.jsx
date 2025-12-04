import { useEffect, useState } from "react";
import axios from "axios";
import styles from "./UsersPage.module.css";

const API_URL = import.meta.env.VITE_API_URL;

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [loading, setLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "worker",
  });
  const [currentUser, setCurrentUser] = useState(null);
  const [editUser, setEditUser] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    role: "",
    email: "",
    password: "",
  });

  const token = localStorage.getItem("token");
  const isPlatformAdmin = currentUser?.role === "platform_admin";
  const isCompanyAdmin = currentUser?.role === "admin";

  // Fetch current user and initial data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const userRes = await axios.get(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setCurrentUser(userRes.data);

        if (["platform_admin", "admin"].includes(userRes.data.role)) {
          await fetchCompanies();
        } else if (userRes.data.company?._id) {
          const cid = userRes.data.company._id;
          setSelectedCompanyId(cid);
          await loadCompanyProjects(cid);
        } else {
          alert("No company assigned to your account.");
        }
      } catch (err) {
        console.error(err);
        alert(err.response?.data?.msg || "Failed to fetch user data");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [token]);

  const fetchCompanies = async () => {
    try {
      const res = await axios.get(`${API_URL}/companies`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCompanies(res.data);
    } catch (err) {
      console.error(err);
      alert("Failed to load companies");
    }
  };

  const loadCompanyProjects = async (companyId) => {
    if (!companyId) return;
    setTableLoading(true);
    try {
      const [projectsRes, usersRes] = await Promise.all([
        axios.get(`${API_URL}/companies/${companyId}/projects`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get(`${API_URL}/companies/${companyId}/users`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      setProjects(projectsRes.data || []);
      setUsers(usersRes.data || []);
    } catch (err) {
      console.error(err);
      alert("Failed to load company data");
    } finally {
      setTableLoading(false);
    }
  };

  const handleCompanyChange = (e) => {
    const cid = e.target.value;
    setSelectedCompanyId(cid);
    setSelectedProjectId("");
    if (cid) loadCompanyProjects(cid);
    else {
      setUsers([]);
      setProjects([]);
    }
  };

  const handleProjectChange = (e) => setSelectedProjectId(e.target.value);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleEditChange = (e) =>
    setEditForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!selectedCompanyId || !selectedProjectId)
      return alert("Select company and project first");

    try {
      await axios.post(
        `${API_URL}/companies/${selectedCompanyId}/users`,
        { ...form, projectId: selectedProjectId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await loadCompanyProjects(selectedCompanyId);
      setForm({ name: "", email: "", password: "", role: "worker" });
      alert("User added successfully!");
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.msg || "Failed to add user");
    }
  };

  const openEditModal = (user) => {
    setEditUser(user);
    setEditForm({
      name: user.name,
      role: user.role,
      email: user.email || "",
      password: "",
    });
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!editUser) return;
    try {
      const payload = {
        name: editForm.name,
        role: editForm.role,
        email: editForm.email,
      };
      if (editForm.password) payload.password = editForm.password;

      await axios.put(`${API_URL}/users/${editUser._id}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      await loadCompanyProjects(selectedCompanyId);
      setEditUser(null);
      alert("User updated successfully!");
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.msg || "Failed to update user");
    }
  };

  // const handleDelete = async (userId) => {
  //   if (!window.confirm("Are you sure you want to delete this user?")) return;
  //   try {
  //     await axios.delete(`${API_URL}/users/${userId}`, {
  //       headers: { Authorization: `Bearer ${token}` },
  //     });
  //     await loadCompanyProjects(selectedCompanyId);
  //     alert("User deleted successfully!");
  //   } catch (err) {
  //     console.error(err);
  //     alert(err.response?.data?.msg || "Failed to delete user");
  //   }
  // };

  const handleDelete = async (userId) => {
  if (!window.confirm("Are you sure you want to remove this user?")) return;

  try {
    // Make sure selectedProjectId is defined
    if (!selectedProjectId) {
      alert("Please select a project first.");
      return;
    }

    // ✅ Delete (unassign) user from the selected project
    await axios.delete(
      `${API_URL}/users/${userId}?projectId=${selectedProjectId}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    // Reload users for the company/project
    await loadCompanyProjects(selectedCompanyId);

    alert("User unassigned from project successfully!");
  } catch (err) {
    console.error("Delete user error:", err);
    alert(err.response?.data?.msg || "Failed to remove user");
  }
};

  if (loading)
    return (
      <div className={styles.container}>
        <p className={styles.loading}>Loading user data...</p>
      </div>
    );

  const projectUsers = selectedProjectId
    ? users.filter((u) =>
        u.assignedProjects?.some(
          (p) => String(p._id || p) === String(selectedProjectId)
        )
      )
    : [];

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Company Users</h1>

      {/* Guidance info for UX */}
      {isPlatformAdmin && !selectedCompanyId && (
        <div className={styles.infoBox}>
          <p>💡 Please select a company to view or manage its projects.</p>
        </div>
      )}
      {(isPlatformAdmin || isCompanyAdmin) &&
        selectedCompanyId &&
        !selectedProjectId && (
          <div className={styles.infoBox}>
            <p>💡 Please select a project to view or manage its users.</p>
          </div>
        )}

      {/* Company selector */}
      {["platform_admin", "admin"].includes(currentUser.role) && (
        <div className={styles.selectorGroup}>
          <label>Select Company:</label>
          <select
            value={selectedCompanyId}
            onChange={handleCompanyChange}
            className={styles.input}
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

      {/* Project selector */}
      {selectedCompanyId && (
        <div className={styles.selectorGroup}>
          <label>Select Project:</label>
          <select
            value={selectedProjectId}
            onChange={handleProjectChange}
            className={styles.input}
          >
            <option value="">-- Select Project --</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Add user form */}
      {selectedCompanyId && selectedProjectId && (
        <form onSubmit={handleAddUser} className={styles.form}>
          <input
            name="name"
            placeholder="Name"
            value={form.name}
            onChange={handleChange}
            className={styles.input}
            required
          />
          <input
            name="email"
            placeholder="Email"
            type="email"
            value={form.email}
            onChange={handleChange}
            className={styles.input}
            required
          />
          <input
            name="password"
            placeholder="Password"
            type="password"
            value={form.password}
            onChange={handleChange}
            className={styles.input}
            required
          />
          <select
            name="role"
            value={form.role}
            onChange={handleChange}
            className={styles.input}
          >
            <option value="worker">Worker</option>
            <option value="engineer">Engineer</option>
            <option value="pm">PM</option>
            <option value="storekeeper">Storekeeper</option>
          </select>
          <button type="submit" className={styles.addButton}>
            Add User
          </button>
        </form>
      )}

      {/* Users table */}
      {selectedCompanyId && (
        <div className={styles.tableWrapper}>
          {tableLoading ? (
            <p className={styles.loading}>Loading users...</p>
          ) : projectUsers.length > 0 ? (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {projectUsers.map((user) => (
                  <tr key={user._id}>
                    <td>{user.name}</td>
                    <td>{user.email}</td>
                    <td>{user.role}</td>
                    <td>
                      <button
                        onClick={() => openEditModal(user)}
                        className={styles.editButton}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(user._id)}
                        className={styles.deleteButton}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : selectedProjectId ? (
            <p className={styles.emptyState}>No users found.</p>
          ) : null}
        </div>
      )}

      {/* Edit user modal */}
      {editUser && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3>Edit User: {editUser.name}</h3>
            <form onSubmit={handleUpdateUser} className={styles.form}>
              <input
                name="name"
                value={editForm.name}
                onChange={handleEditChange}
                className={styles.input}
                required
              />
              <input
                name="email"
                type="email"
                placeholder="Email"
                value={editForm.email}
                onChange={handleEditChange}
                className={styles.input}
                required
              />
              <input
                name="password"
                type="password"
                placeholder="New Password (leave blank to keep old)"
                value={editForm.password}
                onChange={handleEditChange}
                className={styles.input}
              />
              <select
                name="role"
                value={editForm.role}
                onChange={handleEditChange}
                className={styles.input}
              >
                <option value="worker">Worker</option>
                <option value="engineer">Engineer</option>
                <option value="pm">PM</option>
                <option value="storekeeper">Storekeeper</option>
              </select>
              <div className={styles.modalActions}>
                <button type="submit" className={styles.updateButton}>
                  Update
                </button>
                <button
                  type="button"
                  onClick={() => setEditUser(null)}
                  className={styles.cancelButton}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
