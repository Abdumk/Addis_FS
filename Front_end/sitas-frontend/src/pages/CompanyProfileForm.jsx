import { useState, useEffect } from "react";
import axios from "axios";
import styles from "./CompanyProfileForm.module.css";

const API_URL = import.meta.env.VITE_API_URL;

export default function CompanyProfileForm() {
  const [company, setCompany] = useState({ name: "", address: "", phone: "", email: "" });
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const role = localStorage.getItem("role");
  const token = localStorage.getItem("token");

  // Platform Admin → fetch all companies for dropdown
  useEffect(() => {
    if (role === "platform_admin" || role === "admin") {
      axios
        .get(`${API_URL}/companies`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .then((res) => setCompanies(res.data))
        .catch((err) => setError(err.response?.data?.msg || "Error loading companies"))
        .finally(() => setLoading(false));
    }
  }, [role, token]);

  // Fetch company (company_admin: self / platform_admin: selected)
  useEffect(() => {
    const fetchCompany = async () => {
      try {
        setLoading(true);
        setError("");

        let url;
        if (role === "company_admin") {
          url = `${API_URL}/companies/me`;
        } else if ((role === "platform_admin" || role === "admin") && selectedCompanyId) {
          url = `${API_URL}/companies/${selectedCompanyId}`;
        } else {
          return;
        }

        const res = await axios.get(url, {
          headers: { Authorization: `Bearer ${token}` },
        });

        setCompany(res.data);

        if (res.data._id) {
          const [usersRes, projectsRes] = await Promise.all([
            axios.get(`${API_URL}/companies/${res.data._id}/users`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
            axios.get(`${API_URL}/companies/${res.data._id}/projects`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
          ]);

          setUsers(usersRes.data);
          setProjects(projectsRes.data);
        }
      } catch (err) {
        setError(err.response?.data?.msg || "Error loading company profile");
      } finally {
        setLoading(false);
      }
    };

    fetchCompany();
  }, [role, token, selectedCompanyId]);

  const handleSave = async () => {
    try {
      if (!company._id) return setError("No company found to update");

      const res = await axios.put(`${API_URL}/companies/${company._id}`, company, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setCompany(res.data);
      alert("✅ Company updated!");
    } catch (err) {
      setError(err.response?.data?.msg || "Error updating company");
    }
  };

  if (loading) return <p className={styles.loading}>Loading company profile...</p>;
  if (error) return <p className={styles.error}>{error}</p>;

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Company Profile</h1>

      {/* Platform Admin: company dropdown */}
      {(role === "platform_admin" || role === "admin") && (
        <div className={styles.form}>
          <label className={styles.label}>Select Company</label>
          <select
            value={selectedCompanyId}
            onChange={(e) => setSelectedCompanyId(e.target.value)}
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

      {company && company._id && (
        <>
          {/* Company Form */}
          <div className={styles.form}>
            <input
              placeholder="Name"
              value={company.name || ""}
              onChange={(e) => setCompany({ ...company, name: e.target.value })}
              className={styles.input}
            />
            <input
              placeholder="Address"
              value={company.address || ""}
              onChange={(e) => setCompany({ ...company, address: e.target.value })}
              className={styles.input}
            />
            <input
              placeholder="Phone"
              value={company.phone || ""}
              onChange={(e) => setCompany({ ...company, phone: e.target.value })}
              className={styles.input}
            />
            <input
              placeholder="Email"
              value={company.email || ""}
              onChange={(e) => setCompany({ ...company, email: e.target.value })}
              className={styles.input}
            />

            <button onClick={handleSave} className={styles.saveButton}>
              Save
            </button>
          </div>

          {/* Users & Roles */}
          <div className={styles.section}>
            <h2 className={styles.sectionTitle}>Users & Roles</h2>
            {users.length === 0 ? (
              <p className={styles.muted}>No users found.</p>
            ) : (
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Projects</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u._id}>
                        <td>{u.name}</td>
                        <td>{u.email}</td>
                        <td>
                          <span className={`${styles.role} ${styles[u.role]}`}>{u.role}</span>
                        </td>
                        <td>
                          {u.assignedProjects?.length
                            ? u.assignedProjects.map((p) => p.name).join(", ")
                            : "Unassigned"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Projects */}
          <div className={styles.section}>
            <h2 className={styles.sectionTitle}>Projects</h2>
            {projects.length === 0 ? (
              <p className={styles.muted}>No projects found.</p>
            ) : (
              <ul className={styles.projectList}>
                {projects.map((p) => (
                  <li key={p._id} className={styles.projectCard}>
                    <h3>{p.name}</h3>
                    <p>{p.description || "—"}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}