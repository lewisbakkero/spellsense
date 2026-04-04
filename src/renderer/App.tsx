import React, { useState, useEffect, useCallback, useRef } from 'react';
import { HashRouter, Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import { HomeScreen } from './screens/HomeScreen';
import { ExerciseScreen } from './screens/ExerciseScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SessionResumeDialog } from './screens/SessionResumeDialog';
import type {
  AppSettings,
  SessionState,
  WordBank,
  WordBankEntry,
  AdaptiveState,
  PatternScore,
  LessonResult,
  WordEntry,
} from '../shared/types';
import type { MorphologyData } from '../services/MorphologyService';
import { DEFAULT_SETTINGS } from '../shared/types';
import { AdaptiveEngine } from '../services/AdaptiveEngine';
import './App.css';

const bgClassMap: Record<string, string> = {
  cream: 'bg-cream',
  'light-blue': 'bg-light-blue',
  'light-green': 'bg-light-green',
};

interface ElectronAPI {
  hasActiveSession: () => Promise<boolean>;
  loadSession: () => Promise<SessionState | null>;
  clearSession: () => Promise<void>;
  saveSession: (state: SessionState) => Promise<void>;
  getSettings: () => Promise<AppSettings>;
  updateSettings: (settings: Partial<AppSettings>) => Promise<AppSettings>;
  getProgress: () => Promise<unknown>;
  recordLessonResult: (result: LessonResult) => Promise<unknown>;
  getWordBank: () => Promise<WordBank>;
  getAdaptiveState: () => Promise<AdaptiveState>;
  saveAdaptiveState: (state: AdaptiveState) => Promise<void>;
  getMorphology?: (word: string) => Promise<MorphologyData>;
}

function getApi(): ElectronAPI | undefined {
  return (window as { electronAPI?: ElectronAPI }).electronAPI;
}

const EMPTY_ADAPTIVE: AdaptiveState = {
  patternScores: [], errorHistory: [], masteredWords: [], seenWords: [], totalLessonsCompleted: 0,
};

const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>({ ...DEFAULT_SETTINGS });
  const [wordBank, setWordBank] = useState<WordBank>({ words: [], patterns: [] });
  const [adaptiveState, setAdaptiveState] = useState<AdaptiveState>(EMPTY_ADAPTIVE);
  const [activeSession, setActiveSession] = useState<SessionState | null>(null);
  const [showResumeDialog, setShowResumeDialog] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [currentLesson, setCurrentLesson] = useState<WordBankEntry[] | null>(null);

  const bgClass = bgClassMap[settings.backgroundColour] ?? 'bg-cream';

  useEffect(() => {
    const api = getApi();
    if (!api) { setLoaded(true); return; }
    Promise.all([
      api.getSettings().catch(() => ({ ...DEFAULT_SETTINGS })),
      api.getWordBank().catch(() => ({ words: [], patterns: [] })),
      api.getAdaptiveState().catch(() => EMPTY_ADAPTIVE),
      api.hasActiveSession().catch(() => false),
    ]).then(async ([s, wb, as_, hasSession]) => {
      setSettings(s as AppSettings);
      setWordBank(wb as WordBank);
      setAdaptiveState(as_ as AdaptiveState);
      if (hasSession) {
        const session = await api.loadSession().catch(() => null);
        if (session) { setActiveSession(session); setShowResumeDialog(true); }
      }
      setLoaded(true);
    });
  }, []);

  const handleSettingsChange = useCallback((updated: AppSettings) => {
    setSettings(updated);
    getApi()?.updateSettings(updated);
  }, []);

  const generateLesson = useCallback(() => {
    if (wordBank.words.length === 0) return;
    const engine = new AdaptiveEngine(wordBank, { ...adaptiveState });
    setCurrentLesson(engine.generateLesson());
  }, [wordBank, adaptiveState]);

  const persistAdaptiveState = useCallback((state: AdaptiveState) => {
    setAdaptiveState(state);
    setCurrentLesson(null); // clear lesson so nav works
    getApi()?.saveAdaptiveState(state);
  }, []);

  const getDisplayPatternScores = useCallback((): PatternScore[] => {
    if (wordBank.words.length === 0) return [];
    const engine = new AdaptiveEngine(wordBank, { ...adaptiveState });
    return engine.getPatternScores();
  }, [wordBank, adaptiveState]);

  if (!loaded) {
    return <div className={`app-container ${bgClass}`}><p style={{ padding: '2rem', textAlign: 'center' }}>Loading…</p></div>;
  }

  return (
    <HashRouter>
      <div className={`app-container ${bgClass}`}>
        <nav className="app-nav" aria-label="Main navigation">
          <span className="app-nav-title">SpellSense</span>
          <NavLink to="/" onClick={() => setCurrentLesson(null)}>Home</NavLink>
          <NavLink to="/progress" onClick={() => setCurrentLesson(null)}>Progress</NavLink>
          <NavLink to="/settings" onClick={() => setCurrentLesson(null)}>Settings</NavLink>
        </nav>
        <main className="app-main">
          {showResumeDialog && activeSession && (
            <SessionResumeDialogWrapper
              session={activeSession}
              onContinue={() => setShowResumeDialog(false)}
              onStartFresh={() => { setActiveSession(null); setShowResumeDialog(false); getApi()?.clearSession(); }}
            />
          )}
          <Routes>
            <Route path="/" element={
              <HomeScreenWithNav
                patternScores={getDisplayPatternScores()}
                patterns={wordBank.patterns}
                masteredWordCount={adaptiveState.masteredWords.length}
                totalLessonsCompleted={adaptiveState.totalLessonsCompleted}
                onStartPractice={generateLesson}
                currentLesson={currentLesson}
              />
            } />
            <Route path="/exercise" element={
              <ErrorBoundary>
                <AdaptiveExerciseWrapper
                  lesson={currentLesson}
                  wordBank={wordBank}
                  adaptiveState={adaptiveState}
                  onComplete={persistAdaptiveState}
                />
              </ErrorBoundary>
            } />
            <Route path="/progress" element={
              <ProgressScreen
                patternScores={getDisplayPatternScores()}
                patterns={wordBank.patterns}
                masteredWords={adaptiveState.masteredWords}
                seenWords={adaptiveState.seenWords}
                wordBank={wordBank}
                totalLessonsCompleted={adaptiveState.totalLessonsCompleted}
              />
            } />
            <Route path="/settings" element={
              <SettingsScreen settings={settings} onSettingsChange={handleSettingsChange} />
            } />
          </Routes>
        </main>
      </div>
    </HashRouter>
  );
};

