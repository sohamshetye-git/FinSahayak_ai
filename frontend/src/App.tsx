import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { EvidenceMatcher } from './features/journeys/EvidenceMatcher';
import { CaseRoute } from './features/journeys/CaseWorkspace';
import { CopilotPage } from './pages/CopilotPage';
import { PathwaysPage } from './pages/PathwaysPage';
import { JourneyWorkspacePage } from './pages/JourneyWorkspacePage';
import { SimulatorPage } from './pages/SimulatorPage';
import { ArtifactsPage } from './pages/ArtifactsPage';
import { DocumentsPage } from './pages/DocumentsPage';
export function App() {
  return <BrowserRouter><Routes>
    <Route path="/" element={<Navigate to="/dashboard" replace />} />
    <Route element={<Layout />}>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/copilot" element={<CopilotPage />} />
      <Route path="/evidence-matcher" element={<EvidenceMatcher />} />
      <Route path="/cases/:caseId/:view?" element={<div className="fs-embedded"><CaseRoute /></div>} />
      <Route path="/pathways/:goalId" element={<PathwaysPage />} />
      <Route path="/journeys/:journeyId" element={<JourneyWorkspacePage />} />
      <Route path="/simulator" element={<SimulatorPage />} />
      <Route path="/artifacts" element={<ArtifactsPage />} />
      <Route path="/documents" element={<DocumentsPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/dashboard" replace />} />
  </Routes></BrowserRouter>;
}

export default App;
