import React, { useEffect, useState } from "react";
import axios from "axios";
import styles from "./ReturnsPage.module.css";

const API_URL = import.meta.env.VITE_API_URL;

export default function ReturnsPage() {
  const [user, setUser] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState("");
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState("");
  const [materials, setMaterials] = useState([]);
  const [newReturns, setNewReturns] = useState([
    { materialId: "", quantity: "", remarks: "" },
  ]);
  const [returnsList, setReturnsList] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const token = localStorage.getItem("token");
  const authHeaders = { Authorization: `Bearer ${token}` };

  // ✅ 1. Load user and companies/projects
  useEffect(() => {
    const init = async () => {
      try {
        const me = await axios.get(`${API_URL}/auth/me`, {
          headers: authHeaders,
        });
        setUser(me.data);

        if (["platform_admin", "admin"].includes(me.data.role)) {
          const res = await axios.get(`${API_URL}/companies`, {
            headers: authHeaders,
          });
          setCompanies(res.data);
        } else {
          const assignedRes = await axios.get(`${API_URL}/projects/assigned`, {
            headers: authHeaders,
          });
          setProjects(assignedRes.data || []);
        }
      } catch (err) {
        console.error(err);
      }
    };
    init();
  }, []);

  // ✅ 2. Load projects when company changes (admin only)
  useEffect(() => {
    const loadProjects = async () => {
      if (!selectedCompany) return;
      try {
        const res = await axios.get(
          `${API_URL}/companies/${selectedCompany}/projects`,
          { headers: authHeaders }
        );
        setProjects(res.data || []);
        setSelectedProject("");
        setMaterials([]);
        setReturnsList([]);
      } catch (err) {
        console.error(err);
      }
    };

    if (user && ["platform_admin", "admin"].includes(user.role)) {
      loadProjects();
    }
  }, [selectedCompany, user]);

  // ✅ 3. Load materials + returns when project changes
  useEffect(() => {
    if (!selectedProject) {
      setMaterials([]);
      setReturnsList([]);
      return;
    }

    const loadMaterialsAndReturns = async () => {
      try {
        const matRes = await axios.get(
          `${API_URL}/projects/${selectedProject}/materials`,
          { headers: authHeaders }
        );
        setMaterials(matRes.data || []);

        const retRes = await axios.get(
          `${API_URL}/projects/${selectedProject}/materialReturns`,
          { headers: authHeaders }
        );
        setReturnsList(retRes.data);
      } catch (err) {
        console.error(err);
      }
    };

    loadMaterialsAndReturns();
  }, [selectedProject]);

  // ✅ 4. Form handlers
  const handleChange = (idx, field, value) => {
    setNewReturns((s) =>
      s.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const addReturnRow = () =>
    setNewReturns((s) => [...s, { materialId: "", quantity: "", remarks: "" }]);

  const removeReturnRow = (idx) =>
    setNewReturns((s) => s.filter((_, i) => i !== idx));

  const validateReturn = () => {
    if (!selectedProject) return alert("Select a project.");
    const valid = newReturns.filter((r) => r.materialId && r.quantity);
    if (!valid.length) return alert("Add at least one material to return.");

    for (let r of valid) {
      const mat = materials.find((m) => m._id === r.materialId);
      if (mat && Number(r.quantity) > mat.issuedQuantity) {
        alert(`Cannot return more than issued quantity for ${mat.name}.`);
        return false;
      }
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateReturn()) return;

    const payload = {
      projectId: selectedProject,
      items: newReturns
        .filter((r) => r.materialId && r.quantity)
        .map((r) => ({
          materialId: r.materialId,
          quantity: Number(r.quantity),
          remarks: r.remarks || "",
        })),
    };

    try {
      setSubmitting(true);
      const res = await axios.post(`${API_URL}/materialReturns`, payload, {
        headers: authHeaders,
      });
      setReturnsList((s) => [res.data, ...s]);
      setNewReturns([{ materialId: "", quantity: "", remarks: "" }]);
    } catch (err) {
      console.error(err);
      alert("Failed to submit return.");
    } finally {
      setSubmitting(false);
    }
  };

  // ✅ Role-based permissions
  const canApprove = [
    "storekeeper",
    "company_admin",
    "platform_admin",
    "admin",
  ].includes(user?.role);

  // ✅ Approve
  const approveReturn = async (id) => {
    try {
      await axios.post(
        `${API_URL}/materialReturns/${id}/approve`,
        {},
        { headers: authHeaders }
      );
      const res = await axios.get(
        `${API_URL}/projects/${selectedProject}/materialReturns`,
        { headers: authHeaders }
      );
      setReturnsList(res.data);
    } catch (err) {
      console.error(err);
      alert("Failed to approve return.");
    }
  };

  // ✅ Delete
  const deleteReturn = async (id) => {
    if (!window.confirm("Are you sure you want to delete this return?")) return;

    try {
      await axios.delete(`${API_URL}/materialReturns/${id}`, {
        headers: authHeaders,
      });
      setReturnsList((s) => s.filter((r) => r._id !== id));
    } catch (err) {
      console.error(err);
      alert("Failed to delete return. Please check permissions or route path.");
    }
  };

  // ✅ 5. Render
  return (
    <div className={styles.container}>
      <h2>📦 Material Return</h2>

      {/* PLATFORM ADMIN: Select Company */}
      {user?.role === "platform_admin" || user?.role === "admin" ? (
        <div className={styles.filterRow}>
          <label>Company:</label>
          <select
            value={selectedCompany}
            onChange={(e) => setSelectedCompany(e.target.value)}
          >
            <option value="">-- Select Company --</option>
            {companies.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {/* Select Project */}
      <div className={styles.filterRow}>
        <label>Project:</label>
        <select
          value={selectedProject}
          onChange={(e) => setSelectedProject(e.target.value)}
          disabled={!projects.length}
        >
          <option value="">-- Select Project --</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Form */}
      {/* Form: only show for roles other than storekeeper */}
{selectedProject && user?.role !== "storekeeper" && (
  <form onSubmit={handleSubmit} className={styles.form}>
    <h3>New Return</h3>

    {newReturns.map((r, idx) => (
      <div key={idx} className={styles.itemRow}>
        <select
          value={r.materialId}
          onChange={(e) => handleChange(idx, "materialId", e.target.value)}
          required
        >
          <option value="">Select Material</option>
          {materials.map((m) => (
            <option key={m._id} value={m._id}>
              {m.name} (Issued: {m.issuedQuantity})
            </option>
          ))}
        </select>

        <input
          type="number"
          placeholder="Quantity"
          value={r.quantity}
          onChange={(e) => handleChange(idx, "quantity", e.target.value)}
          required
          min="1"
        />

        <input
          type="text"
          placeholder="Remarks"
          value={r.remarks}
          onChange={(e) => handleChange(idx, "remarks", e.target.value)}
        />

        {newReturns.length > 1 && (
          <button type="button" onClick={() => removeReturnRow(idx)}>
            Remove
          </button>
        )}
      </div>
    ))}

    <button type="button" onClick={addReturnRow}>
      + Add Material
    </button>
    <button type="submit" disabled={submitting}>
      {submitting ? "Submitting..." : "Submit Return"}
    </button>
  </form>
)}

{/* Recent Returns Table: always visible for everyone */}
{selectedProject && (
  <>
    <h3>Recent Returns</h3>
    <table className={styles.table}>
      <thead>
        <tr>
          <th>Material</th>
          <th>Qty</th>
          <th>Returned By</th>
          <th>Remarks</th>
          <th>Status</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        {returnsList.length === 0 ? (
          <tr>
            <td colSpan="6">No returns found.</td>
          </tr>
        ) : (
          returnsList.map((r) => (
            <tr key={r._id}>
              <td>{r.items.map((i) => i.materialId?.name).join(", ")}</td>
              <td>{r.items.map((i) => i.quantity).join(", ")}</td>
              <td>{r.returnedById?.name || "—"}</td>
              <td>{r.items.map((i) => i.remarks).join(", ")}</td>
              <td>{r.status}</td>
              <td className={styles.actionCell}>
                {r.status === "Pending Approval" && canApprove && (
                  <button onClick={() => approveReturn(r._id)}>
                    Approve
                  </button>
                )}

                {(r.returnedById?._id === user?._id ||
                  ["storekeeper","company_admin", "platform_admin", "admin"].includes(user?.role)) && (
                  <button
                    onClick={() => deleteReturn(r._id)}
                    style={{
                      marginLeft: "6px",
                      background: "red",
                      color: "white",
                    }}
                  >
                    Delete
                  </button>
                )}
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  </>
)}

    
    </div>
  );
}


  {/* {selectedProject &&  (
        <>
          <form onSubmit={handleSubmit} className={styles.form}>
            <h3>New Return</h3>

            {newReturns.map((r, idx) => (
              <div key={idx} className={styles.itemRow}>
                <select
                  value={r.materialId}
                  onChange={(e) =>
                    handleChange(idx, "materialId", e.target.value)
                  }
                  required
                >
                  <option value="">Select Material</option>
                  {materials.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} (Issued: {m.issuedQuantity})
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  placeholder="Quantity"
                  value={r.quantity}
                  onChange={(e) =>
                    handleChange(idx, "quantity", e.target.value)
                  }
                  required
                  min="1"
                />

                <input
                  type="text"
                  placeholder="Remarks"
                  value={r.remarks}
                  onChange={(e) => handleChange(idx, "remarks", e.target.value)}
                />

                {newReturns.length > 1 && (
                  <button type="button" onClick={() => removeReturnRow(idx)}>
                    Remove
                  </button>
                )}
              </div>
            ))}

            <button type="button" onClick={addReturnRow}>
              + Add Material
            </button>
            <button type="submit" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Return"}
            </button>
          </form>

          <h3>Recent Returns</h3>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Material</th>
                <th>Qty</th>
                <th>Returned By</th>
                <th>Remarks</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {returnsList.length === 0 ? (
                <tr>
                  <td colSpan="6">No returns found.</td>
                </tr>
              ) : (
                returnsList.map((r) => (
                  <tr key={r._id}>
                    <td>{r.items.map((i) => i.materialId?.name).join(", ")}</td>
                    <td>{r.items.map((i) => i.quantity).join(", ")}</td>
                    <td>{r.returnedById?.name || "—"}</td>
                    <td>{r.items.map((i) => i.remarks).join(", ")}</td>
                    <td>{r.status}</td>
                    <td className={styles.actionCell}>
                      {r.status === "Pending Approval" && canApprove && (
                        <button onClick={() => approveReturn(r._id)}>
                          Approve
                        </button>
                      )}

                      {(r.returnedById?._id === user?._id ||
                        [
                          "storekeeper",
                          "company_admin",
                          "platform_admin",
                          "admin",
                        ].includes(user?.role)) && (
                        <button
                          onClick={() => deleteReturn(r._id)}
                          style={{
                            marginLeft: "6px",
                            background: "red",
                            color: "white",
                          }}
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </>
      )} */}