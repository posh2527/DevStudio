import { Loader2 } from 'lucide-react';
import { type ReactNode } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CollaborationTest } from './pages/CollaborationTest';
import { Dashboard } from './pages/Dashboard';
import { LoginPage } from './pages/LoginPage';
import { WorkspacePlaceholder } from './pages/WorkspacePlaceholder';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0C10] text-xs text-[#9CA3B8]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
        Restoring session...
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <RequireAuth>
                <Dashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/workspace/:projectId"
            element={
              <RequireAuth>
                <WorkspacePlaceholder />
              </RequireAuth>
            }
          />
          <Route
            path="/dev/collaboration-test"
            element={<CollaborationTest />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
