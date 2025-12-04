import React, { useEffect, useState } from "react";
import axios from "axios";
import styles from "./Dashboard.module.css";

const API_URL = import.meta.env.VITE_API_URL;

export default function Dashboard() {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  const [companies, setCompanies] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [search, setSearch] = useState("");
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ---------- INITIAL LOAD ----------
  useEffect(() => {
    if (!token) {
      window.location.href = "/login";
      return;
    }

    if (role === "platform_admin" || role === "admin") {
      fetchCompanies();
    } else {
      fetchCompanyAndProjects();
    }
  }, []);

  // ---------- FETCH FUNCTIONS ----------
  const fetchCompanies = async () => {
    try {
      const res = await axios.get(`${API_URL}/companies`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCompanies(res.data || []);
    } catch (err) {
      console.error("fetchCompanies err:", err);
      setError("Failed to fetch companies.");
    } finally {
      setLoading(false);
    }
  };

  const fetchCompanyAndProjects = async (companyIdParam) => {
    setLoading(true);
    try {
      let companyId = companyIdParam;

      if (!companyId && role === "company_admin") {
        const res = await axios.get(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        companyId = res.data.company?._id || res.data.company;
      }

      setSelectedCompanyId(companyId);

      if (companyId) {
        await fetchProjects(companyId);
        await fetchInventory(companyId);
      }
    } catch (err) {
      console.error("fetchCompanyAndProjects err:", err);
      setError("Failed to load company data.");
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async (companyId) => {
    try {
      const res = await axios.get(`${API_URL}/projects?companyId=${companyId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setProjects(res.data || []);
    } catch (err) {
      console.error("fetchProjects err:", err);
    }
  };

  const fetchInventory = async (companyId, projectId = null) => {
    try {
      let url = `${API_URL}/inventory?companyId=${companyId}`;
      if (projectId) url += `&projectId=${projectId}`;
      const res = await axios.get(url, { headers: { Authorization: `Bearer ${token}` } });
      setInventory(res.data || []);
    } catch (err) {
      console.error("fetchInventory err:", err);
      setError("Failed to fetch inventory.");
    }
  };

  // ---------- HANDLERS ----------
  const handleCompanySelect = async (e) => {
    const companyId = e.target.value || null;
    setSelectedCompanyId(companyId);
    setProjects([]);
    setInventory([]);
    if (companyId) {
      await fetchProjects(companyId);
      await fetchInventory(companyId);
    }
  };

  const filteredInventory = inventory.filter((item) => {
    const materialName = item.materialId?.name?.toLowerCase() || "";
    const materialBrand = item.materialId?.brand?.toLowerCase() || "";
    const materialType = item.materialId?.type?.toLowerCase() || "";
    const projectName = item.projectId?.name?.toLowerCase() || "";

    const matchSearch =
      materialName.includes(search.toLowerCase()) ||
      materialBrand.includes(search.toLowerCase()) ||
      materialType.includes(search.toLowerCase()) ||
      projectName.includes(search.toLowerCase());

    const matchLowStock = filterLowStock ? item.quantity < item.minLevel : true;

    return matchSearch && matchLowStock;
  });

  // ---------- RENDER ----------
  if (loading) return <p>Loading...</p>;
  if (error) return <p className={styles.error}>{error}</p>;

  return (
    <div className={styles.container}>
      <h1>
        Inventory Dashboard{" "}
        {role === "platform_admin" && selectedCompanyId &&
          `– ${companies.find((c) => c._id === selectedCompanyId)?.name}`}
      </h1>

      {/* Company Dropdown always visible for platform/admin */}
      {(role === "platform_admin" || role === "admin") && (
        <div className={styles.dropdownWrapper}>
          <label>Select Company:</label>
          <select value={selectedCompanyId || ""} onChange={handleCompanySelect}>
            <option value="">-- Choose Company --</option>
            {companies.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Search & Filter */}
      <div className={styles.controls}>
        <input
          type="text"
          placeholder="Search materials/projects..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label>
          <input
            type="checkbox"
            checked={filterLowStock}
            onChange={(e) => setFilterLowStock(e.target.checked)}
          />
          Show Low Stock Only
        </label>
      </div>

      {/* Inventory Table */}
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Material</th>
            <th>Project</th>
            <th>Quantity</th>
            <th>Min Level</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {filteredInventory.map((item) => {
            const isLow = item.quantity < item.minLevel;
            return (
              <tr key={item._id}>
                <td>{item.materialId?.name || "Unknown"}</td>
                <td>{item.projectId?.name || "Unknown"}</td>
                <td>{item.quantity}</td>
                <td>{item.minLevel}</td>
                <td style={{ color: isLow ? "red" : "green" }}>
                  {isLow ? "Low Stock" : "OK"}
                </td>
              </tr>
            );
          })}
          {filteredInventory.length === 0 && (
            <tr>
              <td colSpan="5" style={{ textAlign: "center" }}>
                No inventory found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
