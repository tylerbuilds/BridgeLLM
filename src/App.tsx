import { useEffect } from 'react';
import { AssistantWindow } from './components/AssistantWindow';
import { useAssistantStore } from './stores/assistant';
import { listen } from '@tauri-apps/api/event';
import './index.css';

function App() {
  const { setView, addConnector, connectors } = useAssistantStore();

  // Listen for navigation events from Rust (system tray)
  useEffect(() => {
    const unlisten = listen<string>('navigate', (event) => {
      if (event.payload === '/settings') {
        setView('settings');
      }
    });

    return () => {
      unlisten.then((fn) => fn());
    };
  }, [setView]);

  // Add a demo connector if none exist (only in development mode)
  // Security: Demo connectors with localhost endpoints should not exist in production
  useEffect(() => {
    if (import.meta.env.DEV && connectors.length === 0) {
      addConnector({
        id: 'demo-zeus',
        name: 'Zeus Assistant (Demo)',
        type: 'websocket',
        endpoint: 'ws://localhost:8080/ws',
        features: {
          streaming: true,
          voiceInput: true,
          voiceOutput: true,
        },
        isDefault: true,
      });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <AssistantWindow />;
}

export default App;
