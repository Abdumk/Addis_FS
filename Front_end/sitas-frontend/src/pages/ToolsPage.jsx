// import React, { useState } from "react";

// function ToolsPage() {
//   const [formData, setFormData] = useState({
//     toolName: "",
//     assignedTo: "",
//     project: "",
//     status: "available",
//     condition: "Good",
//   });

//   const [tools, setTools] = useState([
//     { id: 1, toolName: "Shovel", status: "available", condition: "Good" },
//     { id: 2, toolName: "Spirit Level", status: "available", condition: "Good" },
//     { id: 3, toolName: "Pickaxe", status: "available", condition: "Good" },
//     { id: 4, toolName: "Wheelbarrow", status: "available", condition: "Good" },
//   ]);

//   const handleChange = (e) => {
//     setFormData({
//       ...formData,
//       [e.target.name]: e.target.value,
//     });
//   };

//   const issueTool = (id) => {
//     const assignedTo = prompt("Enter name of person taking this tool:");
//     const project = prompt("Enter project name:");
//     if (!assignedTo || !project) return alert("Missing information!");

//     setTools(
//       tools.map((t) =>
//         t.id === id
//           ? { ...t, status: "in-use", assignedTo, project }
//           : t
//       )
//     );
//   };

//   const returnTool = (id) => {
//     const condition = prompt("Condition on return (Good/Damaged)?", "Good");
//     setTools(
//       tools.map((t) =>
//         t.id === id
//           ? { ...t, status: "available", condition, assignedTo: "", project: "" }
//           : t
//       )
//     );
//   };

//   return (
//     <div className="page-container">
//       <h2>🔨 Tool Management</h2>
//       <table className="table">
//         <thead>
//           <tr>
//             <th>Tool</th>
//             <th>Status</th>
//             <th>Assigned To</th>
//             <th>Project</th>
//             <th>Condition</th>
//             <th>Action</th>
//           </tr>
//         </thead>
//         <tbody>
//           {tools.map((tool) => (
//             <tr key={tool.id}>
//               <td>{tool.toolName}</td>
//               <td>{tool.status}</td>
//               <td>{tool.assignedTo || "-"}</td>
//               <td>{tool.project || "-"}</td>
//               <td>{tool.condition}</td>
//               <td>
//                 {tool.status === "available" ? (
//                   <button onClick={() => issueTool(tool.id)}>Issue</button>
//                 ) : (
//                   <button onClick={() => returnTool(tool.id)}>Return</button>
//                 )}
//               </td>
//             </tr>
//           ))}
//         </tbody>
//       </table>
//     </div>
//   );
// }

// export default ToolsPage;

// import React, { useEffect, useState } from "react";
// import axios from "axios";
// import styles from "./MaterialsPage.module.css"; // reuse existing styles

// const API_URL = import.meta.env.VITE_API_URL;

// const ConfirmModal = ({ show, message, onCancel, onConfirm }) => {
//   if (!show) return null;
//   return (
//     <div className={styles.modalOverlay}>
//       <div className={styles.modal}>
//         <p>{message}</p>
//         <div className={styles.modalButtons}>
//           <button className={styles.cancelBtn} onClick={onCancel}>
//             Cancel
//           </button>
//           <button className={styles.confirmBtn} onClick={onConfirm}>
//             Yes
//           </button>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default function ToolsPage() {
//   const [companies, setCompanies] = useState([]);
//   const [projects, setProjects] = useState([]);
//   const [tools, setTools] = useState([]);
//   const [inventory, setInventory] = useState([]);

//   const [selectedCompanyId, setSelectedCompanyId] = useState(null);
//   const [selectedProjectId, setSelectedProjectId] = useState(null);
//   const [assignedProjects, setAssignedProjects] = useState([]);

//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState("");

//   const token = localStorage.getItem("token");
//   const userRole = localStorage.getItem("role");

//   // Forms
//   const [toolForm, setToolForm] = useState({
//     name: "",
//     type: "",
//     unit: "piece",
//     description: "",
//     minimumLevel: 0,
//   });

