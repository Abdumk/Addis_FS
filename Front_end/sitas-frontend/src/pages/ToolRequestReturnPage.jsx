import React, { useEffect, useState, useMemo } from "react";
import axios from "axios";
import styles from "./ToolRequestReturnPage.module.css";
import Modal from "./Modal";
import {
  getUserRole,
  getUserCompanyId,
  getUserAssignedProjects,
} from "./auth";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function ToolRequestReturnPage() {
  const [user, setUser] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState("");
  const [selectedProject, setSelectedProject] = useState("");
  const [transactions, setTransactions] = useState([]);
  const [tools, setTools] = useState([]);
  const [activeTab, setActiveTab] = useState("requests");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState("");
  const [modalData, setModalData] = useState(null);
  const [formData, setFormData] = useState({
    toolName: "",
    quantity: "",
    condition: "",
  });

  const role = useMemo(() => getUserRole(user), [user]);
  const normalizedCompanyId = useMemo(
    () =>
      user?.company?._id ||
      user?.company ||
      user?.companyId ||
      user?.company_id ||
      null,
    [user]
  );
  const userCompanyIdFromUtil = useMemo(
    () => getUserCompanyId(user) || normalizedCompanyId,
    [user, normalizedCompanyId]
  );
  const userAssignedProjects = useMemo(
    () =>
      (getUserAssignedProjects(user) || []).map((p) =>
        typeof p === "string" ? p : String(p._id || p)
      ),
    [user]
  );

  const token = localStorage.getItem("token");
  const authHeaders = useMemo(
    () => (token ? { Authorization: `Bearer ${token}` } : {}),
    [token]
  );

  // ---------------- Load user info ----------------
  useEffect(() => {
    if (!token) return;
    const fetchUser = async () => {
      try {
        const res = await axios.get(`${API_URL}/auth/me`, { headers: authHeaders });
        setUser(res.data);
      } catch (err) {
        console.error("Failed to fetch user:", err);
      }
    };
    fetchUser();
  }, [token, authHeaders]);

  // ---------------- Load companies ----------------
  useEffect(() => {
    if (!role) return;
    const fetchCompanies = async () => {
      try {
        if (["platform_admin", "admin"].includes(role)) {
          const res = await axios.get(`${API_URL}/companies`, { headers: authHeaders });
          setCompanies(res.data);
        } else if (role === "company_admin" && userCompanyIdFromUtil) {
          const res = await axios.get(`${API_URL}/companies/${userCompanyIdFromUtil}`, { headers: authHeaders });
          setCompanies([res.data]);
          setSelectedCompany(userCompanyIdFromUtil);
        }
      } catch (err) {
        console.error("Failed to fetch companies:", err);
      }
    };
    fetchCompanies();
  }, [role, userCompanyIdFromUtil, authHeaders]);

  // ---------------- Load projects ----------------
  useEffect(() => {
    if (!role) return;
    const fetchProjects = async () => {
      try {
        let url = "";
        if (["worker", "engineer", "pm", "storekeeper"].includes(role)) {
          url = `${API_URL}/projects/assigned`;
        } else if (role === "company_admin" && userCompanyIdFromUtil) {
          url = `${API_URL}/companies/${userCompanyIdFromUtil}/projects`;
        } else if (["platform_admin", "admin"].includes(role) && selectedCompany) {
          url = `${API_URL}/projects?companyId=${selectedCompany}`;
        }
        if (url) {
          const res = await axios.get(url, { headers: authHeaders });
          setProjects(res.data || []);
          setSelectedProject("");
        }
      } catch (err) {
        console.error("Failed to fetch projects:", err);
      }
    };
    fetchProjects();
  }, [role, selectedCompany, userCompanyIdFromUtil, authHeaders]);

  // ---------------- Load transactions & tools ----------------
  useEffect(() => {
    if (!selectedProject) {
      setTransactions([]);
      setTools([]);
      return;
    }
    const fetchData = async () => {
      try {
        const [txnRes, toolsRes] = await Promise.all([
          axios.get(`${API_URL}/tools?projectId=${selectedProject}`, { headers: authHeaders }),
          axios.get(`${API_URL}/projects/${selectedProject}/tools`, { headers: authHeaders }),
        ]);
        setTransactions(txnRes.data || []);
        setTools(toolsRes.data || []);
      } catch (err) {
        console.error("Error fetching data:", err);
      }
    };
    fetchData();
  }, [selectedProject, authHeaders]);


const handleApproveReject = async (status) => {
  if (!modalData) return;
  try {
    await axios.put(
      `${API_URL}/tool-transactions/${modalData._id}/status`,
      { status },
      { headers: authHeaders }
    );

    setModalOpen(false);
    setModalData(null);

    // Refresh transactions after approval/rejection
    const tx = await axios.get(
      `${API_URL}/tools?projectId=${selectedProject}`,
      { headers: authHeaders }
    );
    setTransactions(tx.data || []);
  } catch (err) {
    console.error("Failed to approve/reject:", err);
    alert(err.response?.data?.msg || err.response?.data?.message || "Failed to approve/reject");
  }
};

  // ---------------- Create ----------------
  const handleCreate = async (e) => {
    e.preventDefault();
    if (!selectedProject) return alert("Select a project first!");
    if (!formData.toolName || !formData.quantity) return alert("Tool and quantity required.");

    try {
      const endpoint = modalType === "request" ? `${API_URL}/tools/request` : `${API_URL}/tools/return`;

      // Format role correctly for backend enum
      const formatRole = (r) => {
        if (r === "pm") return "PM";
        return r.charAt(0).toUpperCase() + r.slice(1).toLowerCase();
      };

      const payload = {
        toolName: formData.toolName,
        quantity: Number(formData.quantity),
        requester: user?.name || user?.email || "Unknown",
        role: formatRole(role),
        projectId: selectedProject,
        company: normalizedCompanyId || userCompanyIdFromUtil,
      };
      if (modalType === "return") payload.condition = formData.condition;

      await axios.post(endpoint, payload, { headers: authHeaders });
      setModalOpen(false);
      setFormData({ toolName: "", quantity: "", condition: "" });
      const tx = await axios.get(`${API_URL}/tools?projectId=${selectedProject}`, { headers: authHeaders });
      setTransactions(tx.data || []);
    } catch (err) {
      console.error("Error creating:", err);
      alert("Failed to submit request");
    }
  };

  // 🟢  Delete transaction
// const handleDelete = async (id) => {
//   if (!window.confirm("Are you sure you want to permanently delete this record?")) return;

//   try {
//     await axios.delete(`${API_URL}/tool-transactions/${id}`, {
//       headers: {
//         Authorization: `Bearer ${localStorage.getItem("token")}`,
//       },
//     });

//     // Update local UI
//     setTransactions((prev) => prev.filter((item) => item._id !== id));

//   } catch (error) {
//     console.error("Delete error:", error);
//     alert(error.response?.data?.message || "Error deleting record");
//   }
// };
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// 🟢 Delete Tool Transaction
const handleDelete = async (id) => {
  if (!window.confirm("Are you sure you want to permanently delete this record?")) return;

  const token = localStorage.getItem("token");
  if (!token) return alert("You must be logged in to delete a transaction.");

  try {
    await axios.delete(`${API_URL}/tool-transactions/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    // Update local UI
    setTransactions((prev) => prev.filter((t) => t._id !== id));

  } catch (error) {
    console.error("Delete error:", error);
    alert(error.response?.data?.message || error.message || "Error deleting record");
  }
};



  const canApproveReject = ["platform_admin", "admin", "company_admin", "storekeeper"].includes(role);

  const filteredTransactions = transactions.filter(
    (t) =>
      (activeTab === "requests" && t.type === "Request") ||
      (activeTab === "returns" && t.type === "Return")
  );

  return (
    <div className={styles.container}>
      <h2>Tool Requests & Returns</h2>

      {["platform_admin", "admin"].includes(role) && (
        <div className={styles.filterRow}>
          <label>Company:</label>
          <select
            value={selectedCompany}
            onChange={(e) => {
              setSelectedCompany(e.target.value);
              setSelectedProject("");
            }}
          >
            <option value="">-- Select Company --</option>
            {companies.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>
        </div>
      )}

      <div className={styles.filterRow}>
        <label>Project:</label>
        <select value={selectedProject} onChange={(e) => setSelectedProject(e.target.value)}>
          <option value="">-- Select Project --</option>
          {projects.map((p) => (
            <option key={p._id || p} value={p._id || p}>{p.name || p}</option>
          ))}
        </select>
      </div>

      <div className={styles.tabButtons}>
        <button className={activeTab === "requests" ? styles.activeTab : ""} onClick={() => setActiveTab("requests")}>Requests</button>
        <button className={activeTab === "returns" ? styles.activeTab : ""} onClick={() => setActiveTab("returns")}>Returns</button>
      </div>

      <table className={styles.table}>
        <thead>
          <tr>
            <th>Requester</th>
            <th>Tool</th>
            <th>Qty</th>
            <th>Status</th>
            <th>Date</th>
            <th>Action</th> {/* 🟢 Added Action Column */}
          </tr>
        </thead>
        
        <tbody>
  {filteredTransactions.length === 0 ? (
    <tr><td colSpan="6">No records found</td></tr>
  ) : (
    filteredTransactions.map((t) => {
      // 🧠 Role-based delete visibility
      const canDelete =
        (t.requester === user?.name) || // their own
        (role === "storekeeper" && userAssignedProjects.includes(t.projectId?._id || t.projectId)) ||
        (role === "company_admin" && (t.company?._id === userCompanyIdFromUtil || t.company === userCompanyIdFromUtil)) ||
        ["admin", "platform_admin"].includes(role);

      const canShowApproveReject = ["platform_admin", "admin", "company_admin", "storekeeper"].includes(role);

      return (
        <tr key={t._id}>
          <td>{t.requester}</td>
          <td>{t.toolName}</td>
          <td>{t.quantity}</td>
          <td>{t.status}</td>
          <td>{new Date(t.date).toLocaleString()}</td>
          <td>
            {canShowApproveReject && t.status === "Pending" && (
              <button
                onClick={() => {
                  setModalType("approve");
                  setModalData(t);
                  setModalOpen(true);
                }}
              >
                Approve/Reject
              </button>
            )}

            {/* 🟢 Show Delete only if authorized */}
            {canDelete && (
              <button
                className={styles.deleteBtn}
                onClick={() => handleDelete(t._id)}
              >
                Delete
              </button>
            )}
          </td>
        </tr>
      );
    })
  )}
</tbody>

      </table>

      {selectedProject && role !== "storekeeper" && (
        <div className={styles.createButtons}>
          <button onClick={() => { setModalType("request"); setModalOpen(true); }}>Create Request</button>
          <button onClick={() => { setModalType("return"); setModalOpen(true); }}>Create Return</button>
        </div>
      )}

      {modalOpen && modalType === "approve" && modalData && (
        <Modal onClose={() => setModalOpen(false)}>
          <h3>Approve / Reject {modalData.toolName}</h3>
          <button onClick={() => handleApproveReject("Approved")}>Approve</button>
          <button onClick={() => handleApproveReject("Rejected")}>Reject</button>
          <button onClick={() => setModalOpen(false)}>Cancel</button>
        </Modal>
      )}

      {(modalType === "request" || modalType === "return") && modalOpen && (
        <Modal onClose={() => setModalOpen(false)}>
          <h3>{modalType === "request" ? "Create Tool Request" : "Return Tool"}</h3>
          <form onSubmit={handleCreate}>
            <label>Tool:</label>
            <select required value={formData.toolName} onChange={(e) => setFormData({ ...formData, toolName: e.target.value })}>
              <option value="">-- Select Tool --</option>
              {tools.map((t) => <option key={t._id} value={t.name}>{t.name}</option>)}
            </select>
            <label>Quantity:</label>
            <input type="number" min="1" required value={formData.quantity} onChange={(e) => setFormData({ ...formData, quantity: e.target.value })} />
            {modalType === "return" && (
              <>
                <label>Condition:</label>
                <select value={formData.condition} onChange={(e) => setFormData({ ...formData, condition: e.target.value })}>
                  <option value="">-- Select Condition --</option>
                  <option value="Good">Good</option>
                  <option value="Damaged">Damaged</option>
                  <option value="Lost">Lost</option>
                </select>
              </>
            )}
            <div className={styles.modalButtons}>
              <button type="submit">Submit</button>
              <button type="button" onClick={() => setModalOpen(false)}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
