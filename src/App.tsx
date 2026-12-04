import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ENV_CONFIG } from './config/env';
import { Dashboard } from './pages/Dashboard';
import { WorkspaceStudio } from './pages/WorkspaceStudio';
import { projectService } from './services/projectService';
import type { StudioMode } from './types/studio';

function ModuleEntryRedirect({ studio }: { studio: StudioMode }) {
  const [targetPath, setTargetPath] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    projectService
      .getProjects()
      .then((projects) => {
        if (!active) return;
        const preferredTemplate =
          studio === 'presentations' ? 'presentation' : 'ui-wireframe';
        const match =
          projects.find((p) => p.template === preferredTemplate) ?? projects[0];
        const fallbackId =
          studio === 'presentations'
            ? 'proj-architecture-deck'
            : 'proj-mobile-banking';
        setTargetPath(
          `/workspace/${match?.id ?? fallbackId}?studio=${studio}`,
        );
      })
      .catch(() => {
        if (!active) return;
        const fallbackId =
          studio === 'presentations'
            ? 'proj-architecture-deck'
            : 'proj-mobile-banking';
        setTargetPath(`/workspace/${fallbackId}?studio=${studio}`);
      });

    return () => {
      active = false;
    };
  }, [studio]);

  if (!targetPath) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0B0C10] text-[#9CA3B8]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
        <span className="text-xs">
          Launching {studio === 'presentations' ? 'Presentation' : 'UI Design'} Studio...
        </span>
      </div>
    );
  }

  return <Navigate to={targetPath} replace />;
}

export function App() {
  const rootElement =
    ENV_CONFIG.STUDIO_MODULE === 'design' ? (
      <ModuleEntryRedirect studio="design" />
    ) : ENV_CONFIG.STUDIO_MODULE === 'presentations' ? (
      <ModuleEntryRedirect studio="presentations" />
    ) : (
      <Dashboard />
    );

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={rootElement} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/workspace/:projectId" element={<WorkspaceStudio />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