//   const [inventoryForm, setInventoryForm] = useState({
//     projectId: "",
//     toolId: "",
//     quantity: 0,
//   });

//   const [editToolId, setEditToolId] = useState(null);
//   const [editInventoryId, setEditInventoryId] = useState(null);

//   const [modal, setModal] = useState({
//     show: false,
//     message: "",
//     onConfirm: null,
//   });

//   const authHeaders = () => ({ headers: { Authorization: `Bearer ${token}` } });

//   // ---------- INITIAL LOAD ----------
//   useEffect(() => {
//     const allowed = ["platform_admin", "company_admin", "admin", "storekeeper"];
//     if (!allowed.includes(userRole)) {
//       setError("You are not authorized to access this page.");
//       setLoading(false);
//       return;
//     }

//     if (userRole === "platform_admin" || userRole === "admin") fetchCompanies();
//     else fetchCompanyAndAssignedProjects();
//   }, []);

//   const fetchCompanies = async () => {
//     try {
//       const res = await axios.get(`${API_URL}/companies`, authHeaders());
//       setCompanies(res.data || []);
//     } catch (err) {
//       console.error(err);
//       setError("Failed to fetch companies.");
//     } finally {
//       setLoading(false);
//     }
//   };

//   const fetchCompanyAndAssignedProjects = async () => {
//     setLoading(true);
//     try {
//       const userRes = await axios.get(`${API_URL}/auth/me`, authHeaders());
//       const user = userRes.data;
//       const companyId = user.company?._id || user.company || null;
//       setSelectedCompanyId(companyId);

//       if (userRole === "storekeeper") {
//         const apRes = await axios.get(
//           `${API_URL}/projects/assigned`,
//           authHeaders()
//         );
//         const assigned = apRes.data || [];
//         setAssignedProjects(assigned);
//         const firstProjectId = assigned?.[0]?._id || null;
//         setSelectedProjectId(firstProjectId);
//         setInventoryForm((prev) => ({ ...prev, projectId: firstProjectId }));
//         if (companyId && firstProjectId)
//           await fetchInventory(companyId, firstProjectId);
//       }

//       if (companyId) {
//         await fetchProjects(companyId);
//         await fetchTools(companyId);
//       }
//     } catch (err) {
//       console.error(err);
//       setError("Failed to load company data.");
//     } finally {
//       setLoading(false);
//     }
//   };

//   const fetchProjects = async (companyId) => {
//     if (!companyId) return;
//     try {
//       const res = await axios.get(
//         `${API_URL}/projects?companyId=${companyId}`,
//         authHeaders()
//       );
//       setProjects(res.data || []);
//     } catch (err) {
//       console.error(err);
//       setError("Failed to fetch projects.");
//     }
//   };

//   const fetchTools = async (companyId) => {
//     if (!companyId) return;
//     try {
//       const res = await axios.get(
//         `${API_URL}/companies/${companyId}/tools`,
//         authHeaders()
//       );
//       setTools(res.data || []);
//     } catch (err) {
//       console.error(err);
//       setError("Failed to fetch tools.");
//     }
//   };

//   const fetchInventory = async (companyId, projectId = null) => {
//     if (!companyId) return;
//     try {
//       let url = `${API_URL}/toolInventory?companyId=${companyId}`;
//       if (projectId) url += `&projectId=${projectId}`;
//       const res = await axios.get(url, authHeaders());
//       setInventory(res.data || []);
//     } catch (err) {
//       console.error(err);
//       setError("Failed to fetch inventory.");
//     }
//   };

//   // ---------- TOOL CRUD ----------
//   const handleToolChange = (e) =>
//     setToolForm({ ...toolForm, [e.target.name]: e.target.value });

