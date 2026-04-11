/**
 * Root component.
 *
 * Starts the WebSocket connection and dispatches to one of three views
 * (dashboard / project / diagram) based on the Zustand store.
 */

import type { ReactElement } from 'react';
import { useWebSocket } from './hooks/useWebSocket.js';
import { useStore } from './state/store.js';
import { Dashboard } from './components/Dashboard.js';
import { ProjectView } from './components/ProjectView.js';
import { DiagramCanvas } from './components/DiagramCanvas.js';
import { Breadcrumb } from './components/Breadcrumb.js';

export function App(): ReactElement {
  useWebSocket();
  const view = useStore((state) => state.view);

  return (
    <div className="pulse-app">
      <Breadcrumb />
      {view.name === 'dashboard' && <Dashboard />}
      {view.name === 'project' && <ProjectView projectId={view.projectId} />}
      {view.name === 'diagram' && (
        <DiagramCanvas projectId={view.projectId} diagramId={view.diagramId} />
      )}
    </div>
  );
}