/** Home screen that auto-navigates to exercise when lesson is generated */
const HomeScreenWithNav: React.FC<{
  patternScores: PatternScore[];
  patterns: WordBank['patterns'];
  masteredWordCount: number;
  totalLessonsCompleted: number;
  onStartPractice: () => void;
  currentLesson: WordBankEntry[] | null;
}> = ({ patternScores, patterns, masteredWordCount, totalLessonsCompleted, onStartPractice, currentLesson }) => {
  const navigate = useNavigate();

  const handleStart = () => {
    onStartPractice();
  };

  // Navigate to exercise once lesson is generated
  useEffect(() => {
    if (currentLesson && currentLesson.length > 0) {
      navigate('/exercise');
    }
  }, [currentLesson, navigate]);

  return (
    <HomeScreen
      patternScores={patternScores}
      patterns={patterns}
      masteredWordCount={masteredWordCount}
      totalLessonsCompleted={totalLessonsCompleted}
      onStartPractice={handleStart}
      onPracticeWeakPatterns={handleStart}
    />
  );
};

const MAX_RELATED_QUEUE = 3;

const AdaptiveExerciseWrapper: React.FC<{
  lesson: WordBankEntry[] | null;
  wordBank: WordBank;
  adaptiveState: AdaptiveState;
  onComplete: (state: AdaptiveState) => void;
}> = ({ lesson, wordBank, adaptiveState, onComplete }) => {
  const navigate = useNavigate();
  const [engine] = useState(() => new AdaptiveEngine(wordBank, { ...adaptiveState }));
  const [dynamicWords, setDynamicWords] = useState<WordEntry[]>(() => {
    if (lesson && lesson.length > 0) {
      return lesson.map((w) => ({
        id: w.id, word: w.word, audioFile: '', contextSentence: w.contextSentence,
      }));
    }
    return [];
  });
  const relatedQueueRef = useRef<string[]>([]);
  const relatedCountRef = useRef(0);
  const morphCacheRef = useRef<Map<string, MorphologyData>>(new Map());

  // Update dynamic words if lesson changes
  useEffect(() => {
    if (lesson && lesson.length > 0) {
      setDynamicWords(lesson.map((w) => ({
        id: w.id, word: w.word, audioFile: '', contextSentence: w.contextSentence,
      })));

      // Pre-fetch morphology for ALL lesson words in background
      const api = getApi();
      if (api?.getMorphology) {
        for (const w of lesson) {
          const key = w.word.toLowerCase().trim();
          if (!morphCacheRef.current.has(key)) {
            api.getMorphology(w.word).then((data: MorphologyData) => {
              if (data) morphCacheRef.current.set(key, data);
            }).catch(() => {});
          }
        }
      }
    }
  }, [lesson]);

  const playAudio = useCallback(async (wordId: string) => {
    const word = dynamicWords.find((w) => w.id === wordId) ??
      (lesson ?? []).find((w) => w.id === wordId);
    if (!word) return;
    const api = getApi() as ElectronAPI & { speakWord?: (w: string) => Promise<void> };
    if (api?.speakWord) {
      await api.speakWord(word.word);
    } else {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(word.word);
      utterance.lang = 'en-GB';
      utterance.rate = 0.85;
      window.speechSynthesis.speak(utterance);
    }
  }, [dynamicWords, lesson]);

  const getMorphologyData = useCallback(async (word: string): Promise<MorphologyData | null> => {
    const key = word.toLowerCase().trim();
    // Check local cache first (populated by batch pre-fetch)
    const cached = morphCacheRef.current.get(key);
    if (cached) return cached;
    try {
      const api = getApi();
      if (!api?.getMorphology) return null;
      const data = await api.getMorphology(word);
      if (data) morphCacheRef.current.set(key, data);
      return data ?? null;
      return data;
    } catch {
      return null;
    }
  }, []);

  const handleWordSubmit = useCallback((wordId: string, typed: string, correct: boolean) => {
    engine.recordAttempt(wordId, typed, correct);

    if (!correct) {
      // Query morphology and queue related words
      const word = dynamicWords.find((w) => w.id === wordId);
      if (word) {
        getMorphologyData(word.word).then((morphData) => {
          if (!morphData || morphData.related.length === 0) return;

          // Find related words that exist in the word bank
          const wordBankLower = new Map(
            wordBank.words.map((w) => [w.word.toLowerCase(), w])
          );
          const currentIds = new Set(dynamicWords.map((w) => w.id));

          const relatedEntries: WordEntry[] = [];
          for (const rel of morphData.related) {
            if (relatedCountRef.current >= MAX_RELATED_QUEUE) break;
            const bankEntry = wordBankLower.get(rel.toLowerCase());
            if (bankEntry && !currentIds.has(bankEntry.id)) {
              relatedEntries.push({
                id: bankEntry.id,
                word: bankEntry.word,
                audioFile: '',
                contextSentence: bankEntry.contextSentence,
              });
              currentIds.add(bankEntry.id);
              relatedCountRef.current++;
            }
          }

          if (relatedEntries.length > 0) {
            relatedQueueRef.current.push(...relatedEntries.map((e) => e.id));
            // Insert related words right after the current position in the dynamic list
            setDynamicWords((prev) => {
              const idx = prev.findIndex((w) => w.id === wordId);
              if (idx < 0) return [...prev, ...relatedEntries];
              const copy = [...prev];
              copy.splice(idx + 1, 0, ...relatedEntries);
              return copy;
            });
          }
        }).catch(() => { /* graceful fallback */ });
      }
    } else {
      // After a few related words, reset counter to return to normal adaptive selection
      if (relatedQueueRef.current.length > 0) {
        const justAnswered = relatedQueueRef.current.shift();
        if (justAnswered && relatedQueueRef.current.length === 0) {
          relatedCountRef.current = 0;
        }
      }
    }
  }, [engine, dynamicWords, wordBank, getMorphologyData]);

  const handleNextRelated = useCallback(() => {
    // This is a no-op signal — the ExerciseScreen will call advanceWord internally
    // The dynamic word list already has related words inserted
  }, []);

  const handleComplete = useCallback(async (result: LessonResult) => {
    engine.completedLesson();
    const newState = engine.getState();
    const api = getApi();
    if (api) {
      await api.recordLessonResult(result).catch(() => {});
      await api.clearSession().catch(() => {});
    }
    onComplete(newState);
    navigate('/');
  }, [engine, onComplete, navigate]);

  if (!lesson || lesson.length === 0) {
    return <p style={{ textAlign: 'center', padding: '2rem' }}>No lesson available. Go back and start a practice session.</p>;
  }

  return (
    <ExerciseScreen
      words={dynamicWords.length > 0 ? dynamicWords : undefined}
      playAudio={playAudio}
      onLessonComplete={handleComplete}
      onWordSubmit={handleWordSubmit}
      onNextRelated={handleNextRelated}
      getMorphology={getMorphologyData}
      adaptiveMode={true}
    />
  );
};

const SessionResumeDialogWrapper: React.FC<{
  session: SessionState;
  onContinue: () => void;
  onStartFresh: () => void;
}> = ({ session, onContinue, onStartFresh }) => {
  const navigate = useNavigate();
  return (
    <SessionResumeDialog
      session={session}
      onContinue={() => { onContinue(); navigate('/exercise'); }}
      onStartFresh={onStartFresh}
    />
  );
};

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  constructor(props: { children: React.ReactNode }) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('[ErrorBoundary]', error); }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: '2rem' }}>
          <h1>Something went wrong</h1>
          <pre style={{ fontSize: '16px', whiteSpace: 'pre-wrap' }}>{this.state.error.message}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

export default App;