//   const handleToolSubmit = () => {
//     if (!selectedCompanyId) return alert("Select a company first");
//     setModal({
//       show: true,
//       message: editToolId ? "Update this tool?" : "Add this tool?",
//       onConfirm: async () => {
//         try {
//           if (editToolId)
//             await axios.put(
//               `${API_URL}/tools/${editToolId}`,
//               toolForm,
//               authHeaders()
//             );
//           else
//             await axios.post(
//               `${API_URL}/companies/${selectedCompanyId}/tools`,
//               toolForm,
//               authHeaders()
//             );
//           setToolForm({
//             name: "",
//             type: "",
//             unit: "piece",
//             description: "",
//             minimumLevel: 0,
//           });
//           setEditToolId(null);
//           await fetchTools(selectedCompanyId);
//         } catch (err) {
//           console.error(err);
//           alert("Failed to save tool");
//         } finally {
//           setModal({ show: false, message: "", onConfirm: null });
//         }
//       },
//     });
//   };

//   const handleToolEdit = (tool) => {
//     setToolForm({
//       name: tool.name,
//       type: tool.type,
//       unit: tool.unit,
//       description: tool.description,
//       minimumLevel: tool.minimumLevel,
//     });
//     setEditToolId(tool._id);
//   };

//   const handleToolDelete = (toolId) => {
//     setModal({
//       show: true,
//       message: "Delete this tool?",
//       onConfirm: async () => {
//         try {
//           await axios.delete(`${API_URL}/tools/${toolId}`, authHeaders());
//           await fetchTools(selectedCompanyId);
//         } catch (err) {
//           console.error(err);
//           alert("Failed to delete tool");
//         } finally {
//           setModal({ show: false, message: "", onConfirm: null });
//         }
//       },
//     });
//   };

//   // ---------- INVENTORY CRUD ----------
//   const handleInventoryChange = (e) => {
//     const { name, value } = e.target;
//     setInventoryForm((prev) => ({
//       ...prev,
//       [name]: name === "quantity" ? Number(value || 0) : value,
//     }));
//   };

//   const handleInventorySubmit = () => {
//     if (!selectedCompanyId) return alert("Select company first");
//     const projectId =
//       userRole === "storekeeper"
//         ? selectedProjectId
//         : inventoryForm.projectId || selectedProjectId;
//     if (!projectId) return alert("Select a project first");
//     if (userRole === "storekeeper" && !assignedProjects.length)
//       return alert("No assigned projects. Contact admin.");

//     setModal({
//       show: true,
//       message: editInventoryId
//         ? "Update this inventory?"
//         : "Add this inventory?",
//       onConfirm: async () => {
//         try {
//           const payload = { ...inventoryForm, projectId };
//           if (editInventoryId)
//             await axios.put(
//               `${API_URL}/toolInventory/${editInventoryId}`,
//               payload,
//               authHeaders()
//             );
//           else
//             await axios.post(
//               `${API_URL}/toolInventory`,
//               payload,
//               authHeaders()
//             );
//           setInventoryForm({ projectId, toolId: "", quantity: 0 });
//           setEditInventoryId(null);
//           await fetchInventory(selectedCompanyId, projectId);
//         } catch (err) {
//           console.error(err);
//           alert("Failed to save inventory");
//         } finally {
//           setModal({ show: false, message: "", onConfirm: null });
//         }
//       },
//     });
//   };

//   const handleInventoryEdit = (inv) => {
//     if (
//       userRole === "storekeeper" &&
//       String(inv.projectId?._id || inv.projectId) !== String(selectedProjectId)
//     ) {
//       return alert("Can only edit inventory for assigned project.");
//     }
//     setInventoryForm({
//       projectId: inv.projectId?._id || inv.projectId,
//       toolId: inv.toolId?._id || inv.toolId,
//       quantity: inv.quantity,
//     });
//     setEditInventoryId(inv._id);
//   };

