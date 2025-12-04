import React, { useState, useEffect } from 'react';
import axios from 'axios';
import styles from './CompaniesPage.module.css';
import CompanyProfileModal from './CompanyProfileModal';

const API_URL = import.meta.env.VITE_API_URL;

export default function CompaniesPage() {
  const [companies, setCompanies] = useState([]);
  const [newCompany, setNewCompany] = useState({ name: '', address: '', phone: '', email: '' });
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', address: '', phone: '', email: '' });
  const [loading, setLoading] = useState(true);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [feedback, setFeedback] = useState({ message: '', type: '' }); // success/error/info

  const token = localStorage.getItem('token');

  // Fetch companies on load
  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/companies`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCompanies(res.data);
      setFeedback({ message: '', type: '' });
    } catch (err) {
      console.error(err);
      setFeedback({ message: 'Failed to load companies', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  // Add new company
  const handleAddCompany = async (e) => {
    e.preventDefault();
    if (!newCompany.name.trim()) {
      setFeedback({ message: 'Company name is required', type: 'error' });
      return;
    }

    try {
      const res = await axios.post(`${API_URL}/companies`, newCompany, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCompanies((prev) => [...prev, res.data]);
      setNewCompany({ name: '', address: '', phone: '', email: '' });
      setFeedback({ message: 'Company created successfully', type: 'success' });
    } catch (err) {
      setFeedback({
        message: err.response?.data?.msg || 'Error adding company',
        type: 'error',
      });
    }
  };

  // Delete company
const handleDeleteCompany = async (id, name) => {
  if (!window.confirm(`Are you sure you want to delete "${name}"? This cannot be undone.`)) return;

  try {
    const res = await axios.delete(`${API_URL}/companies/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    
    setCompanies((prev) => prev.filter((c) => c._id !== id));
    setFeedback({ 
      message: res.data.msg || 'Company deleted successfully', 
      type: 'success' 
    });
  } catch (err) {
    setFeedback({
      message: err.response?.data?.msg || 'Error deleting company',
      type: 'error',
    });
  }
};
  // Edit company
  const handleEditCompany = (company) => {
    setSelectedCompany(company);
    setEditForm({
      name: company.name || '',
      address: company.address || '',
      phone: company.phone || '',
      email: company.email || '',
    });
    setIsEditing(true);
  };

  const handleUpdateCompany = async (e) => {
    e.preventDefault();
    if (!editForm.name.trim()) {
      setFeedback({ message: 'Company name is required', type: 'error' });
      return;
    }

    try {
      const res = await axios.put(`${API_URL}/companies/${selectedCompany._id}`, editForm, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCompanies((prev) =>
        prev.map((c) => (c._id === selectedCompany._id ? res.data : c))
      );
      setIsEditing(false);
      setSelectedCompany(null);
      setFeedback({ message: 'Company updated successfully', type: 'success' });
    } catch (err) {
      setFeedback({
        message: err.response?.data?.msg || 'Error updating company',
        type: 'error',
      });
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setSelectedCompany(null);
    setEditForm({ name: '', address: '', phone: '', email: '' });
  };

  // View or register admin
  const handleViewAdmin = (company) => {
    setSelectedCompany(company);
    setShowAdminModal(true);
  };

  const handleCloseModal = () => {
    setShowAdminModal(false);
    setSelectedCompany(null);
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Companies</h1>
        {feedback.message && (
          <div className={`${styles.feedback} ${styles[feedback.type]}`}>
            {feedback.message}
          </div>
        )}
      </div>

      {/* Add New Company Form */}
      <div className={styles.card}>
        <h2>Add New Company</h2>
        <form onSubmit={handleAddCompany} className={styles.form}>
          <input
            type="text"
            placeholder="Company Name *"
            value={newCompany.name}
            onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
            required
            className={styles.input}
          />
          <input
            type="text"
            placeholder="Address"
            value={newCompany.address}
            onChange={(e) => setNewCompany({ ...newCompany, address: e.target.value })}
            className={styles.input}
          />
          <input
            type="tel"
            placeholder="Phone"
            value={newCompany.phone}
            onChange={(e) => setNewCompany({ ...newCompany, phone: e.target.value })}
            className={styles.input}
          />
          <input
            type="email"
            placeholder="Email"
            value={newCompany.email}
            onChange={(e) => setNewCompany({ ...newCompany, email: e.target.value })}
            className={styles.input}
          />
          <button type="submit" className={styles.primaryButton}>
            Create Company
          </button>
        </form>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className={styles.loading}>Loading companies...</div>
      ) : (
        <>
          <h2 className={styles.sectionTitle}>Existing Companies</h2>
          {companies.length === 0 ? (
            <p className={styles.emptyState}>No companies found. Create one above.</p>
          ) : (
            <div className={styles.companiesGrid}>
              {companies.map((company) => (
                <div key={company._id} className={styles.companyCard}>
                  <div className={styles.companyHeader}>
                    <h3>{company.name}</h3>
                    <div className={styles.companyActions}>
                      <button
                        onClick={() => handleViewAdmin(company)}
                        className={styles.viewButton}
                        title="View / Register Admin"
                      >
                        👤 Admin
                      </button>
                      <button
                        onClick={() => handleEditCompany(company)}
                        className={styles.editButton}
                        title="Edit Company"
                      >
                        ✏️ Edit
                      </button>
                      <button
                        onClick={() => handleDeleteCompany(company._id, company.name)}
                        className={styles.deleteButton}
                        title="Delete Company"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </div>
                  <div className={styles.companyDetails}>
                    {company.address && <p>📍 {company.address}</p>}
                    {company.phone && <p>📞 {company.phone}</p>}
                    {company.email && <p>✉️ {company.email}</p>}
                    <p>📅 Created: {new Date(company.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Edit Modal */}
      {isEditing && selectedCompany && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3>Edit Company: {selectedCompany.name}</h3>
              <button onClick={handleCancelEdit} className={styles.closeButton}>
                ✖
              </button>
            </div>
            <form onSubmit={handleUpdateCompany} className={styles.form}>
              <input
                type="text"
                placeholder="Company Name *"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                required
                className={styles.input}
              />
              <input
                type="text"
                placeholder="Address"
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                className={styles.input}
              />
              <input
                type="tel"
                placeholder="Phone"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                className={styles.input}
              />
              <input
                type="email"
                placeholder="Email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                className={styles.input}
              />
              <div className={styles.modalActions}>
                <button type="submit" className={styles.primaryButton}>
                  Save Changes
                </button>
                <button type="button" onClick={handleCancelEdit} className={styles.secondaryButton}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Profile Modal */}
      {showAdminModal && selectedCompany && (
        <CompanyProfileModal
          company={selectedCompany}
          onClose={handleCloseModal}
          onAdminUpdated={() => fetchCompanies()} // Optional: refresh if admin created
        />
      )}
    </div>
  );
}