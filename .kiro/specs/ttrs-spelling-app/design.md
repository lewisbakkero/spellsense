# Design Document — TTRS Spelling App

## Overview

The TTRS Spelling App is a local desktop application that teaches spelling and reading to a dyslexic child through a multi-sensory, typing-based approach. The learner sees a word, hears it spoken in British English, and types it — reinforcing spelling through visual, auditory, and kinesthetic channels simultaneously.

The application is built as an Electron desktop app using TypeScript, React for the UI, and local JSON files for data persistence. Audio is delivered via pre-recorded MP3 files bundled with the application. The curriculum is structured as a series of phonics-based modules with progressive difficulty, and all content uses British English exclusively.

### Key Design Decisions

- **Electron + React + TypeScript**: Provides a cross-platform desktop experience with a rich, accessible UI. TypeScript gives type safety across the codebase.
- **Local JSON persistence**: Simple, human-readable storage for progress, settings, and session state. No server or database required.
- **Pre-bundled audio files**: All pronunciation audio is shipped with the app, ensuring fully offline operation.
- **OpenDyslexic font**: Default typeface designed for dyslexic readers, bundled as a local asset.
- **Single-learner model**: The app supports one learner profile, keeping the data model and UX simple.

## Architecture

The application follows a layered architecture with clear separation between UI, application logic, and data persistence.

```mermaid
graph TD
    subgraph Electron
        Main[Main Process]
        Renderer[Renderer Process - React]
    end

    subgraph UI Layer
        ModuleList[Module List Screen]
        LessonList[Lesson List Screen]
        Exercise[Typing Exercise Screen]
        Progress[Progress Screen]
        Settings[Settings Screen]
    end

    subgraph Application Layer
        CurriculumService[CurriculumService]
        LessonEngine[LessonEngine]
        InputValidator[InputValidator]
        AudioManager[AudioManager]
        ProgressTracker[ProgressTracker]
        SessionManager[SessionManager]
        SettingsManager[SettingsManager]
    end

    subgraph Data Layer
        CurriculumData[curriculum.json - bundled]
        AudioFiles[audio/*.mp3 - bundled]
        ProgressFile[progress.json - local]
        SettingsFile[settings.json - local]
        SessionFile[session.json - local]
    end

    Renderer --> UI Layer
    UI Layer --> Application Layer
    CurriculumService --> CurriculumData
    AudioManager --> AudioFiles
    ProgressTracker --> ProgressFile
    SettingsManager --> SettingsFile
    SessionManager --> SessionFile
    LessonEngine --> CurriculumService
    LessonEngine --> InputValidator
    LessonEngine --> AudioManager
    LessonEngine --> ProgressTracker
    LessonEngine --> SessionManager
```

### Data Flow — Typing Exercise

```mermaid
sequenceDiagram
    participant L as Learner
    participant UI as Exercise Screen
    participant LE as LessonEngine
    participant IV as InputValidator
    participant AM as AudioManager
    participant PT as ProgressTracker
    participant SM as SessionManager

    L->>UI: Starts lesson
    UI->>LE: beginLesson(lessonId)
    LE->>AM: playWord(word)
    AM-->>L: Audio plays
    LE->>UI: displayWord(word)
    L->>UI: Types characters
    UI->>LE: onKeyPress(char)
    LE->>IV: validateChar(char, position)
    IV-->>UI: Update typed display
    L->>UI: Presses Enter
    UI->>LE: submitWord(typed)
    LE->>IV: compareWords(typed, target)
    IV-->>UI: Show result (correct/incorrect)
    LE->>PT: recordAttempt(word, correct)
    LE->>SM: savePosition(lessonId, wordIndex)
    LE->>UI: nextWord() or lessonComplete()
```

## Components and Interfaces

### CurriculumService

Loads and provides access to the bundled curriculum data.

```typescript
interface CurriculumService {
  getModules(): Module[];
  getModule(moduleId: string): Module;
  getLessons(moduleId: string): Lesson[];
  getLesson(lessonId: string): Lesson;
  getWordList(lessonId: string): WordEntry[];
}
```

### LessonEngine

Orchestrates a single lesson session — coordinates word display, audio, input, and scoring.

```typescript
interface LessonEngine {
  beginLesson(lessonId: string): void;
  getCurrentWord(): WordEntry;
  submitWord(typed: string): AttemptResult;
  retryWord(): void;
  nextWord(): WordEntry | null;
  getLessonSummary(): LessonSummary;
  isLessonComplete(): boolean;
}
```

