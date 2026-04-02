import React, { useState, useEffect, useCallback } from 'react';
import { HashRouter, Routes, Route, NavLink, useNavigate, useParams } from 'react-router-dom';
import { ModuleListScreen } from './screens/ModuleListScreen';
import { LessonListScreen } from './screens/LessonListScreen';
import { ExerciseScreen } from './screens/ExerciseScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SessionResumeDialog } from './screens/SessionResumeDialog';
import type {
  AppSettings,
  SessionState,
  Module,
  ModuleProgress,
  ProgressData,
  LessonResult,
  WordEntry,
} from '../shared/types';
import { DEFAULT_SETTINGS } from '../shared/types';
import './App.css';

const bgClassMap: Record<string, string> = {
  cream: 'bg-cream',
  'light-blue': 'bg-light-blue',
  'light-green': 'bg-light-green',
};

/** Type for the electronAPI exposed via preload */
interface ElectronAPI {
  hasActiveSession: () => Promise<boolean>;
  loadSession: () => Promise<SessionState | null>;
  clearSession: () => Promise<void>;
  saveSession: (state: SessionState) => Promise<void>;
  getSettings: () => Promise<AppSettings>;
  updateSettings: (settings: Partial<AppSettings>) => Promise<AppSettings>;
  resetSettings: () => Promise<AppSettings>;
  getProgress: () => Promise<ProgressData>;
  recordLessonResult: (result: LessonResult) => Promise<ProgressData>;
  getModules: () => Promise<Module[]>;
  getLesson: (lessonId: string) => Promise<{ id: string; moduleId: string; words: WordEntry[] } | null>;
  getWordList: (lessonId: string) => Promise<WordEntry[]>;
}

function getApi(): ElectronAPI | undefined {
  return (window as { electronAPI?: ElectronAPI }).electronAPI;
}

const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>({ ...DEFAULT_SETTINGS });
  const [modules, setModules] = useState<Module[]>([]);
  const [progressData, setProgressData] = useState<ProgressData | null>(null);
  const [activeSession, setActiveSession] = useState<SessionState | null>(null);
  const [showResumeDialog, setShowResumeDialog] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const bgClass = bgClassMap[settings.backgroundColour] ?? 'bg-cream';

  /* Load all data on mount */
  useEffect(() => {
    const api = getApi();
    if (!api) { setLoaded(true); return; }

    Promise.all([
      api.getSettings().catch(() => ({ ...DEFAULT_SETTINGS })),
      api.getModules().catch(() => []),
      api.getProgress().catch(() => null),
      api.hasActiveSession().catch(() => false),
    ]).then(async ([s, m, p, hasSession]) => {
      setSettings(s as AppSettings);
      setModules(m as Module[]);
      setProgressData(p as ProgressData | null);

      if (hasSession) {
        const session = await api.loadSession().catch(() => null);
        if (session) {
          setActiveSession(session);
          setShowResumeDialog(true);
        }
      }
      setLoaded(true);
    });
  }, []);

  /* Refresh progress data */
  const refreshProgress = useCallback(async () => {
    const api = getApi();
    if (!api) return;
    const p = await api.getProgress().catch(() => null);
    setProgressData(p);
  }, []);

  const handleSettingsChange = useCallback((updated: AppSettings) => {
    setSettings(updated);
    const api = getApi();
    api?.updateSettings(updated);
  }, []);

  /* Compute unlock state and module progress from real data */
  const sortedModules = [...modules].sort((a, b) => a.order - b.order);

  const unlockedModuleIds = new Set<string>();
  const moduleProgressMap: Record<string, ModuleProgress> = {};

  for (let i = 0; i < sortedModules.length; i++) {
    const mod = sortedModules[i];
    const lessonIds = mod.lessons.map((l) => l.id);
    const results = progressData?.lessonResults ?? [];

    // Compute per-lesson best scores
    const bestScores: number[] = [];
    for (const lid of lessonIds) {
      const lessonResults = results.filter((r) => r.lessonId === lid);
      if (lessonResults.length > 0) {
        bestScores.push(Math.max(...lessonResults.map((r) => r.accuracyScore)));
      }
    }

    const completedLessons = bestScores.length;
    const totalLessons = lessonIds.length;
    const averageAccuracy = bestScores.length > 0
      ? bestScores.reduce((s, v) => s + v, 0) / bestScores.length
      : 0;
    const isComplete = completedLessons === totalLessons && totalLessons > 0;

    moduleProgressMap[mod.id] = { moduleId: mod.id, totalLessons, completedLessons, averageAccuracy, isComplete };

    // All modules are accessible
    unlockedModuleIds.add(mod.id);
  }

  // Build lesson results map keyed by lessonId
  const lessonResultsMap: Record<string, LessonResult[]> = {};
  for (const r of progressData?.lessonResults ?? []) {
    if (!lessonResultsMap[r.lessonId]) lessonResultsMap[r.lessonId] = [];
    lessonResultsMap[r.lessonId].push(r);
  }

  // Module lookup
  const getModule = (moduleId: string) => modules.find((m) => m.id === moduleId);

  if (!loaded) {
    return <div className={`app-container ${bgClass}`}><p style={{ padding: '2rem', textAlign: 'center' }}>Loading…</p></div>;
  }

  return (
    <HashRouter>
      <div className={`app-container ${bgClass}`}>
        <nav className="app-nav" aria-label="Main navigation">
          <span className="app-nav-title">SpellSense</span>
          <NavLink to="/">Modules</NavLink>
          <NavLink to="/progress">Progress</NavLink>
          <NavLink to="/settings">Settings</NavLink>
        </nav>

        <main className="app-main">
          {showResumeDialog && activeSession && (
            <SessionResumeDialogWrapper
              session={activeSession}
              onContinue={() => setShowResumeDialog(false)}
              onStartFresh={() => {
                setActiveSession(null);
                setShowResumeDialog(false);
                getApi()?.clearSession();
              }}
            />
          )}

          <Routes>
            <Route path="/" element={
              <ModuleListScreen
                modules={sortedModules}
                unlockedModuleIds={unlockedModuleIds}
                moduleProgress={moduleProgressMap}
              />
            } />
            <Route path="/module/:moduleId" element={
              <LessonListScreen
                getModule={getModule}
                lessonResults={lessonResultsMap}
              />
            } />
            <Route path="/exercise/:lessonId" element={
              <ErrorBoundary>
                <ExerciseScreenWrapper onLessonComplete={refreshProgress} />
              </ErrorBoundary>
            } />
            <Route path="/progress" element={
              <ProgressScreen
                modules={sortedModules}
                moduleProgress={moduleProgressMap}
              />
            } />
            <Route path="/settings" element={
              <SettingsScreen
                settings={settings}
                onSettingsChange={handleSettingsChange}
              />
            } />
          </Routes>
        </main>
      </div>
    </HashRouter>
  );
};

