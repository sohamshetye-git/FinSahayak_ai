import { AccountGate } from './features/journeys/Account';
import { AssistantPage } from './features/journeys/AssistantPage';
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { LandingPage } from './pages/LandingPage';
import { JourneyLayout } from './features/journeys/components';
import { Overview, NewJourney, EvidenceIndex } from './features/journeys/Overview';
import { CaseRoute } from './features/journeys/CaseWorkspace';
import { EvidenceMatcher } from './features/journeys/EvidenceMatcher';
import { CopilotPage } from './pages/CopilotPage';
import { PathwaysPage } from './pages/PathwaysPage';
import { JourneyWorkspacePage } from './pages/JourneyWorkspacePage';
import { SimulatorPage } from './pages/SimulatorPage';
import { ArtifactsPage } from './pages/ArtifactsPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { LoginPage } from './pages/LoginPage';
import { IncidentRecoveryPage } from './pages/IncidentRecoveryPage';
import { DashboardPage } from './pages/DashboardPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Landing Page as default root / */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/landing" element={<LandingPage />} />

        {/* Primary FinSahayak App & Dashboard */}
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/incidents" element={<IncidentRecoveryPage />} />
          <Route path="/copilot" element={<CopilotPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/evidence-matcher" element={<EvidenceMatcher />} />
          <Route path="/cases/:caseId/:view?" element={<div className="fs-embedded"><CaseRoute /></div>} />
          <Route path="/pathways/:goalId" element={<PathwaysPage />} />
          <Route path="/journeys/:journeyId" element={<JourneyWorkspacePage />} />
          <Route path="/simulator" element={<SimulatorPage />} />
          <Route path="/artifacts" element={<ArtifactsPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
        </Route>

        {/* Extended Case Workspace (Optional) */}
        <Route element={<AccountGate />}>
          <Route element={<JourneyLayout />}>
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/workspace/overview" element={<Overview />} />
            <Route path="/new-journey" element={<NewJourney />} />
            <Route path="/evidence" element={<EvidenceIndex />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
