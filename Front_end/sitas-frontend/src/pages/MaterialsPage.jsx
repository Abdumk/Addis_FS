import React, { useEffect, useState } from "react";
import axios from "axios";
import styles from "./MaterialsPage.module.css";

const API_URL = import.meta.env.VITE_API_URL;

const ConfirmModal = ({ show, message, onCancel, onConfirm }) => {
  if (!show) return null;
  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modal}>
        <p>{message}</p>
        <div className={styles.modalButtons}>
          <button className={styles.cancelBtn} onClick={onCancel}>
            Cancel
          </button>
          <button className={styles.confirmBtn} onClick={onConfirm}>
            Yes
          </button>
        </div>
      </div>
    </div>
  );
};

export default function MaterialsPage() {
  const [companies, setCompanies] = useState([]);
  const [projects, setProjects] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [inventory, setInventory] = useState([]);

  const [selectedCompanyId, setSelectedCompanyId] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState(null);

  const [assignedProjects, setAssignedProjects] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");
  const userRole = localStorage.getItem("role");

  // Forms
  const [materialForm, setMaterialForm] = useState({
    name: "",
    brand: "",
    type: "",
    unit: "bag",
  });
  const [inventoryForm, setInventoryForm] = useState({
    projectId: "",
    materialId: "",
    quantity: 0,
    minLevel: 0,
  });

  const [editMaterialId, setEditMaterialId] = useState(null);
  const [editInventoryId, setEditInventoryId] = useState(null);

  const [modal, setModal] = useState({
    show: false,
    message: "",
    onConfirm: null,
  });

  const authHeaders = () => ({ headers: { Authorization: `Bearer ${token}` } });

  // ---------- INITIAL LOAD ----------
  useEffect(() => {
    const allowed = ["platform_admin", "company_admin", "admin", "storekeeper"];
    if (!allowed.includes(userRole)) {
      setError("You are not authorized to access this page.");
      setLoading(false);
      return;
    }

    if (userRole === "platform_admin" || userRole === "admin") {
      fetchCompanies();
    } else {
      fetchCompanyAndAssignedProjects();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // fetch companies for platform admin
  const fetchCompanies = async () => {
    try {
      const res = await axios.get(`${API_URL}/companies`, authHeaders());
      setCompanies(res.data || []);
    } catch (err) {
      console.error("fetchCompanies err:", err);
      setError("Failed to fetch companies.");
    } finally {
      setLoading(false);
    }
  };

  /**
   * For company_admin & storekeeper & other regular users:
   *  - get /auth/me to know company
   *  - for storekeeper, fetch /projects/assigned (returns _id + name)
   *  - fetch projects/materials/inventory as appropriate
   */
  const fetchCompanyAndAssignedProjects = async () => {
    setLoading(true);
    try {
      const userRes = await axios.get(`${API_URL}/auth/me`, authHeaders());
      const user = userRes.data;
      const companyId = user.company?._id || user.company || null;
      setSelectedCompanyId(companyId);

      // If storekeeper: fetch their assigned projects (populated) from server
      if (userRole === "storekeeper") {
        try {
          const apRes = await axios.get(
            `${API_URL}/projects/assigned`,
            authHeaders()
          );
          const assigned = apRes.data || [];

          // assigned should be array of { _id, name } from backend
          setAssignedProjects(assigned);

          // pick first assigned project id (support either full objects or string ids)
          const firstProjectId =
            assigned?.[0]?._id ||
            (assigned?.[0] && typeof assigned[0] === "string"
              ? assigned[0]
              : null);

          setSelectedProjectId(firstProjectId || null);

          // set inventory form project's value so submissions auto include it
          setInventoryForm((prev) => ({
            ...prev,
            projectId: firstProjectId || "",
          }));

          // if we have a company and firstProjectId, fetch inventory for that project
          if (companyId && firstProjectId) {
            await fetchInventory(companyId, firstProjectId);
          }
        } catch (err) {
          console.error("Failed to fetch assigned projects:", err);
          // leave assignedProjects empty; UI will show N/A
        }
      }

      // Company admin (and others) — fetch projects/materials tied to company
      if (companyId) {
        await fetchProjects(companyId);
        await fetchMaterials(companyId);
      }

      // If user is company_admin (not storekeeper) we might want to auto-select a project
      if (userRole === "company_admin") {
        // fetch assigned projects endpoint returns company projects for company_admin too
        try {
          const projRes = await axios.get(
            `${API_URL}/projects/assigned`,
            authHeaders()
          );
          setProjects(projRes.data || []);
        } catch (err) {
          // fallback: already fetched in fetchProjects
        }
      }
    } catch (err) {
      console.error("fetchCompanyAndAssignedProjects err:", err);
      setError("Failed to load company data.");
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async (companyId) => {
    try {
      if (!companyId) return;
      const res = await axios.get(
        `${API_URL}/projects?companyId=${companyId}`,
        authHeaders()
      );
      setProjects(res.data || []);
    } catch (err) {
      console.error("fetchProjects err:", err);
      setError("Failed to fetch projects.");
    }
  };

  const fetchMaterials = async (companyId) => {
    try {
      if (!companyId) return;
      const res = await axios.get(
        `${API_URL}/companies/${companyId}/materials`,
        authHeaders()
      );
      setMaterials(res.data || []);
    } catch (err) {
      console.error("fetchMaterials err:", err);
      setError("Failed to fetch materials.");
    }
  };

  /**
   * Fetch inventory filtered by company & optional project.
   * For storekeeper we call this with their assigned project id.
   */
  const fetchInventory = async (companyId, projectId = null) => {
    try {
      if (!companyId) return;
      let url = `${API_URL}/inventory?companyId=${companyId}`;
      if (projectId) url += `&projectId=${projectId}`;
      const res = await axios.get(url, authHeaders());
      setInventory(res.data || []);
    } catch (err) {
      console.error("fetchInventory err:", err);
      setError("Failed to fetch inventory.");
    }
  };

  // Handlers for dropdowns (platform/company admin flows)
  const handleCompanySelect = async (e) => {
    const companyId = e.target.value || null;
    setSelectedCompanyId(companyId);
    setSelectedProjectId(null);
    setProjects([]);
    setMaterials([]);
    setInventory([]);
    if (!companyId) return;

    // fetch projects and materials for the chosen company
    await fetchProjects(companyId);
    await fetchMaterials(companyId);
  };

  const handleProjectSelect = async (e) => {
    const projectId = e.target.value || null;
    setSelectedProjectId(projectId);

    // ensure inventoryForm.projectId is kept in sync for company_admin flows
    setInventoryForm((prev) => ({ ...prev, projectId: projectId || "" }));

    if (selectedCompanyId && projectId) {
      await fetchInventory(selectedCompanyId, projectId);
    } else {
      setInventory([]);
    }
  };

  // ---------- MATERIAL CRUD ----------
  const handleMaterialChange = (e) =>
    setMaterialForm({ ...materialForm, [e.target.name]: e.target.value });

  const handleMaterialSubmit = () => {
    if (!selectedCompanyId) return alert("Select a company first");
    setModal({
      show: true,
      message: editMaterialId ? "Update this material?" : "Add this material?",
      onConfirm: async () => {
        try {
          if (editMaterialId) {
            await axios.put(
              `${API_URL}/materials/${editMaterialId}`,
              materialForm,
              authHeaders()
            );
            setEditMaterialId(null);
          } else {
            await axios.post(
              `${API_URL}/companies/${selectedCompanyId}/materials`,
              materialForm,
              authHeaders()
            );
          }
          setMaterialForm({ name: "", brand: "", type: "", unit: "bag" });
          await fetchMaterials(selectedCompanyId);
        } catch (err) {
          console.error("handleMaterialSubmit err:", err);
          alert("Failed to save material");
        } finally {
          setModal({ show: false, message: "", onConfirm: null });
        }
      },
    });
  };

  const handleMaterialEdit = (material) => {
    setMaterialForm({
      name: material.name,
      brand: material.brand,
      type: material.type,
      unit: material.unit,
    });
    setEditMaterialId(material._id);
  };

  const handleMaterialDelete = (materialId) => {
    setModal({
      show: true,
      message: "Delete this material?",
      onConfirm: async () => {
        try {
          await axios.delete(
            `${API_URL}/materials/${materialId}`,
            authHeaders()
          );
          await fetchMaterials(selectedCompanyId);
        } catch (err) {
          console.error("handleMaterialDelete err:", err);
          alert("Failed to delete material");
        } finally {
          setModal({ show: false, message: "", onConfirm: null });
        }
      },
    });
  };

  // ---------- INVENTORY CRUD ----------
  const handleInventoryChange = (e) => {
    const { name, value } = e.target;
    setInventoryForm((prev) => ({
      ...prev,
      [name]: ["quantity", "minLevel"].includes(name)
        ? Number(value || 0)
        : value,
    }));
  };

  const handleInventorySubmit = () => {
    if (!selectedCompanyId) return alert("Select company first");

    // determine projectId: storekeeper ALWAYS uses selectedProjectId (forced)
    const projectId =
      userRole === "storekeeper"
        ? selectedProjectId
        : inventoryForm.projectId || selectedProjectId;

    if (!projectId) {
      alert("Select project first (or contact admin to assign you a project).");
      return;
    }

    // for storekeeper ensure they actually have an assigned project
    if (userRole === "storekeeper" && !assignedProjects.length) {
      alert("You have no assigned projects. Contact your company admin.");
      return;
    }

    setModal({
      show: true,
      message: editInventoryId
        ? "Update this inventory?"
        : "Add this inventory?",
      onConfirm: async () => {
        try {
          const payload = { ...inventoryForm, projectId };

          if (editInventoryId) {
            // Update inventory (PUT)
            // server's PUT /api/inventory/:id expects body with quantity/minLevel
            await axios.put(
              `${API_URL}/inventory/${editInventoryId}`,
              payload,
              authHeaders()
            );
            setEditInventoryId(null);
          } else {
            // Create inventory (POST)
            await axios.post(`${API_URL}/inventory`, payload, authHeaders());
          }

          // reset inventory form, keep projectId (so storekeeper doesn't have to re-select)
          setInventoryForm({
            projectId,
            materialId: "",
            quantity: 0,
            minLevel: 0,
          });

          // refresh inventory for the current project
          await fetchInventory(selectedCompanyId, projectId);
        } catch (err) {
          console.error("handleInventorySubmit err:", err);
          alert("Failed to save inventory");
        } finally {
          setModal({ show: false, message: "", onConfirm: null });
        }
      },
    });
  };

  const handleInventoryEdit = (inv) => {
    // Ensure that storekeeper cannot edit inventory for a different project
    if (userRole === "storekeeper") {
      const invProjectId = inv.projectId?._id || inv.projectId;
      if (String(invProjectId) !== String(selectedProjectId)) {
        alert("You can only edit inventory for your assigned project.");
        return;
      }
    }

    setInventoryForm({
      projectId: inv.projectId?._id || inv.projectId,
      materialId: inv.materialId?._id || inv.materialId,
      quantity: inv.quantity,
      minLevel: inv.minLevel,
    });
    setEditInventoryId(inv._id);

    // If storekeeper, ensure projectId & selectedProjectId are aligned
    if (userRole === "storekeeper") {
      setInventoryForm((prev) => ({ ...prev, projectId: selectedProjectId }));
    }
  };

  const handleInventoryDelete = (invId, invProjectId) => {
    setModal({
      show: true,
      message: "Delete this inventory?",
      onConfirm: async () => {
        try {
          // Prevent storekeeper from deleting inventory not in their assigned project
          if (
            userRole === "storekeeper" &&
            String(invProjectId) !== String(selectedProjectId)
          ) {
            alert("You can only delete inventory for your assigned project.");
            setModal({ show: false, message: "", onConfirm: null });
            return;
          }

          await axios.delete(`${API_URL}/inventory/${invId}`, authHeaders());
          await fetchInventory(selectedCompanyId, selectedProjectId);
        } catch (err) {
          console.error("handleInventoryDelete err:", err);
          alert("Failed to delete inventory");
        } finally {
          setModal({ show: false, message: "", onConfirm: null });
        }
      },
    });
  };

  // ---------- RENDER ----------
  if (loading) return <p>Loading...</p>;
  if (error) return <p className={styles.error}>{error}</p>;

  // storekeeper assigned project display name (if any)
  const assignedProjectName = assignedProjects?.[0]?.name || null;

  return (
    <div className={styles.container}>
      <h1>Materials & Inventory</h1>

      {/* Platform Admin / Admin: Choose company */}
      {(userRole === "platform_admin" || userRole === "admin") && (
        <div className={styles.dropdownWrapper}>
          <label>Select Company:</label>
          <select
            value={selectedCompanyId || ""}
            onChange={handleCompanySelect}
          >
            <option value="">-- Choose Company --</option>
            {companies.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Platform Admin: Choose Project */}
          {selectedCompanyId && projects.length > 0 && (
            <select
              value={selectedProjectId || ""}
              onChange={handleProjectSelect}
              style={{ marginLeft: 10 }}
            >
              <option value="">-- Choose Project --</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Company Admin: Choose Project */}
      {userRole === "company_admin" && projects.length > 0 && (
        <div className={styles.dropdownWrapper}>
          <label>Select Project:</label>
          <select
            value={selectedProjectId || ""}
            onChange={handleProjectSelect}
          >
            <option value="">-- Choose Project --</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Storekeeper: show assigned project name or N/A */}
      {userRole === "storekeeper" && (
        <p>
          Assigned Project:{" "}
          <strong>
            {assignedProjectName || "N/A — contact admin to assign a project"}
          </strong>
        </p>
      )}

      {/* Materials Section */}
      {selectedCompanyId && (
        <div className={styles.section}>
          <h2>Materials Catalog</h2>
          <form
            className={styles.formRow}
            onSubmit={(e) => {
              e.preventDefault();
              handleMaterialSubmit();
            }}
          >
            <input
              type="text"
              name="name"
              placeholder="Material Name"
              value={materialForm.name}
              onChange={handleMaterialChange}
              required
            />
            <input
              type="text"
              name="brand"
              placeholder="Brand"
              value={materialForm.brand}
              onChange={handleMaterialChange}
            />
            <input
              type="text"
              name="type"
              placeholder="Type"
              value={materialForm.type}
              onChange={handleMaterialChange}
            />
            <select
              name="unit"
              value={materialForm.unit}
              onChange={handleMaterialChange}
            >
              <option value="bag">Bag</option>
              <option value="kg">Kg</option>
              <option value="ton">Ton</option>
              <option value="piece">Piece</option>
              <option value="liter">Liter</option>
              <option value="mcube">Mcube</option>
            </select>
            <button type="submit">{editMaterialId ? "Update" : "Add"}</button>
          </form>

          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Brand</th>
                <th>Type</th>
                <th>Unit</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr key={m._id}>
                  <td>{m.name}</td>
                  <td>{m.brand}</td>
                  <td>{m.type}</td>
                  <td>{m.unit}</td>
                  <td>
                    <button onClick={() => handleMaterialEdit(m)}>Edit</button>
                    <button onClick={() => handleMaterialDelete(m._id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Inventory Section */}
      {selectedCompanyId &&
        (selectedProjectId || userRole === "storekeeper") && (
          <div className={styles.section}>
            <h2>Inventory</h2>

            <form
              className={styles.formRow}
              onSubmit={(e) => {
                e.preventDefault();
                handleInventorySubmit();
              }}
            >
              {/* Company Admin can choose project */}
              {userRole === "company_admin" && (
                <select
                  name="projectId"
                  value={inventoryForm.projectId || ""}
                  onChange={handleInventoryChange}
                  required
                >
                  <option value="">Select Project</option>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}

              {/* Storekeeper: project fixed, hide dropdown and show assigned project badge */}
              {userRole === "storekeeper" && !assignedProjectName && (
                <div style={{ color: "red" }}>
                  No assigned project — inventory disabled.
                </div>
              )}

              <select
                name="materialId"
                value={inventoryForm.materialId || ""}
                onChange={handleInventoryChange}
                required
              >
                <option value="">Select Material</option>
                {materials.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name}
                  </option>
                ))}
              </select>

              <input
                type="number"
                name="quantity"
                placeholder="Quantity"
                value={inventoryForm.quantity}
                onChange={handleInventoryChange}
                required
              />
              <input
                type="number"
                name="minLevel"
                placeholder="Min Level"
                value={inventoryForm.minLevel}
                onChange={handleInventoryChange}
              />
              <button
                type="submit"
                disabled={userRole === "storekeeper" && !assignedProjectName}
              >
                {editInventoryId ? "Update" : "Add"}
              </button>
            </form>

            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Material</th>
                  <th>Qty</th>
                  <th>Min</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {inventory.map((i) => {
                  const isLow = i.quantity < i.minLevel;
                  return (
                    <tr key={i._id}>
                      <td>{i.projectId?.name}</td>
                      <td>{i.materialId?.name}</td>
                      <td>{i.quantity}</td>
                      <td>{i.minLevel}</td>
                      <td
                        style={{
                          color: isLow ? "red" : "green",
                          fontWeight: "bold",
                        }}
                      >
                        {isLow ? "Low Stock" : "OK"}
                      </td>
                      <td>
                        <button onClick={() => handleInventoryEdit(i)}>
                          Edit
                        </button>
                        <button
                          onClick={() =>
                            handleInventoryDelete(
                              i._id,
                              i.projectId?._id || i.projectId
                            )
                          }
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

      <ConfirmModal
        show={modal.show}
        message={modal.message}
        onCancel={() => setModal({ show: false, message: "", onConfirm: null })}
        onConfirm={modal.onConfirm}
      />
    </div>
  );
}
