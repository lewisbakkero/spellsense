import { contextBridge, ipcRenderer } from 'electron';

/**
 * Preload script — exposes a safe, typed API to the renderer process
 * via contextBridge. No Node.js APIs leak into the renderer.
 */
contextBridge.exposeInMainWorld('electronAPI', {
  /* Settings */
  getSettings: () => ipcRenderer.invoke('get-settings'),
  updateSettings: (partial: Record<string, unknown>) =>
    ipcRenderer.invoke('update-settings', partial),
  resetSettings: () => ipcRenderer.invoke('reset-settings'),

  /* Progress */
  getProgress: () => ipcRenderer.invoke('get-progress'),
  recordLessonResult: (result: Record<string, unknown>) =>
    ipcRenderer.invoke('record-lesson-result', result),

  /* Session */
  saveSession: (state: Record<string, unknown>) =>
    ipcRenderer.invoke('save-session', state),
  loadSession: () => ipcRenderer.invoke('load-session'),
  clearSession: () => ipcRenderer.invoke('clear-session'),
  hasActiveSession: () => ipcRenderer.invoke('has-active-session'),

  /* Curriculum / Word Bank */
  getModules: () => ipcRenderer.invoke('get-modules'),
  getWordBank: () => ipcRenderer.invoke('get-word-bank'),

  /* Adaptive state */
  getAdaptiveState: () => ipcRenderer.invoke('get-adaptive-state'),
  saveAdaptiveState: (state: Record<string, unknown>) =>
    ipcRenderer.invoke('save-adaptive-state', state),

  /* Text-to-speech */
  speakWord: (word: string) => ipcRenderer.invoke('speak-word', word),

  /* Morphology (Ollama) */
  getMorphology: (word: string) => ipcRenderer.invoke('get-morphology', word),
});
