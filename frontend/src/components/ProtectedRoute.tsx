import React from "react";
import { Navigate } from "react-router-dom";

type ProtectedRouteProps = {
  children: React.JSX.Element;
  allowedRoles: string[];
  userRole: string | null;
};

export default function ProtectedRoute({ children, allowedRoles, userRole }: ProtectedRouteProps) {
  if (!userRole) {
    // Not logged in
    return <Navigate to="/" replace />;
  }
  if (!allowedRoles.includes(userRole)) {
    // Logged in but wrong role
    return <Navigate to="/unauthorized" replace />;
  }
  return children;
}
