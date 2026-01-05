import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function RequireAuth({ children }: { children: React.JSX.Element }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Wait for user loading before rendering
  if (loading) return null; // or a spinner/placeholder

  if (!user) {
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  return children;
}
