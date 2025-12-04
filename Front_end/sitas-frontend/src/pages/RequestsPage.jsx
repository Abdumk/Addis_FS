import React, { useEffect, useState, useMemo } from "react";
import axios from "axios";
import styles from "./RequestsPage.module.css";

const API_URL = import.meta.env.VITE_API_URL;

export default function RequestsPage() {
  const [user, setUser] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState("");
  const [selectedProject, setSelectedProject] = useState("");
  const [materials, setMaterials] = useState([]);
  const [requests, setRequests] = useState([]);
  const [newItems, setNewItems] = useState([
    { materialId: "", quantity: "", purpose: "" },
  ]);
  const [loading, setLoading] = useState(false);
  const [fetchingRequests, setFetchingRequests] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalDecision, setModalDecision] = useState("");
  const [modalRequestId, setModalRequestId] = useState("");
  const [modalComment, setModalComment] = useState("");

  const [toasts, setToasts] = useState([]);

  const token = localStorage.getItem("token");
  const authHeaders = { Authorization: `Bearer ${token}` };

  const role = user?.role || "";
  const isPlatformAdmin = role === "platform_admin" || role === "admin";
  const isCompanyAdmin = role === "company_admin";
  const isWorkerOrEngineerOrPM = ["worker", "engineer", "pm"].includes(role);

  const assignedProjectIds = useMemo(
    () => (user?.assignedProjects || []).map((id) => String(id)),
    [user]
  );

  /** Toast helpers */
  const showToast = (msg, type = "success") => {
    const id = Date.now();
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000);
  };

  /** Init user & data */
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const me = await axios.get(`${API_URL}/auth/me`, {
          headers: authHeaders,
        });
        setUser(me.data);

        if (["platform_admin", "admin"].includes(me.data.role)) {
          // Fetch companies for dropdown
          const compRes = await axios.get(`${API_URL}/companies`, {
            headers: authHeaders,
          });
          setCompanies(compRes.data || []);
        } else if (me.data.role === "company_admin") {
          // Auto-load projects from their own company
          const projRes = await axios.get(`${API_URL}/projects`, {
            headers: authHeaders,
          });
          setProjects(projRes.data || []);
        } else {
          // Workers/Engineers/PM see only assigned projects
          const assignedRes = await axios.get(`${API_URL}/projects/assigned`, {
            headers: authHeaders,
          });
          setProjects(assignedRes.data || []);
        }
      } catch (err) {
        console.error(err);
        showToast("Failed to initialize requests page", "error");
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  /** Company change */
  async function handleCompanyChange(companyId) {
    setSelectedCompany(companyId);
    setSelectedProject("");
    setMaterials([]);
    setRequests([]);
    setProjects([]);

    if (!companyId) return;

    try {
      setLoading(true);
      const res = await axios.get(
        `${API_URL}/projects?companyId=${companyId}`,
        {
          headers: authHeaders,
        }
      );
      setProjects(res.data || []);
    } catch (err) {
      console.error(err);
      showToast("Failed to fetch projects for company", "error");
    } finally {
      setLoading(false);
    }
  }

  /** Load materials & requests */
  useEffect(() => {
    if (!selectedProject) return;
    const loadMaterialsAndRequests = async () => {
      try {
        setMaterials([]);
        setRequests([]);
        const matRes = await axios.get(
          `${API_URL}/projects/${selectedProject}/materials`,
          { headers: authHeaders }
        );
        setMaterials(matRes.data || []);

        setFetchingRequests(true);
        const reqRes = await axios.get(
          `${API_URL}/projects/${selectedProject}/requests`,
          { headers: authHeaders }
        );
        // sort newest first
        setRequests(
          (reqRes.data || []).sort(
            (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
          )
        );
      } catch (err) {
        console.error(err);
        showToast("Failed to load materials or requests", "error");
      } finally {
        setFetchingRequests(false);
      }
    };
    loadMaterialsAndRequests();
  }, [selectedProject]);

  function resetNewItems() {
    setNewItems([{ materialId: "", quantity: "", purpose: "" }]);
  }
  function addItemRow() {
    setNewItems((s) => [...s, { materialId: "", quantity: "", purpose: "" }]);
  }
  function removeItemRow(idx) {
    setNewItems((s) => s.filter((_, i) => i !== idx));
  }
  function updateItem(idx, next) {
    setNewItems((s) => s.map((x, i) => (i === idx ? { ...x, ...next } : x)));
  }

  function validateNewRequest() {
    if (!selectedProject) {
      showToast("Select a project first.", "error");
      return false;
    }
    const valid = newItems.filter((it) => it.materialId && it.quantity);
    if (!valid.length) {
      showToast("Add at least one material with quantity.", "error");
      return false;
    }
    if (
      ["worker", "engineer"].includes(user?.role) &&
      !assignedProjectIds.includes(String(selectedProject))
    ) {
      showToast("You are not assigned to the selected project.", "error");
      return false;
    }
    return true;
  }

  async function submitRequest() {
    if (!validateNewRequest()) return;
    const payload = {
      projectId: selectedProject,
      materials: newItems
        .filter((it) => it.materialId && it.quantity)
        .map((it) => ({
          materialId: it.materialId,
          quantity: Number(it.quantity),
          purpose: it.purpose || "",
        })),
    };
    try {
      setSubmitting(true);
      await axios.post(`${API_URL}/materialRequests`, payload, {
        headers: authHeaders,
      });
      showToast("Request submitted!");
      resetNewItems();
      await refreshRequests();
    } catch (err) {
      console.error(err);
      showToast("Failed to submit request", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function refreshRequests() {
    if (!selectedProject) return;
    try {
      setFetchingRequests(true);
      const reqRes = await axios.get(
        `${API_URL}/projects/${selectedProject}/requests`,
        { headers: authHeaders }
      );
      setRequests(
        (reqRes.data || []).sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        )
      );
    } catch (err) {
      console.error(err);
    } finally {
      setFetchingRequests(false);
    }
  }

  function canApproveFor(request) {
    if (!user) return false;
    const st = request.status;
    if (user.role === "engineer" && st === "pending_engineer") return true;
    if (user.role === "pm" && st === "pending_pm") return true;
    if (user.role === "storekeeper" && st === "pending_storekeeper")
      return true;
    if (["company_admin", "platform_admin", "admin"].includes(user.role))
      return true;
    return false;
  }

  function openDecisionModal(requestId, decision) {
    setModalOpen(true);
    setModalRequestId(requestId);
    setModalDecision(decision);
    setModalComment("");
  }

  async function submitDecision() {
    if (!modalComment.trim()) {
      showToast("Comment is required", "error");
      return;
    }
    try {
      setActionLoadingId(modalRequestId);
      await axios.post(
        `${API_URL}/materialRequests/${modalRequestId}/approve`,
        { decision: modalDecision, comment: modalComment },
        { headers: authHeaders }
      );
      await refreshRequests();
      showToast(`${modalDecision === "approved" ? "Approved" : "Rejected"}`);
    } catch (err) {
      console.error(err);
      showToast("Failed to set decision", "error");
    } finally {
      setActionLoadingId(null);
      setModalOpen(false);
    }
  }

  async function handleDelete(requestId) {
    setActionLoadingId(requestId);
    try {
      await axios.delete(`${API_URL}/materialRequests/${requestId}`, {
        headers: authHeaders,
      });
      await refreshRequests();
      showToast("Deleted successfully");
    } catch (err) {
      console.error(err);
      showToast("Failed to delete request", "error");
    } finally {
      setActionLoadingId(null);
    }
  }

  function filteredRequestsToShow() {
    if (!requests) return [];
    if (user?.role === "worker")
      return requests.filter(
        (r) =>
          String(r.requestedById?._id || r.requestedById) === String(user._id)
      );
    if (user?.role === "engineer")
      return requests.filter((r) =>
        [
          "pending_engineer",
          "pending_pm",
          "pending_storekeeper",
          "approved",
          "rejected",
        ].includes(r.status)
      );
    if (user?.role === "pm")
      return requests.filter((r) =>
        ["pending_pm", "pending_storekeeper", "approved", "rejected"].includes(
          r.status
        )
      );
    if (user?.role === "storekeeper")
      return requests.filter((r) =>
        ["pending_storekeeper", "approved", "rejected"].includes(r.status)
      );
    return requests;
  }

  if (loading)
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Loading...</div>
      </div>
    );

  return (
    <div className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <h1 className={styles.title}>Material Requests</h1>
        <div className={styles.userInfo}>
          <div className={styles.userName}>{user?.name || "—"}</div>
          <div className={styles.userRole}>{role.toUpperCase()}</div>
        </div>
      </header>

      {/* Filters */}
      <section className={styles.controls}>
        {isPlatformAdmin && (
          <div className={styles.field}>
            <label>Company</label>
            <select
              value={selectedCompany}
              onChange={(e) => handleCompanyChange(e.target.value)}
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
        <div className={styles.field}>
          <label>Project</label>
          <select
            value={selectedProject}
            onChange={(e) => {
              setSelectedProject(e.target.value);
              resetNewItems();
            }}
          >
            <option value="">-- Select Project --</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* New Request */}
      {isWorkerOrEngineerOrPM && selectedProject && (
        <section className={styles.newRequest}>
          <h2>Create Request</h2>
          <div className={styles.items}>
            {newItems.map((it, idx) => (
              <div key={idx} className={styles.itemRow}>
                <select
                  className={styles.input}
                  value={it.materialId}
                  onChange={(e) =>
                    updateItem(idx, { materialId: e.target.value })
                  }
                >
                  <option value="">Select Material</option>
                  {materials.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <input
                  className={styles.input}
                  type="number"
                  placeholder="Quantity"
                  value={it.quantity}
                  onChange={(e) =>
                    updateItem(idx, { quantity: e.target.value })
                  }
                />
                <input
                  className={styles.input}
                  type="text"
                  placeholder="Purpose (optional)"
                  value={it.purpose}
                  onChange={(e) => updateItem(idx, { purpose: e.target.value })}
                />
                <div className={styles.rowActions}>
                  {newItems.length > 1 && (
                    <button
                      className={`${styles.btn} ${styles.dangerBtn}`}
                      onClick={() => removeItemRow(idx)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className={styles.formActions}>
            <button className={styles.btn} onClick={addItemRow}>
              + Add item
            </button>
            <button
              className={`${styles.btn} ${styles.primaryBtn}`}
              onClick={submitRequest}
              disabled={submitting}
            >
              {submitting ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </section>
      )}

      {/* Requests Table */}
      <section className={styles.requests}>
        <div className={styles.requestsHeader}>
          <h2>Requests</h2>
          <button
            className={styles.btn}
            onClick={refreshRequests}
            disabled={fetchingRequests}
          >
            Refresh
          </button>
        </div>
        {fetchingRequests ? (
          <div className={styles.loading}>Loading requests...</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Requested By</th>
                  <th>Materials</th>
                  <th>Status</th>
                  <th>Approvals</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequestsToShow().length === 0 ? (
                  <tr>
                    <td colSpan="5" className={styles.empty}>
                      No requests found.
                    </td>
                  </tr>
                ) : (
                  filteredRequestsToShow().map((r) => (
                    <tr key={r._id}>
                      <td>
                        {r.requestedById?.name || r.requestedById || "—"}
                        <div className={styles.small}>
                          {new Date(r.createdAt).toLocaleString()}
                        </div>
                      </td>
                      <td>
                        {r.materials?.map((m, i) => (
                          <div key={i} className={styles.materialLine}>
                            <strong>
                              {m.materialId?.name || m.materialId || "Unknown"}
                            </strong>{" "}
                            — {m.quantity} {m.purpose ? `(${m.purpose})` : ""}
                          </div>
                        ))}
                      </td>
                      <td>
                        <span
                          className={`${styles.status} ${
                            styles[r.status] || ""
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td>
                        {r.approvals?.length ? (
                          r.approvals.map((a, i) => (
                            <div key={i} className={styles.approvalLine}>
                              <strong>{a.role}</strong>: {a.decision}{" "}
                              <span className={styles.small}>
                                {a.comment ? ` — ${a.comment}` : ""}{" "}
                                {a.timestamp
                                  ? new Date(a.timestamp).toLocaleString()
                                  : ""}
                              </span>
                            </div>
                          ))
                        ) : (
                          <div className={styles.small}>No approvals yet</div>
                        )}
                      </td>
<td className={styles.actionsCell}>
  {["company_admin", "platform_admin", "admin"].includes(role) ? (
    <>
      {["pending", "pending_engineer", "pending_pm", "pending_storekeeper"]
        .includes(r.status?.toLowerCase().trim()) ? (
        <>
          <button
            className={`${styles.btn} ${styles.approveBtn}`}
            onClick={() => openDecisionModal(r._id, "approved")}
            disabled={actionLoadingId === r._id}
          >
            Approve
          </button>
          <button
            className={`${styles.btn} ${styles.rejectBtn}`}
            onClick={() => openDecisionModal(r._id, "rejected")}
            disabled={actionLoadingId === r._id}
          >
            Reject
          </button>
          <button
            className={`${styles.btn} ${styles.dangerBtn}`}
            onClick={() => handleDelete(r._id)}
            disabled={actionLoadingId === r._id}
          >
            Delete
          </button>
        </>
      ) : (
        <button
          className={`${styles.btn} ${styles.dangerBtn}`}
          onClick={() => handleDelete(r._id)}
          disabled={actionLoadingId === r._id}
        >
          Delete
        </button>
      )}
    </>
  ) : (
    <>
      {canApproveFor(r) && (
        <>
          <button
            className={`${styles.btn} ${styles.approveBtn}`}
            onClick={() => openDecisionModal(r._id, "approved")}
            disabled={actionLoadingId === r._id}
          >
            Approve
          </button>
          <button
            className={`${styles.btn} ${styles.rejectBtn}`}
            onClick={() => openDecisionModal(r._id, "rejected")}
            disabled={actionLoadingId === r._id}
          >
            Reject
          </button>
        </>
      )}
    </>
  )}
</td>

                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal */}
      {modalOpen && (
        <div className={styles.modalBackdrop}>
          <div className={styles.modal}>
            <h3>
              Are you sure you want to {modalDecision.toUpperCase()} this
              request?
            </h3>
            <textarea
              className={styles.commentBox}
              placeholder="Add comment (required)"
              value={modalComment}
              onChange={(e) => setModalComment(e.target.value)}
            />
            <div className={styles.decisionActions}>
              <button
                className={styles.btn}
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button
                className={`${styles.btn} ${styles.primaryBtn}`}
                onClick={submitDecision}
              >
                Yes, {modalDecision}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className={styles.toastWrapper}>
        {toasts.map((t) => (
          <div key={t.id} className={`${styles.toast} ${styles[t.type]}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}
