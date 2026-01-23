import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type AssistantStatus = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface ConnectorConfig {
  id: string;
  name: string;
  type: 'mcp' | 'websocket' | 'rest';
  endpoint: string;
  auth?: {
    type: 'bearer' | 'basic' | 'apikey';
    token?: string;
    username?: string;
    password?: string;
    header?: string;
  };
  features: {
    streaming: boolean;
    voiceInput: boolean;
    voiceOutput: boolean;
  };
  isDefault?: boolean;
}

export interface AssistantState {
  // Status
  status: AssistantStatus;
  setStatus: (status: AssistantStatus) => void;

  // Connection
  connected: boolean;
  setConnected: (connected: boolean) => void;
  activeConnectorId: string | null;
  setActiveConnector: (id: string | null) => void;

  // Connectors
  connectors: ConnectorConfig[];
  addConnector: (connector: ConnectorConfig) => void;
  updateConnector: (id: string, updates: Partial<ConnectorConfig>) => void;
  removeConnector: (id: string) => void;
  getActiveConnector: () => ConnectorConfig | undefined;

  // Messages
  messages: Message[];
  addMessage: (message: Omit<Message, 'id' | 'timestamp'>) => void;
  clearMessages: () => void;

  // Settings
  settings: {
    wakeWord: string;
    wakeWordEnabled: boolean;
    hotkey: string;
    voiceOutputEnabled: boolean;
    theme: 'dark' | 'light';
  };
  updateSettings: (settings: Partial<AssistantState['settings']>) => void;

  // UI
  view: 'main' | 'settings' | 'connectors';
  setView: (view: AssistantState['view']) => void;
}

export const useAssistantStore = create<AssistantState>()(
  persist(
    (set, get) => ({
      // Status
      status: 'idle',
      setStatus: (status) => set({ status }),

      // Connection
      connected: false,
      setConnected: (connected) => set({ connected }),
      activeConnectorId: null,
      setActiveConnector: (id) => set({ activeConnectorId: id }),

      // Connectors
      connectors: [],
      addConnector: (connector) =>
        set((state) => ({
          connectors: [...state.connectors, connector],
          activeConnectorId: connector.isDefault ? connector.id : state.activeConnectorId,
        })),
      updateConnector: (id, updates) =>
        set((state) => ({
          connectors: state.connectors.map((c) =>
            c.id === id ? { ...c, ...updates } : c
          ),
        })),
      removeConnector: (id) =>
        set((state) => ({
          connectors: state.connectors.filter((c) => c.id !== id),
          activeConnectorId:
            state.activeConnectorId === id ? null : state.activeConnectorId,
        })),
      getActiveConnector: () => {
        const state = get();
        return state.connectors.find((c) => c.id === state.activeConnectorId);
      },

      // Messages
      messages: [],
      addMessage: (message) =>
        set((state) => ({
          messages: [
            ...state.messages,
            {
              ...message,
              id: crypto.randomUUID(),
              timestamp: Date.now(),
            },
          ],
        })),
      clearMessages: () => set({ messages: [] }),

      // Settings
      settings: {
        wakeWord: 'porcupine', // Default to built-in Porcupine keyword
        wakeWordEnabled: false, // Disabled by default until API key is configured
        hotkey: 'Ctrl+Space',
        voiceOutputEnabled: true,
        theme: 'dark',
      },
      updateSettings: (updates) =>
        set((state) => ({
          settings: { ...state.settings, ...updates },
        })),

      // UI
      view: 'main',
      setView: (view) => set({ view }),
    }),
    {
      name: 'plug-in-assistant-storage',
      // Security: Exclude auth credentials from localStorage persistence.
      // Only persist the auth type (bearer/basic/apikey), not the actual secrets.
      // Users must re-enter credentials on app restart.
      // TODO: Consider implementing Tauri secure store for credential persistence.
      partialize: (state) => ({
        connectors: state.connectors.map((c) => ({
          ...c,
          auth: c.auth ? { type: c.auth.type } : undefined, // Only persist auth type, not secrets
        })),
        activeConnectorId: state.activeConnectorId,
        settings: state.settings,
      }),
    }
  )
);
