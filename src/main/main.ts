import { app, BrowserWindow, ipcMain, session } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { MorphologyService } from '../services/MorphologyService';

/* ------------------------------------------------------------------ */
/*  Data file paths — stored in the user's app data directory          */
/* ------------------------------------------------------------------ */

const userDataPath = app.getPath('userData');
const PROGRESS_FILE = path.join(userDataPath, 'progress.json');
const SETTINGS_FILE = path.join(userDataPath, 'settings.json');
const SESSION_FILE = path.join(userDataPath, 'session.json');
const ADAPTIVE_STATE_FILE = path.join(userDataPath, 'progress-adaptive.json');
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
/*  Curriculum / Word Bank helpers                                     */
/* ------------------------------------------------------------------ */

interface WordBankData {
  words: Array<{
    id: string;
    word: string;
    contextSentence: string;
    patterns: string[];
  }>;
  patterns: Array<{
    id: string;
    name: string;
    description: string;
    category: string;
  }>;
}

function getWordBank(): WordBankData {
  const data = readJSON<WordBankData>(CURRICULUM_FILE, { words: [], patterns: [] });
  console.log(`[SpellSense] Loaded word bank with ${data.words?.length ?? 0} words from ${CURRICULUM_FILE}`);
  return data;
}

// Legacy: get-modules returns the word bank for the new adaptive system
function getModules(): WordBankData {
  return getWordBank();
}

/* ------------------------------------------------------------------ */
/*  Adaptive state helpers                                             */
/* ------------------------------------------------------------------ */

interface AdaptiveState {
  patternScores: Array<{
    patternId: string;
    errorCount: number;
    totalExposures: number;
    lastSeen: string;
    score: number;
  }>;
  errorHistory: Array<{
    wordId: string;
    typed: string;
    target: string;
    detectedPatterns: string[];
    date: string;
  }>;
  masteredWords: string[];
  seenWords: string[];
  totalLessonsCompleted: number;
}

const EMPTY_ADAPTIVE_STATE: AdaptiveState = {
  patternScores: [],
  errorHistory: [],
  masteredWords: [],
  seenWords: [],
  totalLessonsCompleted: 0,
};

function getAdaptiveState(): AdaptiveState {
  return readJSON<AdaptiveState>(ADAPTIVE_STATE_FILE, { ...EMPTY_ADAPTIVE_STATE });
}

function saveAdaptiveState(_event: unknown, state: AdaptiveState): void {
  writeJSON(ADAPTIVE_STATE_FILE, state);
}

/* ------------------------------------------------------------------ */
/*  Window creation                                                    */
/* ------------------------------------------------------------------ */

const MORPHOLOGY_CACHE_FILE = path.join(app.getAppPath(), 'assets/morphology-cache.json');
const morphologyService = new MorphologyService(MORPHOLOGY_CACHE_FILE);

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

  /* Text-to-speech via macOS 'say' command */
  ipcMain.handle('speak-word', async (_event, word: string) => {
    const { exec } = await import('child_process');
    return new Promise<void>((resolve) => {
      exec(`say -v Daniel "${word.replace(/"/g, '')}"`, () => resolve());
    });
  });
  ipcMain.handle('get-modules', () => getModules());
  ipcMain.handle('get-word-bank', () => getWordBank());

  /* Adaptive state */
  ipcMain.handle('get-adaptive-state', () => getAdaptiveState());
  ipcMain.handle('save-adaptive-state', (_event, state) => saveAdaptiveState(_event, state));

  /* Morphology (Ollama) */
  ipcMain.handle('get-morphology', async (_event, word: string) => {
    return morphologyService.getMorphology(word);
  });
}

/* ------------------------------------------------------------------ */
/*  App lifecycle                                                      */
/* ------------------------------------------------------------------ */

app.whenReady().then(() => {
  /* Offline operation: no external content is loaded.
     Network blocking removed to allow system speech synthesis to work. */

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
