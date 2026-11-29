import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { CopilotPage } from './pages/CopilotPage';
import { PathwaysPage } from './pages/PathwaysPage';
import { JourneyWorkspacePage } from './pages/JourneyWorkspacePage';
import { SimulatorPage } from './pages/SimulatorPage';
import { ArtifactsPage } from './pages/ArtifactsPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { RequirementEvidencePage } from './pages/RequirementEvidencePage';
import { LoginPage } from './pages/LoginPage';
import { IncidentRecoveryPage } from './pages/IncidentRecoveryPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Landing & Login Pages without sidebar */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/landing" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />

        {/* Core application routes with layout */}
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/incidents" element={<IncidentRecoveryPage />} />
          <Route path="/copilot" element={<CopilotPage />} />
          <Route path="/evidence-matcher" element={<RequirementEvidencePage />} />
          <Route path="/pathways/:goalId" element={<PathwaysPage />} />
          <Route path="/journeys/:journeyId" element={<JourneyWorkspacePage />} />
          <Route path="/simulator" element={<SimulatorPage />} />
          <Route path="/artifacts" element={<ArtifactsPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
