import { PageHeader } from '../components/Badges';
import DirectoryPage from './DirectoryPage';
import SlaPage from './SlaPage';

export default function AgentsPage() {
  return (
    <div>
      <PageHeader title="Team & SLA" subtitle="Who’s on the desk, and how long each kind of ticket gets." />
      <DirectoryPage embedded />
      <div className="mt-8">
        <SlaPage embedded />
      </div>
    </div>
  );
}