### InputValidator

Handles keyboard input validation and word comparison.

```typescript
interface InputValidator {
  isValidKeyPress(key: string): boolean;
  compareWords(typed: string, target: string): ComparisonResult;
  calculateAccuracy(attempts: AttemptRecord[]): number;
}
```

### AudioManager

Manages audio playback for word pronunciations.

```typescript
interface AudioManager {
  playWord(wordId: string): Promise<void>;
  replayCurrentWord(): Promise<void>;
  setVolume(level: number): void;
  getVolume(): number;
  isAudioAvailable(wordId: string): boolean;
}
```

### ProgressTracker

Records and retrieves learner progress.

```typescript
interface ProgressTracker {
  recordLessonResult(lessonId: string, result: LessonResult): void;
  getModuleProgress(moduleId: string): ModuleProgress;
  getAllProgress(): ProgressData;
  isModuleUnlocked(moduleId: string): boolean;
  getLessonHistory(lessonId: string): LessonResult[];
  getAverageAccuracy(moduleId: string): number;
}
```

### SessionManager

Handles saving and restoring mid-lesson state.

```typescript
interface SessionManager {
  saveSession(state: SessionState): void;
  loadSession(): SessionState | null;
  clearSession(): void;
  hasActiveSession(): boolean;
}
```

### SettingsManager

Manages user preferences.

```typescript
interface SettingsManager {
  getSettings(): AppSettings;
  updateSettings(partial: Partial<AppSettings>): void;
  resetToDefaults(): void;
}
```

## Data Models

### Curriculum Data (bundled, read-only)

```typescript
interface Module {
  id: string;
  name: string;
  description: string;
  order: number;                // Position in curriculum sequence
  phonicsPattern: string;       // e.g. "CVC words", "consonant blends"
  lessons: Lesson[];
}

interface Lesson {
  id: string;
  moduleId: string;
  name: string;
  order: number;
  words: WordEntry[];
}

interface WordEntry {
  id: string;
  word: string;                 // British English spelling
  audioFile: string;            // Path to MP3 file
  contextSentence: string;      // Example sentence using the word
}
```

### Progress Data (local, mutable)

```typescript
interface ProgressData {
  learnerId: string;
  unlockedModules: string[];    // Module IDs
  lessonResults: LessonResult[];
}

interface LessonResult {
  lessonId: string;
  date: string;                 // ISO 8601
  timeSpentSeconds: number;
  accuracyScore: number;        // 0–100
  wordAttempts: WordAttempt[];
}

interface WordAttempt {
  wordId: string;
  typed: string;
  correct: boolean;
  attempts: number;             // Number of tries for this word
}
```

### Session State (local, mutable)

```typescript
interface SessionState {
  lessonId: string;
  currentWordIndex: number;
  attempts: WordAttempt[];      // Attempts so far in this lesson
  startedAt: string;            // ISO 8601
}
```

### Application Settings (local, mutable)

```typescript
interface AppSettings {
  backgroundColour: 'cream' | 'light-blue' | 'light-green';
  volume: number;               // 0.0 – 1.0
  showContextSentences: boolean;
  fontSize: number;             // Minimum 24
}

const DEFAULT_SETTINGS: AppSettings = {
  backgroundColour: 'cream',
  volume: 0.7,
  showContextSentences: false,
  fontSize: 24,
};
```

### Derived Types

