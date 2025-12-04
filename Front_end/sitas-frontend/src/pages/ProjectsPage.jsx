import React, { useEffect, useState } from "react";
import axios from "axios";
import styles from "./ProjectsPage.module.css";

const API_URL = import.meta.env.VITE_API_URL;

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [users, setUsers] = useState([]); // for manager dropdown
  const [userRole, setUserRole] = useState("");
  const [activeCompanyId, setActiveCompanyId] = useState(""); // 👈 Selected company ID
  const [form, setForm] = useState({
    name: "",
    description: "",
    managerId: "",
    startDate: "",
    status: "ongoing",
    company: "", // 👈 Matches backend schema
  });
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchingData, setFetchingData] = useState(false);

  const token = localStorage.getItem("token");

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await axios.get(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        setUserRole(res.data.role);

        if (res.data.role === "company_admin") {
          const cid = res.data.company?._id;
          setActiveCompanyId(cid);
          setForm((prev) => ({ ...prev, company: cid }));
          loadCompanyData(cid);
        } else if (
          res.data.role === "platform_admin" ||
          res.data.role === "admin"
        ) {
          fetchCompanies();
        }
        setLoading(false);
      } catch (err) {
        console.error(err);
        alert(err.response?.data?.msg || "Failed to fetch user");
        setLoading(false);
      }
    };
    fetchUser();
  }, []);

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

  const fetchProjects = async (cid) => {
    if (!cid && (userRole === "platform_admin" || userRole === "admin")) {
      console.warn("No company selected. Skipping project fetch.");
      return [];
    }

    try {
      const res = await axios.get(`${API_URL}/projects?companyId=${cid}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return res.data;
    } catch (err) {
      console.error("Failed to fetch projects:", err);
      alert("Failed to load projects");
      return [];
    }
  };

  const fetchCompanyUsers = async (cid) => {
    try {
      const res = await axios.get(`${API_URL}/companies/${cid}/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return res.data;
    } catch (err) {
      console.error("Failed to fetch users:", err);
      alert("Failed to load managers");
      return [];
    }
  };

  const loadCompanyData = async (cid) => {
    if (!cid) return;
    setFetchingData(true);
    try {
      const [fetchedProjects, fetchedUsers] = await Promise.all([
        fetchProjects(cid),
        fetchCompanyUsers(cid),
      ]);
      setProjects(fetchedProjects);
      setUsers(fetchedUsers);
    } finally {
      setFetchingData(false);
    }
  };

  const handleCompanyChange = (e) => {
    const cid = e.target.value;
    setActiveCompanyId(cid);
    setForm((prev) => ({ ...prev, company: cid })); // 👈 Keep form in sync
    setProjects([]);
    setUsers([]);
    if (cid) {
      loadCompanyData(cid);
    }
  };

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name) return alert("Project name is required");

    // Extra safety: block if platform admin hasn't selected company
    if (
      (userRole === "platform_admin" || userRole === "admin") &&
      !activeCompanyId
    ) {
      return alert("Please select a company first.");
    }

    // 👇 Always send "company" field — backend accepts it
    const payload = {
      name: form.name,
      description: form.description,
      company: activeCompanyId, // 👈 Unified for both roles
      managerId: form.managerId || undefined,
      startDate: form.startDate || undefined,
      status: form.status,
    };

    try {
      if (editId) {
        await axios.put(`${API_URL}/projects/${editId}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        alert("Project updated successfully!");
      } else {
        await axios.post(`${API_URL}/projects`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        alert("Project created successfully!");
      }

      if (activeCompanyId) {
        loadCompanyData(activeCompanyId);
      }
      resetForm();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.msg || "Operation failed. Please try again.");
    }
  };

  // 👇 FIXED: Always reset company to activeCompanyId
  const resetForm = () => {
    setForm({
      name: "",
      description: "",
      managerId: "",
      startDate: "",
      status: "ongoing",
      company: activeCompanyId, // 👈 PRESERVE selected company
    });
    setEditId(null);
  };

  const handleEdit = async (project) => {
    // If platform admin and company differs, reload users FIRST
    if (
      (userRole === "platform_admin" || userRole === "admin") &&
      project.company?._id !== activeCompanyId
    ) {
      setFetchingData(true);
      try {
        const newUsers = await fetchCompanyUsers(project.company._id);
        setUsers(newUsers);
        setActiveCompanyId(project.company._id);
        setForm({
          name: project.name,
          description: project.description,
          managerId: project.managerId?._id || "",
          startDate: project.startDate?.slice(0, 10) || "",
          status: project.status,
          company: project.company._id,
        });
        setEditId(project._id);
      } finally {
        setFetchingData(false);
      }
    } else {
      // Same company or company admin — safe to set immediately
      setForm({
        name: project.name,
        description: project.description,
        managerId: project.managerId?._id || "",
        startDate: project.startDate?.slice(0, 10) || "",
        status: project.status,
        company: project.company?._id || "",
      });
      setEditId(project._id);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this project?"))
      return;

    try {
      await axios.delete(`${API_URL}/projects/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      alert("Project deleted successfully!");
      if (activeCompanyId) {
        loadCompanyData(activeCompanyId);
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.msg || "Failed to delete project");
    }
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loadingSpinner}>Loading user data...</div>
      </div>
    );
  }

  const isPlatformAdmin = userRole === "platform_admin" || userRole === "admin";
  const showContent = !isPlatformAdmin || activeCompanyId;

  return (
    <div className={styles.container}>
      <h1 className={styles.pageTitle}>Projects Management</h1>

      {/* Company Selector for Platform Admin */}
      {isPlatformAdmin && (
        <div className={styles.companySelector}>
          <label htmlFor="company-select">Select Company:</label>
          <select
            id="company-select"
            value={activeCompanyId}
            onChange={handleCompanyChange}
            className={styles.input}
            disabled={fetchingData}
          >
            <option value="">-- Select a Company --</option>
            {companies.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Guidance for Platform Admin */}
      {isPlatformAdmin && !activeCompanyId && (
        <div className={styles.infoBox}>
          <p>💡 Please select a company to view or manage its projects.</p>
        </div>
      )}

      {/* Project Form */}
      {showContent && (
        <form onSubmit={handleSubmit} className={styles.form}>
          <input
            type="text"
            name="name"
            placeholder="Project Name *"
            value={form.name}
            onChange={handleChange}
            required
            disabled={fetchingData}
            className={styles.input}
          />
          <textarea
            name="description"
            placeholder="Description"
            value={form.description}
            onChange={handleChange}
            disabled={fetchingData}
            className={styles.textarea}
          />
          <select
            name="managerId"
            value={form.managerId}
            onChange={handleChange}
            disabled={fetchingData || users.length === 0}
            className={styles.input}
          >
            <option value="">-- Select Manager --</option>
            {users.length > 0 ? (
              users.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.role})
                </option>
              ))
            ) : (
              <option disabled>Loading managers...</option>
            )}
          </select>
          <input
            type="date"
            name="startDate"
            value={form.startDate}
            onChange={handleChange}
            disabled={fetchingData}
            className={styles.input}
          />
          <select
            name="status"
            value={form.status}
            onChange={handleChange}
            disabled={fetchingData}
            className={styles.input}
          >
            <option value="ongoing">Ongoing</option>
            <option value="completed">Completed</option>
          </select>
          <div className={styles.buttonGroup}>
            <button
              type="submit"
              disabled={fetchingData || (isPlatformAdmin && !activeCompanyId)} // 👈 Disable if no company
              className={`${styles.button} ${styles.primaryButton}`}
            >
              {editId ? "Update Project" : "Add Project"}
            </button>
            {editId && (
              <button
                type="button"
                onClick={resetForm}
                disabled={fetchingData}
                className={`${styles.button} ${styles.secondaryButton}`}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {/* Projects Table */}
      {showContent && (
        <div className={styles.tableWrapper}>
          {fetchingData ? (
            <div className={styles.loadingSpinner}>Loading projects...</div>
          ) : (
            <>
              {/* DESKTOP TABLE */}
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Project Name</th>
                    <th>Description</th>
                    <th>Manager</th>
                    <th>Start Date</th>
                    <th>Status</th>
                    {isPlatformAdmin && <th>Company</th>}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.length > 0 ? (
                    projects.map((p) => (
                      <tr key={p._id}>
                        <td>{p.name}</td>
                        <td>{p.description || "-"}</td>
                        <td>{p.managerId?.name || "-"}</td>
                        <td>{p.startDate ? p.startDate.slice(0, 10) : "-"}</td>
                        <td>
                          <span
                            className={`${styles.statusBadge} ${
                              styles[p.status]
                            }`}
                          >
                            {p.status.charAt(0).toUpperCase() +
                              p.status.slice(1)}
                          </span>
                        </td>
                        {isPlatformAdmin && <td>{p.company?.name || "-"}</td>}
                        <td className={styles.actionCell}>
                          <button
                            onClick={() => handleEdit(p)}
                            className={`${styles.button} ${styles.editButton}`}
                            disabled={fetchingData}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(p._id)}
                            className={`${styles.button} ${styles.deleteButton}`}
                            disabled={fetchingData}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={isPlatformAdmin ? 7 : 6}
                        className={styles.emptyState}
                      >
                        📭 No projects found for this company.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* MOBILE CARDS */}
              <div className={styles.cards}>
                {projects.length > 0 ? (
                  projects.map((p) => (
                    <div key={p._id} className={styles.card}>
                      <h3 className={styles.cardTitle}>{p.name}</h3>
                      <div className={styles.cardInfo}>
                        <span>Description:</span>
                        <span>{p.description || "-"}</span>
                      </div>
                      <div className={styles.cardInfo}>
                        <span>Manager:</span>
                        <span>{p.managerId?.name || "-"}</span>
                      </div>
                      <div className={styles.cardInfo}>
                        <span>Start Date:</span>
                        <span>
                          {p.startDate ? p.startDate.slice(0, 10) : "-"}
                        </span>
                      </div>
                      <div className={styles.cardInfo}>
                        <span>Status:</span>
                        <span
                          className={`${styles.statusBadge} ${
                            styles[p.status]
                          }`}
                        >
                          {p.status.charAt(0).toUpperCase() + p.status.slice(1)}
                        </span>
                      </div>
                      {isPlatformAdmin && (
                        <div className={styles.cardInfo}>
                          <span>Company:</span>
                          <span>{p.company?.name || "-"}</span>
                        </div>
                      )}
                      <div className={styles.cardActions}>
                        <button
                          onClick={() => handleEdit(p)}
                          className={`${styles.button} ${styles.editButton}`}
                          disabled={fetchingData}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(p._id)}
                          className={`${styles.button} ${styles.deleteButton}`}
                          disabled={fetchingData}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className={styles.emptyState}>📭 No projects found.</div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