//   const handleInventoryDelete = (invId, invProjectId) => {
//     setModal({
//       show: true,
//       message: "Delete this inventory?",
//       onConfirm: async () => {
//         try {
//           if (
//             userRole === "storekeeper" &&
//             String(invProjectId) !== String(selectedProjectId)
//           ) {
//             alert("Can only delete inventory for assigned project.");
//             setModal({ show: false, message: "", onConfirm: null });
//             return;
//           }
//           await axios.delete(
//             `${API_URL}/toolInventory/${invId}`,
//             authHeaders()
//           );
//           await fetchInventory(selectedCompanyId, selectedProjectId);
//         } catch (err) {
//           console.error(err);
//           alert("Failed to delete inventory");
//         } finally {
//           setModal({ show: false, message: "", onConfirm: null });
//         }
//       },
//     });
//   };

//   // ---------- DROPDOWN HANDLERS ----------
//   const handleCompanySelect = async (e) => {
//     const companyId = e.target.value || null;
//     setSelectedCompanyId(companyId);
//     setSelectedProjectId(null);
//     setProjects([]);
//     setTools([]);
//     setInventory([]);
//     if (!companyId) return;
//     await fetchProjects(companyId);
//     await fetchTools(companyId);
//   };

//   const handleProjectSelect = async (e) => {
//     const projectId = e.target.value || null;
//     setSelectedProjectId(projectId);
//     setInventoryForm((prev) => ({ ...prev, projectId: projectId || "" }));
//     if (selectedCompanyId && projectId)
//       await fetchInventory(selectedCompanyId, projectId);
//     else setInventory([]);
//   };

//   // ---------- RENDER ----------
//   if (loading) return <p>Loading...</p>;
//   if (error) return <p className={styles.error}>{error}</p>;

//   const assignedProjectName = assignedProjects?.[0]?.name || null;

//   return (
//     <div className={styles.container}>
//       <h1>Tools & Inventory</h1>
//       <ConfirmModal
//         {...modal}
//         onCancel={() => setModal({ show: false, message: "", onConfirm: null })}
//       />

//       {(userRole === "platform_admin" || userRole === "admin") && (
//         <div className={styles.dropdownWrapper}>
//           <label>Select Company:</label>
//           <select
//             value={selectedCompanyId || ""}
//             onChange={handleCompanySelect}
//           >
//             <option value="">-- Choose Company --</option>
//             {companies.map((c) => (
//               <option key={c._id} value={c._id}>
//                 {c.name}
//               </option>
//             ))}
//           </select>
//           {selectedCompanyId && projects.length > 0 && (
//             <select
//               value={selectedProjectId || ""}
//               onChange={handleProjectSelect}
//               style={{ marginLeft: 10 }}
//             >
//               <option value="">-- Choose Project --</option>
//               {projects.map((p) => (
//                 <option key={p._id} value={p._id}>
//                   {p.name}
//                 </option>
//               ))}
//             </select>
//           )}
//         </div>
//       )}

//       {userRole === "company_admin" && projects.length > 0 && (
//         <div className={styles.dropdownWrapper}>
//           <label>Select Project:</label>
//           <select
//             value={selectedProjectId || ""}
//             onChange={handleProjectSelect}
//           >
//             <option value="">-- Choose Project --</option>
//             {projects.map((p) => (
//               <option key={p._id} value={p._id}>
//                 {p.name}
//               </option>
//             ))}
//           </select>
//         </div>
//       )}

//       {userRole === "storekeeper" && (
//         <p>
//           Assigned Project:{" "}
//           <strong>{assignedProjectName || "N/A — contact admin"}</strong>
//         </p>
//       )}

//       {/* Tool Catalog */}
//       {selectedCompanyId && (
//         <div className={styles.section}>
//           <h2>Tool Catalog</h2>
//           <form
//             className={styles.formRow}
//             onSubmit={(e) => {
//               e.preventDefault();
//               handleToolSubmit();
//             }}
//           >
//             <input
//               type="text"
//               name="name"
//               placeholder="Tool Name"
//               value={toolForm.name}
//               onChange={handleToolChange}
//               required
//             />
//             <input
//               type="text"
//               name="type"
//               placeholder="Type"
//               value={toolForm.type}
//               onChange={handleToolChange}
//             />
//             <input
//               type="text"
//               name="unit"
//               placeholder="Unit"
//               value={toolForm.unit}
//               onChange={handleToolChange}
//             />
//             <input
//               type="number"
//               name="minimumLevel"
//               placeholder="Minimum Level"
//               value={toolForm.minimumLevel}
//               onChange={handleToolChange}
//             />
//             <input
//               type="text"
//               name="description"
//               placeholder="Description"
//               value={toolForm.description}
//               onChange={handleToolChange}
//             />
//             <button type="submit">{editToolId ? "Update" : "Add"}</button>
//           </form>

