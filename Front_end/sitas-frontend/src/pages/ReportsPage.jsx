import React, { useEffect, useState, useMemo, useCallback } from "react";
import axios from "axios";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import ReportDetailModal from "./ReportDetailModal";
import styles from "./ReportsPage.module.css";

const API_URL = import.meta.env.VITE_API_URL;

export default function ReportsPage() {
  const token = localStorage.getItem("token");
  const userRole = localStorage.getItem("role") || "worker";

  const [dailyReports, setDailyReports] = useState(null);
  const [weeklyReports, setWeeklyReports] = useState(null);
  const [customReports, setCustomReports] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState("All");
  const [filter, setFilter] = useState({ range: "Weekly", category: "All", role: "All" });
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalRows, setModalRows] = useState([]);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const COLORS = ["#4caf50", "#f44336", "#2196f3", "#ff9800", "#8e44ad"];
  const authHeaders = useMemo(() => ({ headers: { Authorization: token ? `Bearer ${token}` : "" } }), [token]);

  // Load projects for selected company
  const loadCompanyProjects = useCallback(async (companyId) => {
    if (!companyId) {
      setProjects([]);
      setSelectedProject("All");
      return;
    }
    
    try {
      const res = await axios.get(`${API_URL}/companies/${companyId}/projects`, authHeaders);
      const projList = res.data || [];
      setProjects(projList);
      setSelectedProject("All");
    } catch (err) {
      console.error("Error fetching projects", err);
      setError(err.response?.data?.msg || "Failed to load projects");
    }
  }, [API_URL, authHeaders]);

  // Fetch current user and companies
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        // Fetch current user to get their company
        const userRes = await axios.get(`${API_URL}/auth/me`, authHeaders);
        const userData = userRes.data;
        
        if (["platform_admin", "admin"].includes(userData.role)) {
          // Platform admin: fetch all companies
          const companiesRes = await axios.get(`${API_URL}/companies`, authHeaders);
          setCompanies(companiesRes.data || []);
          setLoading(false);
        } else if (["worker", "engineer", "pm", "storekeeper"].includes(userData.role)) {
          // Workers, engineers, PMs, storekeepers: fetch only assigned projects
          const companyId = userData.company?._id;
          if (companyId) {
            setSelectedCompanyId(companyId);
            const assignedRes = await axios.get(`${API_URL}/projects/assigned`, authHeaders);
            const assignedProjects = assignedRes.data || [];
            setProjects(assignedProjects);
            setSelectedProject("All");
            setLoading(false);
          } else {
            setError("No company assigned to your account");
            setLoading(false);
          }
        } else if (userData.company?._id) {
          // Company admin: auto-select their company and load all projects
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
  }, [API_URL, authHeaders, loadCompanyProjects]);

  // Handle company change (for platform admin)
  const handleCompanyChange = (e) => {
    const companyId = e.target.value;
    setSelectedCompanyId(companyId);
    setSelectedProject("All");
    setDateRange({ start: "", end: "" });
    setCustomReports(null);
    
    if (companyId) {
      loadCompanyProjects(companyId);
    } else {
      setProjects([]);
    }
  };

  // Fetch reports when company is selected
  useEffect(() => {
    const fetchReports = async () => {
      // Don't fetch if no company selected
      if (!selectedCompanyId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const companyParam = `?companyId=${selectedCompanyId}`;
        const [dailyRes, weeklyRes] = await Promise.all([
          axios.get(`${API_URL}/reports/daily${companyParam}`, authHeaders),
          axios.get(`${API_URL}/reports/weekly${companyParam}`, authHeaders),
        ]);
        setDailyReports(dailyRes.data);
        setWeeklyReports(weeklyRes.data);
      } catch (err) {
        console.error(err);
        setError(err.response?.data?.msg || "Failed to fetch reports");
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, [API_URL, authHeaders, selectedCompanyId]);

  // Fetch custom date range reports
  const fetchCustomReports = async () => {
    if (!dateRange.start || !dateRange.end) {
      setError("Please select both start and end dates");
      return;
    }

    if (!selectedCompanyId) {
      setError("Please select a company first");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        startDate: dateRange.start,
        endDate: dateRange.end,
        companyId: selectedCompanyId,
      });
      
      if (selectedProject && selectedProject !== "All") {
        const proj = projects.find(p => p.name === selectedProject);
        if (proj) params.append("projectId", proj._id);
      }

      const res = await axios.get(`${API_URL}/reports/custom?${params.toString()}`, authHeaders);
      setCustomReports(res.data);
      setFilter({ ...filter, range: "Custom" });
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.msg || "Failed to fetch custom reports");
    } finally {
      setLoading(false);
    }
  };

  // Can view reports check
  const canViewReports = userRole !== "platform_admin" || (userRole === "platform_admin" && selectedCompanyId);

  // Memoized selected data for charts/table
  const selected = useMemo(() => {
    if (!canViewReports) return null;
    let data;
    
    if (filter.range === "Custom") {
      data = customReports;
    } else if (filter.range === "Daily") {
      data = dailyReports;
    } else {
      data = weeklyReports;
    }
    
    if (!data) return null;

    if (selectedProject && selectedProject !== "All") {
      const filterProject = (arr) =>
        arr?.filter((item) => (item.projectId?.name || item.projectId) === selectedProject) || [];
      return {
        ...data,
        stock: filterProject(data.stock),
        transactions: filterProject(data.transactions),
        requests: filterProject(data.requests),
      };
    }
    return data;
  }, [filter.range, dailyReports, weeklyReports, customReports, selectedProject, canViewReports]);

  // Format low stock data for modal
  const formatLowStockForModal = useCallback((rows) => {
    if (!Array.isArray(rows)) return [];
    return rows.map((item) => ({
      Project: item.projectId?.name || "Unknown",
      Material: item.materialId?.name || "Unknown",
      Brand: item.materialId?.brand || "-",
      "Current Quantity": item.quantity || 0,
      "Min Level": item.minLevel || item.materialId?.defaultMinLevel || 0,
      Unit: item.materialId?.unit || "pcs",
    }));
  }, []);

  // Format transactions for modal
  const formatTransactionsForModal = useCallback((rows) => {
    if (!Array.isArray(rows)) return [];
    return rows.map((tx) => ({
      Project: tx.projectId?.name || "Unknown",
      Material: tx.materialId?.name || "Unknown",
      Type: tx.type?.toUpperCase() || "-",
      Quantity: tx.quantity || 0,
      Unit: tx.unit || tx.materialId?.unit || "pcs",
      "Issued By": tx.issuedById?.name || "-",
      Date: new Date(tx.createdAt).toLocaleString(),
      Notes: tx.notes || "-",
    }));
  }, []);

  // Format requests for modal
  const formatRequestsForModal = useCallback((rows) => {
    if (!Array.isArray(rows)) return [];
    return rows.map((req) => {
      const materials = req.materials?.map(m => 
        `${m.materialId?.name || "Unknown"} (${m.quantity} ${m.materialId?.unit || "pcs"})`
      ).join(", ") || "-";
      
      return {
        Project: req.projectId?.name || "Unknown",
        "Requested By": req.requestedById?.name || "Unknown",
        Materials: materials,
        Status: req.status?.toUpperCase() || "-",
        "Request Date": new Date(req.createdAt).toLocaleString(),
        "Issued Date": req.issuedAt ? new Date(req.issuedAt).toLocaleString() : "-",
      };
    });
  }, []);

  // Format detailed report row for modal
  const formatDetailRowForModal = useCallback((row) => {
    if (!row || typeof row !== "object") return [];
    
    if (row.type === "Request") {
      const materials = row.details?.materials?.map(m => 
        `${m.materialId?.name || "Unknown"} (${m.quantity} ${m.materialId?.unit || "pcs"})`
      ).join(", ") || "-";
      
      return [{
        Type: "Material Request",
        Project: row.project || "-",
        "Requested By": row.requestedBy || "-",
        Materials: materials,
        Status: row.status?.toUpperCase() || "-",
        Date: row.date || "-",
      }];
    } else if (row.type === "Transaction") {
      return [{
        Type: "Stock Transaction",
        Project: row.project || "-",
        Material: row.material || "-",
        "Transaction Type": row.txType?.toUpperCase() || "-",
        Quantity: row.quantity || 0,
        Date: row.date || "-",
      }];
    } else if (row.type === "Inventory") {
      return [{
        Type: "Inventory Stock",
        Project: row.project || "-",
        Material: row.material || "-",
        "Current Quantity": row.quantity || 0,
        "Min Level": row.minLevel || 0,
      }];
    }
    
    return [{ Data: JSON.stringify(row) }];
  }, []);

  const lowStockData = useMemo(() => {
    const arr = (selected?.stock || []).map((item) => ({
      project: item.projectId?.name || "Unknown",
      quantity: Number(item.quantity || 0),
    }));
    const grouped = {};
    arr.forEach((i) => {
      grouped[i.project] = grouped[i.project] || { project: i.project, quantity: 0 };
      grouped[i.project].quantity += i.quantity;
    });
    return Object.values(grouped);
  }, [selected]);

  const issuedMaterialsData = useMemo(() => {
    const txs = selected?.transactions || [];
    const grouped = {};
    txs.forEach((t) => {
      const name = t.projectId?.name || "Unknown";
      grouped[name] = grouped[name] || { project: name, issued: 0 };
      if (t.type === "out" || t.type === "issue") grouped[name].issued += Number(t.quantity || 0);
    });
    return Object.values(grouped);
  }, [selected]);

  const approvalData = useMemo(() => {
    const reqs = selected?.requests || [];
    const approved = reqs.filter((r) => r.status === "approved").length;
    const rejected = reqs.filter((r) => r.status === "rejected").length;
    return [
      { name: "Approved", value: approved },
      { name: "Rejected", value: rejected },
    ];
  }, [selected]);

  // Table rows
  const rawRows = useMemo(() => {
    const reqRows = (selected?.requests || []).map((r) => {
      // Create a summary of materials requested
      const materialsSummary = r.materials?.length > 0
        ? r.materials.slice(0, 2).map(m => m.materialId?.name || "Unknown").join(", ") + 
          (r.materials.length > 2 ? ` +${r.materials.length - 2} more` : "")
        : "No materials";
      
      return {
        id: r._id,
        type: "Request",
        project: r.projectId?.name || "Unknown",
        summary: materialsSummary,
        requestedBy: r.requestedById?.name || "Unknown",
        status: r.status,
        date: new Date(r.createdAt).toLocaleString(),
        details: r,
      };
    });
    
    const txRows = (selected?.transactions || []).map((t) => ({
      id: t._id,
      type: "Transaction",
      project: t.projectId?.name || "Unknown",
      summary: t.materialId?.name || "Unknown",
      material: t.materialId?.name || "Unknown",
      txType: t.type,
      quantity: t.quantity,
      date: new Date(t.createdAt).toLocaleString(),
      details: t,
    }));
    
    const stockRows = (selected?.stock || []).map((s) => {
      const isLowStock = s.quantity <= (s.minLevel || s.materialId?.defaultMinLevel || 0);
      return {
        id: `${s.projectId?._id || s.projectId}_${s.materialId?._id || s.materialId}`,
        type: "Inventory",
        project: s.projectId?.name || "Unknown",
        summary: `${s.materialId?.name || "Unknown"}${isLowStock ? " ⚠️ LOW" : ""}`,
        material: s.materialId?.name || "Unknown",
        quantity: s.quantity,
        minLevel: s.minLevel || s.materialId?.defaultMinLevel || 0,
        details: s,
      };
    });

    let combined = [...reqRows, ...txRows, ...stockRows];

    if (filter.category !== "All") {
      if (filter.category === "Requests") combined = combined.filter((r) => r.type === "Request");
      if (filter.category === "Materials")
        combined = combined.filter((r) => r.type === "Inventory" || r.type === "Transaction");
    }
    if (filter.role !== "All") {
      const fr = filter.role.toLowerCase();
      combined = combined.filter((r) => {
        if (fr === "storekeeper") return r.type === "Inventory" || r.type === "Transaction";
        if (["worker", "engineer", "pm"].includes(fr)) return r.type === "Request";
        return true;
      });
    }
    if (!["admin", "storekeeper"].includes(userRole)) combined = combined.filter((r) => r.type === "Request");
    combined.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return combined;
  }, [selected, filter, userRole]);

  const totalPages = Math.max(1, Math.ceil(rawRows.length / pageSize));
  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [totalPages, page]);

  const visibleRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return rawRows.slice(start, start + pageSize);
  }, [rawRows, page]);

  const openDetailModal = useCallback(
    (title, rows) => {
      setModalTitle(title);
      setModalRows(rows); // rows are already formatted by specific formatters
      setModalOpen(true);
    },
    []
  );

  const closeModal = () => {
    setModalOpen(false);
    setModalRows([]);
    setModalTitle("");
  };

  const handleLowStockBarClick = useCallback(
    (data) => {
      const project = data?.payload?.project;
      if (project) {
        const stockItems = selected?.stock?.filter((s) => (s.projectId?.name || s.projectId) === project);
        openDetailModal(
          `Low Stock — ${project}`,
          formatLowStockForModal(stockItems)
        );
      }
    },
    [openDetailModal, selected, formatLowStockForModal]
  );

  const handleIssuedDotClick = useCallback(
    (data) => {
      const project = data?.payload?.project;
      if (project) {
        const transactions = selected?.transactions?.filter((t) => (t.projectId?.name || t.projectId) === project);
        openDetailModal(
          `Issued Materials — ${project}`,
          formatTransactionsForModal(transactions)
        );
      }
    },
    [openDetailModal, selected, formatTransactionsForModal]
  );

  const handlePieClick = useCallback(
    (entry) => {
      const name = entry?.name ?? entry?.payload?.name;
      if (name) {
        const key = name.toLowerCase() === "approved" ? "approved" : "rejected";
        const requests = selected?.requests?.filter((r) => r.status === key);
        openDetailModal(
          `${name} Requests`,
          formatRequestsForModal(requests)
        );
      }
    },
    [openDetailModal, selected, formatRequestsForModal]
  );

  const handleRowClick = (row) => {
    openDetailModal(
      `${row.type} Details`,
      formatDetailRowForModal(row)
    );
  };

  if (loading && !selectedCompanyId) {
    return <div className={styles.container}>Loading...</div>;
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>📊 Reports</h1>
      </div>

      {/* Info boxes for guidance */}
      {["platform_admin", "admin"].includes(userRole) && !selectedCompanyId && (
        <div className={styles.infoBox}>
          <p>💡 Please select a company to view reports.</p>
        </div>
      )}
      {selectedCompanyId && !selectedProject && projects.length > 0 && (
        <div className={styles.infoBox}>
          <p>💡 Select a specific project or view "All Projects" reports.</p>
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
      {selectedCompanyId && (
        <div className={styles.selectorGroup}>
          <label>Select Project:</label>
          <select 
            value={selectedProject} 
            onChange={(e) => setSelectedProject(e.target.value)}
            className={styles.input}
          >
            <option value="All">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Date range controls (shown after company is selected) */}
      {selectedCompanyId && (
        <div className={styles.controls}>
          <select 
            value={filter.range} 
            onChange={(e) => {
              setFilter({ ...filter, range: e.target.value });
              if (e.target.value !== "Custom") {
                setDateRange({ start: "", end: "" });
              }
            }}
            className={styles.input}
          >
            <option value="Daily">Today</option>
            <option value="Weekly">This Week</option>
            <option value="Custom">Custom Date Range</option>
          </select>

          {filter.range === "Custom" && (
            <div className={styles.dateRangeWrapper}>
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                className={styles.dateInput}
              />
              <span>to</span>
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                className={styles.dateInput}
              />
              <button onClick={fetchCustomReports} className={styles.fetchBtn}>
                Fetch Reports
              </button>
            </div>
          )}
        </div>
      )}

      {/* Show loading or error states */}
      {loading && selectedCompanyId && (
        <div className={styles.loading}>Loading reports...</div>
      )}
      {error && <div className={styles.error}>{error}</div>}

      {/* Only show charts and table if company is selected and not loading */}
      {!selectedCompanyId && (
        <div className={styles.emptyState}>
          <p>Select a company to view reports</p>
        </div>
      )}

      {/* Charts - only show if company selected and data available */}
      {selectedCompanyId && selected && !loading && (
      <section className={styles.charts}>
        <div className={styles.chartCard}>
          <h4>Low-stock per Project</h4>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={lowStockData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="project" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="quantity" onClick={handleLowStockBarClick}>
                {lowStockData.map((entry, idx) => (
                  <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className={styles.chartCard}>
          <h4>Issued Materials per Project</h4>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={issuedMaterialsData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="project" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="issued"
                stroke="#2196f3"
                strokeWidth={2}
                activeDot={{ onClick: handleIssuedDotClick }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className={styles.chartCard}>
          <h4>Request Approvals</h4>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={approvalData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label
                onClick={handlePieClick}
              >
                {approvalData.map((entry, idx) => (
                  <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </section>
      )}

      {/* Table - only show if company selected and data available */}
      {selectedCompanyId && selected && !loading && (
      <div className={styles.tableWrapper}>
        <h2>Detailed Reports</h2>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Type</th>
              <th>Project</th>
              <th>Summary</th>
              <th>Status / Quantity</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan="5">No records</td>
              </tr>
            ) : (
              visibleRows.map((r) => (
                <tr key={r.id} onClick={() => handleRowClick(r)} className={styles.row}>
                  <td>{r.type}</td>
                  <td>{r.project}</td>
                  <td>{r.summary || "-"}</td>
                  <td>
                    {r.type === "Request" 
                      ? <span className={styles.badge}>{r.status}</span>
                      : r.type === "Transaction"
                      ? `${r.txType?.toUpperCase()} (${r.quantity})`
                      : `${r.quantity} / ${r.minLevel}`
                    }
                  </td>
                  <td>{r.date || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <div className={styles.pagination}>
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
            Prev
          </button>
          <span>
            {page} / {totalPages}
          </span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
            Next
          </button>
        </div>
      </div>
      )}

      <ReportDetailModal open={modalOpen} title={modalTitle} rows={modalRows} onClose={closeModal} />
    </div>
  );
}
