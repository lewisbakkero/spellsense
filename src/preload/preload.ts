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

  /* Curriculum */
  getModules: () => ipcRenderer.invoke('get-modules'),
  getLesson: (lessonId: string) => ipcRenderer.invoke('get-lesson', lessonId),
  getWordList: (lessonId: string) => ipcRenderer.invoke('get-word-list', lessonId),
});
