import { Navigate } from 'react-router-dom';

const PrivateRoute = ({ children, allowedRoles }) => {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');

  if (!token) return <Navigate to="/login" replace />;

  if (!allowedRoles.includes(role)) {
    // redirect users to their correct default landing page
    switch (role) {
      case 'platform_admin':
        return <Navigate to="/companies" replace />;
      case 'company_admin':
        return <Navigate to="/dashboard" replace />;
      default:
        return <Navigate to="/requests" replace />;
    }
  }

  return children;
};

export default PrivateRoute;