```typescript
interface AttemptResult {
  correct: boolean;
  comparison: ComparisonResult;
}

interface ComparisonResult {
  isMatch: boolean;
  incorrectPositions: number[]; // Indices of mismatched characters
}

interface LessonSummary {
  lessonId: string;
  totalWords: number;
  correctFirstAttempt: number;
  accuracyScore: number;
  timeSpentSeconds: number;
}

interface ModuleProgress {
  moduleId: string;
  totalLessons: number;
  completedLessons: number;
  averageAccuracy: number;
  isComplete: boolean;
}
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Module unlock state correctness

*For any* module in the curriculum and any progress state, the module should be unlocked if and only if all lessons in the preceding module have been completed with an accuracy score of 80% or above (the first module is always unlocked).

**Validates: Requirements 1.3, 1.4**

### Property 2: Word comparison correctness

*For any* target word and any typed string, the comparison function should return `isMatch: true` when the strings are equal (case-insensitive), and when they differ, the `incorrectPositions` array should contain exactly the indices where characters do not match.

**Validates: Requirements 2.5, 2.7, 7.3**

### Property 3: Lesson advancement on correct answer

*For any* lesson with N words, when the learner submits a correct answer for word at index I (where I < N-1), the current word index should advance to I+1. When I equals N-1, the lesson should be marked complete.

**Validates: Requirements 2.6**

### Property 4: Accuracy score calculation

*For any* list of word attempts in a completed lesson, the accuracy score should equal the number of words typed correctly on the first attempt divided by the total number of words, expressed as a percentage (0–100).

**Validates: Requirements 2.9**

### Property 5: Audio replay without error

*For any* word with a valid audio file, calling the replay function any number of times (1 to N) should never produce an error and should always resolve successfully.

**Validates: Requirements 3.3**

### Property 6: Graceful audio failure

*For any* word ID whose audio file does not exist or cannot be loaded, the audio manager should reject with a descriptive error (not crash), allowing the UI to display a notification.

**Validates: Requirements 3.4**

### Property 7: Font size minimum enforcement

*For any* font size value provided to the settings manager, the stored font size should never be less than 24. Values below 24 should be clamped or rejected.

**Validates: Requirements 4.2**

### Property 8: Lesson result completeness

*For any* completed lesson, the recorded `LessonResult` should contain a non-empty `lessonId`, a valid ISO 8601 `date`, a non-negative `timeSpentSeconds`, an `accuracyScore` between 0 and 100, and a non-empty `wordAttempts` array.

**Validates: Requirements 5.1**

### Property 9: Progress summary correctness

*For any* set of `LessonResult` records, the progress summary for a module should correctly report the count of completed lessons, and the average accuracy should equal the arithmetic mean of all lesson accuracy scores for that module.

**Validates: Requirements 5.3**

### Property 10: Lesson history preservation on replay

*For any* lesson that has been completed K times, recording a new attempt should result in K+1 total results for that lesson, and all previous K results should remain unchanged.

**Validates: Requirements 5.5**

### Property 11: Corrupted progress file recovery

*For any* invalid or corrupted byte sequence provided as the progress data file content, the loader should return a valid empty `ProgressData` object without throwing an unhandled exception.

**Validates: Requirements 5.6**

### Property 12: Curriculum data validity

*For any* lesson in the curriculum, the word list should contain between 5 and 20 words (inclusive), and every word entry should have a non-empty `contextSentence`.

**Validates: Requirements 6.2, 6.3**

### Property 13: Input key filtering

*For any* key event, the input handler should accept only alphabetic characters (a–z, A–Z), Backspace, and Enter. All other keys (digits, symbols, modifier combinations like Ctrl+X or Alt+A) should be rejected.

**Validates: Requirements 7.1, 7.5**

### Property 14: Backspace removes last character

*For any* non-empty typed string, processing a Backspace event should produce a string equal to the original with the last character removed. For an empty string, Backspace should produce an empty string.

**Validates: Requirements 7.2**

### Property 15: Session state round trip

*For any* valid `SessionState` object, serialising it to JSON and then deserialising it should produce an object equal to the original.

**Validates: Requirements 8.2, 8.3**

### Property 16: Progress data round trip

*For any* valid `ProgressData` object, serialising it to JSON and then deserialising it should produce an object equal to the original.

**Validates: Requirements 9.2, 9.4**

### Property 17: Missing settings file creates defaults

*For any* startup scenario where the settings file does not exist, the settings manager should create a file containing the default settings values and proceed without error.

**Validates: Requirements 9.5**

### Property 18: Hint highlights first incorrect position

*For any* target word and any incorrect typed string, the hint function should return the index of the first character position where the typed string differs from the target.

**Validates: Requirements 10.5**

## Error Handling

### Data File Errors

- **Corrupted progress file**: The `ProgressTracker` detects invalid JSON or schema violations when loading `progress.json`. It logs a warning, creates a backup of the corrupted file (e.g. `progress.json.bak`), and initialises a fresh empty `ProgressData`. The learner is shown a notification that progress could not be loaded.
- **Missing settings file**: The `SettingsManager` creates `settings.json` with `DEFAULT_SETTINGS` values and proceeds normally. No error is shown to the learner.
- **Missing session file**: The `SessionManager.loadSession()` returns `null`, indicating no active session. The app offers to start a new session.
- **Write failures**: If writing to any local file fails (e.g. disk full, permissions), the app displays a user-friendly error message and continues operating in a read-only mode for that session.

### Audio Errors

- **Missing audio file**: `AudioManager.playWord()` rejects its promise with a descriptive error. The UI catches this and displays a visible "Audio unavailable" badge on the current word. The lesson continues without audio.
- **Audio playback failure**: Same handling as missing file — graceful degradation with notification.

### Curriculum Data Errors

- **Invalid curriculum data**: If `curriculum.json` fails to parse or validate on startup, the app displays an error screen explaining that the curriculum data is damaged and the app cannot proceed. This is a fatal error since the curriculum is bundled and should never be corrupt in normal operation.

### Input Errors

- **Unexpected key events**: The `InputValidator.isValidKeyPress()` silently rejects invalid keys. No error is shown — the key is simply ignored.

## Testing Strategy

### Unit Tests

Unit tests cover specific examples, edge cases, and integration points:

- Curriculum loading and module ordering
- Word comparison with specific known inputs (e.g. "colour" vs "color", "Colour" vs "colour")
- Accuracy score calculation with known attempt sets
- Settings file creation with default values
- Session save/restore with a specific lesson state
- Progress summary computation with known data
- Audio manager behaviour when file is missing
- Input handler with specific key events (Ctrl+A, Tab, digits, etc.)
- Backspace on empty string (edge case)
- Module unlock at exactly 80% boundary (edge case)
- Corrupted JSON recovery (edge case)

### Property-Based Tests

Property-based tests verify universal properties across randomly generated inputs. Each property test maps to a correctness property defined above.

**Library**: [fast-check](https://github.com/dubzzz/fast-check) for TypeScript/JavaScript property-based testing.

**Configuration**: Each property test runs a minimum of 100 iterations.

**Tagging**: Each test is annotated with a comment referencing the design property:
```typescript
// Feature: ttrs-spelling-app, Property 1: Module unlock state correctness
```

**Property test list** (one test per property):

1. **Feature: ttrs-spelling-app, Property 1: Module unlock state correctness** — Generate random progress states and verify unlock logic matches the 80% threshold rule.
2. **Feature: ttrs-spelling-app, Property 2: Word comparison correctness** — Generate random word pairs and verify match/mismatch detection and incorrect position identification.
3. **Feature: ttrs-spelling-app, Property 3: Lesson advancement on correct answer** — Generate random lesson states and verify word index advances correctly.
4. **Feature: ttrs-spelling-app, Property 4: Accuracy score calculation** — Generate random attempt arrays and verify percentage computation.
5. **Feature: ttrs-spelling-app, Property 5: Audio replay without error** — Generate random replay counts and verify no errors.
6. **Feature: ttrs-spelling-app, Property 6: Graceful audio failure** — Generate random invalid file paths and verify graceful rejection.
7. **Feature: ttrs-spelling-app, Property 7: Font size minimum enforcement** — Generate random font size values (including below 24) and verify clamping.
8. **Feature: ttrs-spelling-app, Property 8: Lesson result completeness** — Generate random lesson results and verify all required fields are present and valid.
9. **Feature: ttrs-spelling-app, Property 9: Progress summary correctness** — Generate random sets of lesson results and verify summary computation.
10. **Feature: ttrs-spelling-app, Property 10: Lesson history preservation on replay** — Generate random history lengths and new results, verify append-only behaviour.
11. **Feature: ttrs-spelling-app, Property 11: Corrupted progress file recovery** — Generate random byte sequences and verify graceful recovery.
12. **Feature: ttrs-spelling-app, Property 12: Curriculum data validity** — Generate random curriculum structures and verify word list size and sentence constraints.
13. **Feature: ttrs-spelling-app, Property 13: Input key filtering** — Generate random key events and verify accept/reject behaviour.
14. **Feature: ttrs-spelling-app, Property 14: Backspace removes last character** — Generate random strings and verify backspace produces correct result.
15. **Feature: ttrs-spelling-app, Property 15: Session state round trip** — Generate random SessionState objects and verify JSON serialise/deserialise round trip.
16. **Feature: ttrs-spelling-app, Property 16: Progress data round trip** — Generate random ProgressData objects and verify JSON serialise/deserialise round trip.
17. **Feature: ttrs-spelling-app, Property 17: Missing settings file creates defaults** — Verify that when no file exists, defaults are created correctly.
18. **Feature: ttrs-spelling-app, Property 18: Hint highlights first incorrect position** — Generate random word pairs and verify the hint returns the correct first-difference index.