/**
 * Wrapper that loads words from IPC and handles lesson completion.
 */
const ExerciseScreenWrapper: React.FC<{ onLessonComplete: () => void }> = ({ onLessonComplete }) => {
  const { lessonId } = useParams<{ lessonId: string }>();
  const [words, setWords] = useState<WordEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const api = getApi();
    if (!api || !lessonId) { setLoading(false); return; }
    api.getWordList(lessonId).then((w) => {
      setWords(w ?? []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [lessonId]);

  const handleComplete = useCallback(async (result: LessonResult) => {
    const api = getApi();
    if (api) {
      await api.recordLessonResult(result).catch(() => {});
      await api.clearSession().catch(() => {});
    }
    onLessonComplete();
  }, [onLessonComplete]);

  // Use Web Speech API for audio playback (works without MP3 files)
  const playAudio = useCallback(async (wordId: string) => {
    const word = words.find((w) => w.id === wordId);
    if (!word) return;
    return new Promise<void>((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(word.word);
      utterance.lang = 'en-GB';
      utterance.rate = 0.85;
      utterance.onend = () => resolve();
      utterance.onerror = () => reject(new Error('Speech synthesis failed'));
      window.speechSynthesis.speak(utterance);
    });
  }, [words]);

  if (loading) return <p style={{ textAlign: 'center' }}>Loading lesson…</p>;
  if (words.length === 0) return <p style={{ textAlign: 'center' }}>No words found for this lesson.</p>;

  return <ExerciseScreen words={words} playAudio={playAudio} onLessonComplete={handleComplete} />;
};

// Need useParams for the wrapper — already imported above

const SessionResumeDialogWrapper: React.FC<{
  session: SessionState;
  onContinue: () => void;
  onStartFresh: () => void;
}> = ({ session, onContinue, onStartFresh }) => {
  const navigate = useNavigate();
  const handleContinue = () => {
    onContinue();
    navigate(`/exercise/${session.lessonId}`);
  };
  return (
    <SessionResumeDialog
      session={session}
      onContinue={handleContinue}
      onStartFresh={onStartFresh}
    />
  );
};

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error('[ErrorBoundary]', error);
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: '2rem' }}>
          <h1>Something went wrong</h1>
          <pre style={{ fontSize: '16px', whiteSpace: 'pre-wrap' }}>{this.state.error.message}</pre>
          <pre style={{ fontSize: '14px', whiteSpace: 'pre-wrap', color: '#888' }}>{this.state.error.stack}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

export default App;
