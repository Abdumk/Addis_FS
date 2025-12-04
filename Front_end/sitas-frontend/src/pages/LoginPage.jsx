import { useState } from 'react';
import axios from 'axios';
import styles from "./AuthPage.module.css";
import { useNavigate, NavLink } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL;

export default function LoginPage() {
  const [form,setForm] = useState({email:'',password:''});
  const [loading,setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = e => setForm({...form,[e.target.name]:e.target.value});

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    try{
      const res = await axios.post(`${API_URL}/auth/login`,form);
      const { token, user } = res.data;

      localStorage.setItem('token', token);
      localStorage.setItem('role', user.role);
      localStorage.setItem('userName', user.name);
      // Save companyId if company_admin
      if(user.role === 'company_admin') localStorage.setItem('companyId', user.companyId || '');

      if(user.role === 'admin') navigate('/dashboard');
      else if(user.role === 'storekeeper') navigate('/materials');
      else navigate('/requests');
    } catch(err){
      alert(err.response?.data?.msg||'Login failed');
    } finally{
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <h1>Login</h1>
      <form onSubmit={handleSubmit} className={styles.form}>
        <input type="email" name="email" placeholder="Email" value={form.email} onChange={handleChange} required />
        <input type="password" name="password" placeholder="Password" value={form.password} onChange={handleChange} required />
        <button type="submit" disabled={loading}>{loading?'Logging in...':'Login'}</button>
      </form>
      <p>Don't have an account? <NavLink to="/signup">Sign Up</NavLink></p>
    </div>
  );
}
