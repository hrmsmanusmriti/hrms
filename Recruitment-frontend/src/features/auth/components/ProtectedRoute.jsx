
import { Navigate, Outlet } from "react-router-dom";
import { useSelector } from "react-redux";


function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, user } = useSelector(
    (state) => state.auth
  );

  // 1. Check authentication
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // 2. Check user role
  if (!user?.roleCode) {
    return <Navigate to="/login" replace />;
  }

  // 3. Check role permissions
  if (
    allowedRoles &&
    !allowedRoles.includes(user.roleCode)
  ) {
    const dashboardPath = getDashboardPath(user.roleCode);

    return (
      <Navigate
        to={dashboardPath || "/unauthorized"}
        replace
      />
    );
  }

  // 4. Allow authorized access
  return <Outlet />;
}

export default ProtectedRoute;
