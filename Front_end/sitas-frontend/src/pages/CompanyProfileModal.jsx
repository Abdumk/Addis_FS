// src/components/CompanyProfileModal.jsx
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import styles from './CompanyProfileModal.module.css';

const API_URL = import.meta.env.VITE_API_URL;

export default function CompanyProfileModal({ company, onClose, onAdminUpdated }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const token = localStorage.getItem('token');

  // Fetch admin for this company
  const fetchAdmin = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // Find admin user for this company
      const adminUser = res.data.find(
        u => u.role === 'company_admin' && String(u.company?._id || u.company) === String(company._id)
      );

      setAdmin(adminUser || null);

      if (adminUser) {
        setForm({
          name: adminUser.name || '',
          email: adminUser.email || '',
          password: '', // don't autofill password
        });
      }
    } catch (err) {
      console.error('Failed to fetch admin:', err);
      alert(err.response?.data?.msg || 'Failed to load admin info');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmin();
  }, [company._id]);

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.password) {
      alert('All fields are required to create admin');
      return;
    }

    try {
      const res = await axios.post(`${API_URL}/companies/${company._id}/users`, {
        ...form,
        role: 'company_admin',
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });

      alert('Admin created successfully');
      if (onAdminUpdated) onAdminUpdated();
      onClose();
    } catch (err) {
      alert(err.response?.data?.msg || 'Failed to create admin');
    }
  };

  const handleUpdateAdmin = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email) {
      alert('Name and email are required');
      return;
    }

    try {
      const payload = { name: form.name, email: form.email };
      if (form.password) payload.password = form.password;

      await axios.put(`${API_URL}/users/${admin._id}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      alert('Admin updated successfully');
      if (onAdminUpdated) onAdminUpdated();
      setIsEditing(false);
      fetchAdmin(); // Refresh admin data
    } catch (err) {
      alert(err.response?.data?.msg || 'Failed to update admin');
    }
  };

  const startEditing = () => {
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    // Reset form to current admin values
    if (admin) {
      setForm({
        name: admin.name || '',
        email: admin.email || '',
        password: '',
      });
    }
  };
const handleDeleteAdmin = async () => {
  if (!admin) return;
  if (!window.confirm(`Are you sure you want to delete admin "${admin.name}"? This cannot be undone.`)) return;

  try {
    await axios.delete(`${API_URL}/users/${admin._id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    alert('Admin deleted successfully');
    if (onAdminUpdated) onAdminUpdated(); // Refresh company list or admin info
    onClose(); // Close modal
  } catch (err) {
    alert(err.response?.data?.msg || 'Failed to delete admin');
    console.error(err);
  }
};

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <div className={styles.header}>
          <h2>{admin ? 'Edit Company Admin' : 'Assign Company Admin'} for {company.name}</h2>
          <button onClick={onClose} className={styles.closeBtn}>✖</button>
        </div>

        {loading ? (
          <p className={styles.loading}>Loading admin info...</p>
        ) : admin ? (
          <div>
            {isEditing ? (
              <form onSubmit={handleUpdateAdmin} className={styles.form}>
                <input
                  type="text"
                  placeholder="Admin Name"
                  value={form.name}
                  onChange={e => setForm({...form, name: e.target.value})}
                  required
                  className={styles.input}
                />
                <input
                  type="email"
                  placeholder="Admin Email"
                  value={form.email}
                  onChange={e => setForm({...form, email: e.target.value})}
                  required
                  className={styles.input}
                />
                <input
                  type="password"
                  placeholder="New Password (optional)"
                  value={form.password}
                  onChange={e => setForm({...form, password: e.target.value})}
                  className={styles.input}
                />
                <div className={styles.buttonGroup}>
                  <button type="submit" className={styles.primaryButton}>
                    Save Changes
                  </button>
                  <button type="button" onClick={cancelEditing} className={styles.secondaryButton}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className={styles.adminInfo}>
                <h3>Current Admin</h3>
                <p><strong>Name:</strong> {admin.name}</p>
                <p><strong>Email:</strong> {admin.email}</p>
                <p><strong>Role:</strong> {admin.role}</p>
                <button onClick={startEditing} className={styles.editButton}>
                  ✏️ Edit Admin Info
                </button>
                <button onClick={handleDeleteAdmin} className={styles.deleteButton}>
  🗑️ Delete Admin
</button>

              </div>
            )}
          </div>
        ) : (
          <div>
            <p>No admin assigned. Create one below:</p>
            <form onSubmit={handleCreateAdmin} className={styles.form}>
              <input
                type="text"
                placeholder="Admin Name"
                value={form.name}
                onChange={e => setForm({...form, name: e.target.value})}
                required
                className={styles.input}
              />
              <input
                type="email"
                placeholder="Admin Email"
                value={form.email}
                onChange={e => setForm({...form, email: e.target.value})}
                required
                className={styles.input}
              />
              <input
                type="password"
                placeholder="Password"
                value={form.password}
                onChange={e => setForm({...form, password: e.target.value})}
                required
                className={styles.input}
              />
              <button type="submit" className={styles.createBtn}>
                Create Admin
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}