import { Navigate, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';

// Authorization guard — only admits users whose role is in the `roles` array.
// Complements RequireAuth (authentication) with role-based authorization.
const RequireRole = ({ roles = [] }) => {
  const role = useSelector((state) => state.auth.role);
  if (!role || !roles.includes(role)) {
    return <Navigate to="/patients" replace />;
  }
  return <Outlet />;
};

export default RequireRole;
