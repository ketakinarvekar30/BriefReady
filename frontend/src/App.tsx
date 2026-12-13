import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import AuthPage from "./AuthPage";
import Dashboard from "./Dashboard";
import LandingPage from "./LandingPage";
import ClientReviewPage from "./ClientReviewPage";
import { AuthProvider } from "./auth/AuthProvider";
import { useAuth } from "./auth/AuthContext";
import "./App.css";

function ProtectedDashboard() {
  const { configured, loading, user } = useAuth();
  const location = useLocation();

  if (!configured) return <Navigate to="/login?auth=setup" replace />;
  if (loading) return <main className="auth-loading" role="status">Restoring your secure session…</main>;
  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }

  return <Dashboard key={user.id} />;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage key="login" />} />
          <Route path="/signup" element={<AuthPage key="signup" />} />
          <Route path="/review/:token" element={<ClientReviewPage />} />
          <Route path="/dashboard/*" element={<ProtectedDashboard />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
