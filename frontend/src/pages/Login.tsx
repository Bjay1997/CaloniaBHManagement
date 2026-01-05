import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../styles/login.css";

// Import the logo
import sidebarlogo from "../assets/transparent.png";

export default function Login() {
     const [username, setUsername] = useState("");
     const [password, setPassword] = useState("");

     const auth = useAuth();
     const navigate = useNavigate();
     const location = useLocation();

     const from = (location.state as any)?.from?.pathname || "/";

     async function handleSubmit(e: React.FormEvent) {
          e.preventDefault();

          const result = await auth.login(username, password);

          if (!result.success) {
               alert(result.message);
               return;
          }

          // Role-based redirect
          if (result.role === "Owner") {
               navigate("/clientlayout", { replace: true });
          } else {
               navigate("/tenantlayout", { replace: true });
          }
     }

     return (
          <div className="login-page">
               <div className="login-card">
                    {/* Logo section - using your actual logo */}
                    <div className="logo-section">
                         <img src={sidebarlogo} alt="Company Logo" className="client-logo" />
                    </div>

                    <h1 className="login-title">Welcome Back!</h1>
                    <p className="login-subtitle">Please login to your account.</p>

                    <form className="login-form" onSubmit={handleSubmit}>
                         <div className="input-group">
                              <label>Username</label>
                              <input
                                   type="text"
                                   value={username}
                                   onChange={(e) => setUsername(e.target.value)}
                                   placeholder="Enter username"
                              />
                         </div>

                         <div className="input-group">
                              <label>Password</label>
                              <input
                                   type="password"
                                   value={password}
                                   onChange={(e) => setPassword(e.target.value)}
                                   placeholder="Enter password"
                              />
                         </div>

                         <button type="submit" className="login-btn">Login</button>

                    </form>

               </div>
          </div>
     );
}