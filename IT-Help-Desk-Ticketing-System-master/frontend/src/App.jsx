import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { AgentRoute, ProtectedRoute } from './components/ProtectedRoute';
import AgentsPage from './pages/AgentsPage';
import AssetsPage from './pages/AssetsPage';
import DashboardPage from './pages/DashboardPage';
import DirectoryPage from './pages/DirectoryPage';
import LoginPage from './pages/LoginPage';
import NewTicketPage from './pages/NewTicketPage';
import RegisterPage from './pages/RegisterPage';
import SlaPage from './pages/SlaPage';
import TicketDetailPage from './pages/TicketDetailPage';
import TicketsPage from './pages/TicketsPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/tickets" element={<TicketsPage />} />
          <Route path="/tickets/new" element={<NewTicketPage />} />
          <Route path="/tickets/:id" element={<TicketDetailPage />} />
          <Route path="/assets" element={<AssetsPage />} />
          <Route element={<AgentRoute />}>
            <Route path="/agents" element={<AgentsPage />} />
            <Route path="/sla" element={<SlaPage />} />
            <Route path="/directory" element={<DirectoryPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
