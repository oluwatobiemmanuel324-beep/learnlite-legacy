import { Navigate } from 'react-router-dom';

export default function RoleGuard({ allowed, user, children }) {
  if (!user || !allowed.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
}