//           <table className={styles.table}>
//             <thead>
//               <tr>
//                 <th>Name</th>
//                 <th>Type</th>
//                 <th>Unit</th>
//                 <th>Min Level</th>
//                 <th>Description</th>
//                 <th>Actions</th>
//               </tr>
//             </thead>
//             <tbody>
//               {tools.map((t) => (
//                 <tr key={t._id}>
//                   <td>{t.name}</td>
//                   <td>{t.type}</td>
//                   <td>{t.unit}</td>
//                   <td>{t.minimumLevel}</td>
//                   <td>{t.description}</td>
//                   <td>
//                     <button onClick={() => handleToolEdit(t)}>Edit</button>
//                     <button onClick={() => handleToolDelete(t._id)}>
//                       Delete
//                     </button>
//                   </td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       )}

//       {/* Inventory */}
//       {selectedProjectId && (
//         <div className={styles.section}>
//           <h2>Project Inventory</h2>
//           <form
//             className={styles.formRow}
//             onSubmit={(e) => {
//               e.preventDefault();
//               handleInventorySubmit();
//             }}
//           >
//             {userRole !== "storekeeper" && (
//               <select
//                 name="projectId"
//                 value={inventoryForm.projectId}
//                 onChange={handleInventoryChange}
//               >
//                 <option value="">-- Select Project --</option>
//                 {projects.map((p) => (
//                   <option key={p._id} value={p._id}>
//                     {p.name}
//                   </option>
//                 ))}
//               </select>
//             )}
//             <select
//               name="toolId"
//               value={inventoryForm.toolId}
//               onChange={handleInventoryChange}
//               required
//             >
//               <option value="">-- Select Tool --</option>
//               {tools.map((t) => (
//                 <option key={t._id} value={t._id}>
//                   {t.name}
//                 </option>
//               ))}
//             </select>
//             <input
//               type="number"
//               name="quantity"
//               placeholder="Quantity"
//               value={inventoryForm.quantity}
//               onChange={handleInventoryChange}
//               required
//             />
//             <button type="submit">{editInventoryId ? "Update" : "Add"}</button>
//           </form>

//           <table className={styles.table}>
//             <thead>
//               <tr>
//                 <th>Project</th>
//                 <th>Tool</th>
//                 <th>Quantity</th>
//                 <th>Actions</th>
//               </tr>
//             </thead>
//             <tbody>
//               {inventory.map((inv) => (
//                 <tr key={inv._id}>
//                   <td>{inv.projectId?.name || inv.projectId}</td>
//                   <td>{inv.toolId?.name || inv.toolId}</td>
//                   <td>{inv.quantity}</td>
//                   <td>
//                     <button onClick={() => handleInventoryEdit(inv)}>
//                       Edit
//                     </button>
//                     <button
//                       onClick={() =>
//                         handleInventoryDelete(
//                           inv._id,
//                           inv.projectId?._id || inv.projectId
//                         )
//                       }
//                     >
//                       Delete
//                     </button>
//                   </td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       )}
//     </div>
//   );
// }


import React, { useEffect, useState } from "react";
import axios from "axios";
import styles from "./MaterialsPage.module.css"; // reuse existing styles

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

