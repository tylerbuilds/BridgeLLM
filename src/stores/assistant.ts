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
  setDefaultConnector: (id: string) => void;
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
    soundEnabled: boolean;
    soundVolume: number; // 0-100
    theme: 'winamp' | 'mainframe_70s' | 'homebrew_80s' | 'desktop_90s' | 'modern_10s' | 'futuristic_20s';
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
      setDefaultConnector: (id) =>
        set((state) => ({
          connectors: state.connectors.map((c) => ({
            ...c,
            isDefault: c.id === id,
          })),
          activeConnectorId: id,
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
        wakeWord: 'computer', // Default to "Computer" wake word
        wakeWordEnabled: true, // Enable by default if API key is configured
        hotkey: 'Ctrl+Space',
        voiceOutputEnabled: true,
        soundEnabled: true, // UI sound effects enabled by default
        soundVolume: 70, // Default volume 70%
        theme: 'winamp',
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
      // Note: For development convenience, we persist auth tokens in localStorage.
      // TODO: For production, implement Tauri secure store for credential persistence
      // and remove tokens from localStorage persistence.
      partialize: (state) => ({
        connectors: state.connectors,
        activeConnectorId: state.activeConnectorId,
        settings: state.settings,
      }),
    }
  )
);
