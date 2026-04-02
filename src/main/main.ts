import { app, BrowserWindow, ipcMain, session } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

/* ------------------------------------------------------------------ */
/*  Data file paths — stored in the user's app data directory          */
/* ------------------------------------------------------------------ */

const userDataPath = app.getPath('userData');
const PROGRESS_FILE = path.join(userDataPath, 'progress.json');
const SETTINGS_FILE = path.join(userDataPath, 'settings.json');
const SESSION_FILE = path.join(userDataPath, 'session.json');
const CURRICULUM_FILE = path.join(app.getAppPath(), 'assets/curriculum.json');

/* ------------------------------------------------------------------ */
/*  Default settings                                                   */
/* ------------------------------------------------------------------ */

interface AppSettings {
  backgroundColour: 'cream' | 'light-blue' | 'light-green';
  volume: number;
  showContextSentences: boolean;
  fontSize: number;
}

const DEFAULT_SETTINGS: AppSettings = {
  backgroundColour: 'cream',
  volume: 0.7,
  showContextSentences: false,
  fontSize: 24,
};

/* ------------------------------------------------------------------ */
/*  JSON file helpers                                                  */
/* ------------------------------------------------------------------ */

function readJSON<T>(filePath: string, fallback: T): T {
  try {
    const data = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(data) as T;
  } catch {
    return fallback;
  }
}

function writeJSON(filePath: string, data: unknown): void {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

/* ------------------------------------------------------------------ */
/*  Settings helpers                                                   */
/* ------------------------------------------------------------------ */

function getSettings(): AppSettings {
  const settings = readJSON<AppSettings>(SETTINGS_FILE, { ...DEFAULT_SETTINGS });
  return settings;
}

function updateSettings(partial: Partial<AppSettings>): AppSettings {
  const current = getSettings();
  const merged: AppSettings = { ...current, ...partial };
  if (merged.fontSize < 24) merged.fontSize = 24;
  if (merged.volume < 0) merged.volume = 0;
  if (merged.volume > 1) merged.volume = 1;
  writeJSON(SETTINGS_FILE, merged);
  return merged;
}

function resetSettings(): AppSettings {
  const defaults = { ...DEFAULT_SETTINGS };
  writeJSON(SETTINGS_FILE, defaults);
  return defaults;
}

/* ------------------------------------------------------------------ */
/*  Progress helpers                                                   */
/* ------------------------------------------------------------------ */

interface ProgressData {
  learnerId: string;
  unlockedModules: string[];
  lessonResults: LessonResult[];
}

interface LessonResult {
  lessonId: string;
  date: string;
  timeSpentSeconds: number;
  accuracyScore: number;
  wordAttempts: WordAttempt[];
}

interface WordAttempt {
  wordId: string;
  typed: string;
  correct: boolean;
  attempts: number;
}

const EMPTY_PROGRESS: ProgressData = {
  learnerId: 'default',
  unlockedModules: [],
  lessonResults: [],
};

function getProgress(): ProgressData {
  return readJSON<ProgressData>(PROGRESS_FILE, { ...EMPTY_PROGRESS, lessonResults: [] });
}

function recordLessonResult(_event: unknown, result: LessonResult): ProgressData {
  const data = getProgress();
  data.lessonResults.push(result);
  writeJSON(PROGRESS_FILE, data);
  return data;
}

/* ------------------------------------------------------------------ */
/*  Session helpers                                                    */
/* ------------------------------------------------------------------ */

interface SessionState {
  lessonId: string;
  currentWordIndex: number;
  attempts: WordAttempt[];
  startedAt: string;
}

function saveSession(_event: unknown, state: SessionState): void {
  writeJSON(SESSION_FILE, state);
}

function loadSession(): SessionState | null {
  return readJSON<SessionState | null>(SESSION_FILE, null);
}

function clearSession(): void {
  try {
    fs.unlinkSync(SESSION_FILE);
  } catch {
    // File may not exist — that's fine
  }
}

function hasActiveSession(): boolean {
  return fs.existsSync(SESSION_FILE);
}

/* ------------------------------------------------------------------ */
/*  Curriculum helpers                                                 */
/* ------------------------------------------------------------------ */

function getModules(): unknown[] {
  const data = readJSON<unknown[]>(CURRICULUM_FILE, []);
  console.log(`[SpellSense] Loaded ${(data as unknown[]).length} modules from ${CURRICULUM_FILE}`);
  return data;
}

function getLesson(_event: unknown, lessonId: string): unknown | null {
  const modules = getModules() as Array<{ lessons: Array<{ id: string; words: unknown[] }> }>;
  for (const mod of modules) {
    const lesson = mod.lessons?.find((l) => l.id === lessonId);
    if (lesson) return lesson;
  }
  return null;
}

function getWordList(_event: unknown, lessonId: string): unknown[] {
  const lesson = getLesson(null, lessonId) as { words: unknown[] } | null;
  return lesson?.words ?? [];
}

/* ------------------------------------------------------------------ */
/*  Window creation                                                    */
/* ------------------------------------------------------------------ */

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    minWidth: 800,
    minHeight: 600,
    title: 'SpellSense',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, '../preload/preload.mjs'),
      sandbox: false,
    },
  });

  /* Load the renderer */
  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/* ------------------------------------------------------------------ */
/*  IPC handlers                                                       */
/* ------------------------------------------------------------------ */

function registerIpcHandlers(): void {
  /* Settings */
  ipcMain.handle('get-settings', () => getSettings());
  ipcMain.handle('update-settings', (_event, partial) => updateSettings(partial));
  ipcMain.handle('reset-settings', () => resetSettings());

  /* Progress */
  ipcMain.handle('get-progress', () => getProgress());
  ipcMain.handle('record-lesson-result', (_event, result) => recordLessonResult(_event, result));

  /* Session */
  ipcMain.handle('save-session', (_event, state) => saveSession(_event, state));
  ipcMain.handle('load-session', () => loadSession());
  ipcMain.handle('clear-session', () => clearSession());
  ipcMain.handle('has-active-session', () => hasActiveSession());

  /* Curriculum */
  ipcMain.handle('get-modules', () => getModules());
  ipcMain.handle('get-lesson', (_event, lessonId) => getLesson(_event, lessonId));
  ipcMain.handle('get-word-list', (_event, lessonId) => getWordList(_event, lessonId));
}

/* ------------------------------------------------------------------ */
/*  App lifecycle                                                      */
/* ------------------------------------------------------------------ */

app.whenReady().then(() => {
  /* Block all network requests for fully offline operation */
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*'] },
    (_details, callback) => {
      callback({ cancel: true });
    },
  );

  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

/* Save session on quit */
app.on('before-quit', () => {
  /* The renderer should have already saved session state via IPC.
     This is a safety net — if a session file exists, we leave it intact
     so it can be resumed on next launch. */
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