export default function ToolsPage() {
  const [companies, setCompanies] = useState([]);
  const [projects, setProjects] = useState([]);
  const [tools, setTools] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [assignedProjects, setAssignedProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const token = localStorage.getItem("token");
  const userRole = localStorage.getItem("role");

  // Forms
  const [toolForm, setToolForm] = useState({
    name: "",
    category: "",
    unit: "piece",
    description: "",
    minimumLevel: 0,
  });

  const [inventoryForm, setInventoryForm] = useState({
    projectId: "",
    toolId: "",
    quantity: 0,
  });

  const [editToolId, setEditToolId] = useState(null);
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

    if (userRole === "platform_admin" || userRole === "admin") fetchCompanies();
    else fetchCompanyAndAssignedProjects();
  }, []);

  const fetchCompanies = async () => {
    try {
      const res = await axios.get(`${API_URL}/companies`, authHeaders());
      setCompanies(res.data || []);
    } catch (err) {
      console.error(err);
      setError("Failed to fetch companies.");
    } finally {
      setLoading(false);
    }
  };

  const fetchCompanyAndAssignedProjects = async () => {
    setLoading(true);
    try {
      const userRes = await axios.get(`${API_URL}/auth/me`, authHeaders());
      const user = userRes.data;
      const companyId = user.company?._id || user.company || null;
      setSelectedCompanyId(companyId);

      if (userRole === "storekeeper") {
        const apRes = await axios.get(`${API_URL}/projects/assigned`, authHeaders());
        const assigned = apRes.data || [];
        setAssignedProjects(assigned);
        const firstProjectId = assigned?.[0]?._id || null;
        setSelectedProjectId(firstProjectId);
        setInventoryForm((prev) => ({ ...prev, projectId: firstProjectId }));
        if (companyId && firstProjectId) await fetchInventory(companyId, firstProjectId);
      }

      if (companyId) {
        await fetchProjects(companyId);
        await fetchTools(companyId);
      }
    } catch (err) {
      console.error(err);
      setError("Failed to load company data.");
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async (companyId) => {
    if (!companyId) return;
    try {
      const res = await axios.get(`${API_URL}/projects?companyId=${companyId}`, authHeaders());
      setProjects(res.data || []);
    } catch (err) {
      console.error(err);
      setError("Failed to fetch projects.");
    }
  };

  const fetchTools = async (companyId) => {
    if (!companyId) return;
    try {
      const res = await axios.get(`${API_URL}/companies/${companyId}/tools`, authHeaders());
      setTools(res.data || []);
    } catch (err) {
      console.error(err);
      setError("Failed to fetch tools.");
    }
  };

  const fetchInventory = async (companyId, projectId = null) => {
    if (!companyId) return;
    try {
      let url = `${API_URL}/toolInventory?companyId=${companyId}`;
      if (projectId) url += `&projectId=${projectId}`;
      const res = await axios.get(url, authHeaders());
      setInventory(res.data || []);
    } catch (err) {
      console.error(err);
      setError("Failed to fetch inventory.");
    }
  };

  // ---------- TOOL CRUD ----------
  const handleToolChange = (e) =>
    setToolForm({ ...toolForm, [e.target.name]: e.target.value });

  const handleToolSubmit = () => {
    if (!selectedCompanyId) return alert("Select a company first");
    setModal({
      show: true,
      message: editToolId ? "Update this tool?" : "Add this tool?",
      onConfirm: async () => {
        try {
          const payload = {
            ...toolForm,
            defaultMinLevel: toolForm.minimumLevel,
          };
          if (editToolId)
            await axios.put(`${API_URL}/tools/${editToolId}`, payload, authHeaders());
          else
            await axios.post(`${API_URL}/companies/${selectedCompanyId}/tools`, payload, authHeaders());
          setToolForm({ name: "", category: "", unit: "piece", description: "", minimumLevel: 0 });
          setEditToolId(null);
          await fetchTools(selectedCompanyId);
        } catch (err) {
          console.error(err);
          alert("Failed to save tool");
        } finally {
          setModal({ show: false, message: "", onConfirm: null });
        }
      },
    });
  };

  const handleToolEdit = (tool) => {
    setToolForm({
      name: tool.name,
      category: tool.category,
      unit: tool.unit,
      description: tool.description,
      minimumLevel: tool.defaultMinLevel || 0,
    });
    setEditToolId(tool._id);
  };

  const handleToolDelete = (toolId) => {
    setModal({
      show: true,
      message: "Delete this tool?",
      onConfirm: async () => {
        try {
          await axios.delete(`${API_URL}/tools/${toolId}`, authHeaders());
          await fetchTools(selectedCompanyId);
        } catch (err) {
          console.error(err);
          alert("Failed to delete tool");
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
      [name]: name === "quantity" ? Number(value || 0) : value,
    }));
  };

  const handleInventorySubmit = () => {
    if (!selectedCompanyId) return alert("Select company first");
    const projectId =
      userRole === "storekeeper"
        ? selectedProjectId
        : inventoryForm.projectId || selectedProjectId;
    if (!projectId) return alert("Select a project first");
    if (userRole === "storekeeper" && !assignedProjects.length)
      return alert("No assigned projects. Contact admin.");

    setModal({
      show: true,
      message: editInventoryId ? "Update this inventory?" : "Add this inventory?",
      onConfirm: async () => {
        try {
          const payload = { ...inventoryForm, projectId };
          if (editInventoryId)
            await axios.put(`${API_URL}/toolInventory/${editInventoryId}`, payload, authHeaders());
          else
            await axios.post(`${API_URL}/toolInventory`, payload, authHeaders());
          setInventoryForm({ projectId, toolId: "", quantity: 0 });
          setEditInventoryId(null);
          await fetchInventory(selectedCompanyId, projectId);
        } catch (err) {
          console.error(err);
          alert("Failed to save inventory");
        } finally {
          setModal({ show: false, message: "", onConfirm: null });
        }
      },
    });
  };

  const handleInventoryEdit = (inv) => {
    if (userRole === "storekeeper" && String(inv.projectId?._id || inv.projectId) !== String(selectedProjectId)) {
      return alert("Can only edit inventory for assigned project.");
    }
    setInventoryForm({
      projectId: inv.projectId?._id || inv.projectId,
      toolId: inv.toolId?._id || inv.toolId,
      quantity: inv.quantity,
    });
    setEditInventoryId(inv._id);
  };

  const handleInventoryDelete = (invId, invProjectId) => {
    setModal({
      show: true,
      message: "Delete this inventory?",
      onConfirm: async () => {
        try {
          if (userRole === "storekeeper" && String(invProjectId) !== String(selectedProjectId)) {
            alert("Can only delete inventory for assigned project.");
            setModal({ show: false, message: "", onConfirm: null });
            return;
          }
          await axios.delete(`${API_URL}/toolInventory/${invId}`, authHeaders());
          await fetchInventory(selectedCompanyId, selectedProjectId);
        } catch (err) {
          console.error(err);
          alert("Failed to delete inventory");
        } finally {
          setModal({ show: false, message: "", onConfirm: null });
        }
      },
    });
  };

  // ---------- DROPDOWN HANDLERS ----------
  const handleCompanySelect = async (e) => {
    const companyId = e.target.value || null;
    setSelectedCompanyId(companyId);
    setSelectedProjectId(null);
    setProjects([]);
    setTools([]);
    setInventory([]);
    if (!companyId) return;
    await fetchProjects(companyId);
    await fetchTools(companyId);
  };

  const handleProjectSelect = async (e) => {
    const projectId = e.target.value || null;
    setSelectedProjectId(projectId);
    setInventoryForm((prev) => ({ ...prev, projectId: projectId || "" }));
    if (selectedCompanyId && projectId) await fetchInventory(selectedCompanyId, projectId);
    else setInventory([]);
  };

  // ---------- RENDER ----------
  if (loading) return <p>Loading...</p>;
  if (error) return <p className={styles.error}>{error}</p>;

  const assignedProjectName = assignedProjects?.[0]?.name || null;

  return (
    <div className={styles.container}>
      <h1>Tools & Inventory</h1>
      <ConfirmModal
        {...modal}
        onCancel={() => setModal({ show: false, message: "", onConfirm: null })}
      />

      {/* Dropdowns */}
      {(userRole === "platform_admin" || userRole === "admin") && (
        <div className={styles.dropdownWrapper}>
          <label>Select Company:</label>
          <select value={selectedCompanyId || ""} onChange={handleCompanySelect}>
            <option value="">-- Choose Company --</option>
            {companies.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>
          {selectedCompanyId && projects.length > 0 && (
            <select value={selectedProjectId || ""} onChange={handleProjectSelect} style={{ marginLeft: 10 }}>
              <option value="">-- Choose Project --</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>{p.name}</option>
              ))}
            </select>
          )}
        </div>
      )}

      {userRole === "company_admin" && projects.length > 0 && (
        <div className={styles.dropdownWrapper}>
          <label>Select Project:</label>
          <select value={selectedProjectId || ""} onChange={handleProjectSelect}>
            <option value="">-- Choose Project --</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>{p.name}</option>
            ))}
          </select>
        </div>
      )}

      {userRole === "storekeeper" && (
        <p>Assigned Project: <strong>{assignedProjectName || "N/A — contact admin"}</strong></p>
      )}

      {/* Tool Catalog */}
      {selectedCompanyId && (
        <div className={styles.section}>
          <h2>Tool Catalog</h2>
          <form
            className={styles.formRow}
            onSubmit={(e) => { e.preventDefault(); handleToolSubmit(); }}
          >
            <input type="text" name="name" placeholder="Tool Name" value={toolForm.name} onChange={handleToolChange} required />
            <input type="text" name="category" placeholder="Category" value={toolForm.category} onChange={handleToolChange} />
            <input type="text" name="unit" placeholder="Unit" value={toolForm.unit} onChange={handleToolChange} />
            <input type="number" name="minimumLevel" placeholder="Minimum Level" value={toolForm.minimumLevel} onChange={handleToolChange} />
            <input type="text" name="description" placeholder="Description" value={toolForm.description} onChange={handleToolChange} />
            <button type="submit">{editToolId ? "Update" : "Add"}</button>
          </form>

          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Category</th>
                <th>Unit</th>
                <th>Min Level</th>
                <th>Description</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tools.map((t) => (
                <tr key={t._id}>
                  <td>{t.name}</td>
                  <td>{t.category}</td>
                  <td>{t.unit}</td>
                  <td>{t.defaultMinLevel}</td>
                  <td>{t.description}</td>
                  <td>
                    <button onClick={() => handleToolEdit(t)}>Edit</button>
                    <button onClick={() => handleToolDelete(t._id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Inventory */}
      {selectedProjectId && (
        <div className={styles.section}>
          <h2>Project Inventory</h2>
          <form className={styles.formRow} onSubmit={(e) => { e.preventDefault(); handleInventorySubmit(); }}>
            {userRole !== "storekeeper" && (
              <select name="projectId" value={inventoryForm.projectId} onChange={handleInventoryChange}>
                <option value="">-- Select Project --</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>{p.name}</option>
                ))}
              </select>
            )}
            <select name="toolId" value={inventoryForm.toolId} onChange={handleInventoryChange} required>
              <option value="">-- Select Tool --</option>
              {tools.map((t) => (
                <option key={t._id} value={t._id}>{t.name}</option>
              ))}
            </select>
            <input type="number" name="quantity" placeholder="Quantity" value={inventoryForm.quantity} onChange={handleInventoryChange} required />
            <button type="submit">{editInventoryId ? "Update" : "Add"}</button>
          </form>

          <table className={styles.table}>
            <thead>
              <tr>
                <th>Project</th>
                <th>Tool</th>
                <th>Quantity</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((inv) => (
                <tr key={inv._id}>
                  <td>{inv.projectId?.name || inv.projectId}</td>
                  <td>{inv.toolId?.name || inv.toolId}</td>
                  <td>{inv.quantity}</td>
                  <td>
                    <button onClick={() => handleInventoryEdit(inv)}>Edit</button>
                    <button onClick={() => handleInventoryDelete(inv._id, inv.projectId?._id || inv.projectId)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
