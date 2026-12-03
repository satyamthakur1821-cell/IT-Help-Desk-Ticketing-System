import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { SlaRing } from './Badges';

export function ProtectedRoute() {
  const { user, ready } = useAuth();
  if (!ready) return <FullScreenStatus label="Checking your session" />;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export function AgentRoute() {
  const { user } = useAuth();
  if (user?.role !== 'agent') return <Navigate to="/" replace />;
  return <Outlet />;
}

export function FullScreenStatus({ label }) {
  return (
    <div className="grid min-h-screen place-items-center bg-mist text-ink">
      <div className="flex items-center gap-3 text-sm font-medium text-muted">
        <span className="animate-spin">
          <SlaRing elapsed={1} limit={3} size={22} stroke={3} label={false} />
        </span>
        {label}
      </div>
    </div>
  );
}
