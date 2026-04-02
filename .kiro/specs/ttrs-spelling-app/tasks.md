# Implementation Plan: TTRS Spelling App

## Overview

Build a local Electron + React + TypeScript desktop application that teaches spelling through multi-sensory typing exercises. Implementation proceeds bottom-up: data models and core services first, then the lesson engine, then React UI screens, and finally Electron shell wiring. All tests use Vitest and fast-check.

## Tasks

- [x] 1. Set up project structure, tooling, and core types
  - [x] 1.1 Initialise Electron + React + TypeScript project
    - Create project with Electron Forge or electron-vite scaffold
    - Configure TypeScript, Vitest, fast-check, ESLint
    - Add OpenDyslexic font files to `assets/fonts/`
    - Set up directory structure: `src/main/`, `src/renderer/`, `src/shared/`, `src/services/`, `tests/`
    - _Requirements: 4.1, 8.4, 9.2_

  - [x] 1.2 Define shared data model interfaces and types
    - Create `src/shared/types.ts` with all interfaces: `Module`, `Lesson`, `WordEntry`, `ProgressData`, `LessonResult`, `WordAttempt`, `SessionState`, `AppSettings`, `DEFAULT_SETTINGS`, `AttemptResult`, `ComparisonResult`, `LessonSummary`, `ModuleProgress`
    - _Requirements: 1.1, 2.9, 5.1, 9.2_

- [x] 2. Implement InputValidator
  - [x] 2.1 Implement InputValidator service
    - Create `src/services/InputValidator.ts`
    - Implement `isValidKeyPress(key)`: accept a–z, A–Z, Backspace, Enter; reject everything else
    - Implement `compareWords(typed, target)`: case-insensitive comparison returning `ComparisonResult` with `isMatch` and `incorrectPositions`
    - Implement `calculateAccuracy(attempts)`: percentage of first-attempt correct words
    - Implement `getHintPosition(typed, target)`: return index of first differing character
    - _Requirements: 2.5, 7.1, 7.2, 7.3, 7.5, 10.5_

  - [x] 2.2 Write property test: Input key filtering
    - **Property 13: Input key filtering**
    - **Validates: Requirements 7.1, 7.5**

  - [x] 2.3 Write property test: Word comparison correctness
    - **Property 2: Word comparison correctness**
    - **Validates: Requirements 2.5, 2.7, 7.3**

  - [x] 2.4 Write property test: Backspace removes last character
    - **Property 14: Backspace removes last character**
    - **Validates: Requirements 7.2**

  - [x] 2.5 Write property test: Accuracy score calculation
    - **Property 4: Accuracy score calculation**
    - **Validates: Requirements 2.9**

  - [x] 2.6 Write property test: Hint highlights first incorrect position
    - **Property 18: Hint highlights first incorrect position**
    - **Validates: Requirements 10.5**


- [x] 3. Implement SettingsManager
  - [x] 3.1 Implement SettingsManager service
    - Create `src/services/SettingsManager.ts`
    - Implement `getSettings()`: read `settings.json`, return parsed `AppSettings`
    - Implement `updateSettings(partial)`: merge partial into current settings, enforce font size minimum of 24, write to file
    - Implement `resetToDefaults()`: write `DEFAULT_SETTINGS` to file
    - On missing file, create with `DEFAULT_SETTINGS`
    - _Requirements: 4.2, 4.5, 9.1, 9.5_

  - [x] 3.2 Write property test: Font size minimum enforcement
    - **Property 7: Font size minimum enforcement**
    - **Validates: Requirements 4.2**

  - [x] 3.3 Write property test: Missing settings file creates defaults
    - **Property 17: Missing settings file creates defaults**
    - **Validates: Requirements 9.5**

- [x] 4. Implement data persistence services
  - [x] 4.1 Implement ProgressTracker service
    - Create `src/services/ProgressTracker.ts`
    - Implement `recordLessonResult(lessonId, result)`: append result to `progress.json`
    - Implement `getModuleProgress(moduleId)`: compute completed lessons, average accuracy, isComplete
    - Implement `getAllProgress()`: return full `ProgressData`
    - Implement `isModuleUnlocked(moduleId)`: first module always unlocked; subsequent modules unlocked when all lessons in preceding module completed with ≥80% accuracy
    - Implement `getLessonHistory(lessonId)`: return all results for a lesson
    - Implement `getAverageAccuracy(moduleId)`: arithmetic mean of lesson scores
    - Handle corrupted JSON: log warning, backup file, return empty `ProgressData`
    - _Requirements: 1.3, 1.4, 5.1, 5.2, 5.3, 5.5, 5.6_

  - [x] 4.2 Write property test: Module unlock state correctness
    - **Property 1: Module unlock state correctness**
    - **Validates: Requirements 1.3, 1.4**

  - [x] 4.3 Write property test: Lesson result completeness
    - **Property 8: Lesson result completeness**
    - **Validates: Requirements 5.1**

  - [x] 4.4 Write property test: Progress summary correctness
    - **Property 9: Progress summary correctness**
    - **Validates: Requirements 5.3**

  - [x] 4.5 Write property test: Lesson history preservation on replay
    - **Property 10: Lesson history preservation on replay**
    - **Validates: Requirements 5.5**

  - [x] 4.6 Write property test: Corrupted progress file recovery
    - **Property 11: Corrupted progress file recovery**
    - **Validates: Requirements 5.6**

  - [x] 4.7 Write property test: Progress data round trip
    - **Property 16: Progress data round trip**
    - **Validates: Requirements 9.2, 9.4**

  - [x] 4.8 Implement SessionManager service
    - Create `src/services/SessionManager.ts`
    - Implement `saveSession(state)`: write `SessionState` to `session.json`
    - Implement `loadSession()`: read and parse `session.json`, return `null` if missing
    - Implement `clearSession()`: delete `session.json`
    - Implement `hasActiveSession()`: check file existence
    - _Requirements: 8.1, 8.2, 8.3_

  - [x] 4.9 Write property test: Session state round trip
    - **Property 15: Session state round trip**
    - **Validates: Requirements 8.2, 8.3**

- [x] 5. Checkpoint — Core services
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement CurriculumService and AudioManager
  - [x] 6.1 Create bundled curriculum data file
    - Create `assets/curriculum.json` with at least 10 modules covering British English phonics patterns (CVC words, consonant blends, vowel digraphs, silent letters, common irregular words, etc.)
    - Each lesson contains 5–20 `WordEntry` items with British English spellings, audio file paths, and context sentences
    - _Requirements: 1.1, 1.5, 6.1, 6.2, 6.3_

  - [x] 6.2 Implement CurriculumService
    - Create `src/services/CurriculumService.ts`
    - Implement `getModules()`, `getModule(moduleId)`, `getLessons(moduleId)`, `getLesson(lessonId)`, `getWordList(lessonId)`
    - Load and validate `curriculum.json` on startup; show fatal error screen if invalid
    - _Requirements: 1.1, 1.6, 6.2_

  - [x] 6.3 Write property test: Curriculum data validity
    - **Property 12: Curriculum data validity**
    - **Validates: Requirements 6.2, 6.3**

  - [x] 6.4 Implement AudioManager
    - Create `src/services/AudioManager.ts`
    - Implement `playWord(wordId)`: resolve audio file path from curriculum, play via HTML5 Audio API
    - Implement `replayCurrentWord()`: replay last played word
    - Implement `setVolume(level)` / `getVolume()`: clamp 0.0–1.0
    - Implement `isAudioAvailable(wordId)`: check file existence
    - Reject with descriptive error when audio file missing or fails to load
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

  - [x] 6.5 Write property test: Audio replay without error
    - **Property 5: Audio replay without error**
    - **Validates: Requirements 3.3**

  - [x] 6.6 Write property test: Graceful audio failure
    - **Property 6: Graceful audio failure**
    - **Validates: Requirements 3.4**

- [x] 7. Implement LessonEngine
  - [x] 7.1 Implement LessonEngine service
    - Create `src/services/LessonEngine.ts`
    - Implement `beginLesson(lessonId)`: load word list, reset state, play first word audio
    - Implement `getCurrentWord()`: return current `WordEntry`
    - Implement `submitWord(typed)`: validate via InputValidator, record attempt, advance or mark incorrect
    - Implement `retryWord()`: allow re-attempt of current word
    - Implement `nextWord()`: advance index, return next word or `null` if complete
    - Implement `getLessonSummary()`: compute `LessonSummary` with accuracy, time, counts
    - Implement `isLessonComplete()`: true when all words attempted
    - On lesson complete: record result via ProgressTracker, clear session
    - Save session state after each word via SessionManager
    - _Requirements: 2.1, 2.2, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9_

  - [x] 7.2 Write property test: Lesson advancement on correct answer
    - **Property 3: Lesson advancement on correct answer**
    - **Validates: Requirements 2.6**

- [x] 8. Checkpoint — Application layer complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Build React UI — Module and Lesson list screens
  - [x] 9.1 Create App shell and routing
    - Create `src/renderer/App.tsx` with React Router routes for: Module List, Lesson List, Exercise, Progress, Settings
    - Apply global styles: OpenDyslexic font, minimum 1.5x line spacing, 0.12em letter spacing, soft background colour from settings
    - No flashing or strobing elements
    - _Requirements: 4.1, 4.3, 4.4, 4.6_

  - [x] 9.2 Implement Module List screen
    - Create `src/renderer/screens/ModuleListScreen.tsx`
    - Display all modules with locked/unlocked status indicators
    - Prevent navigation into locked modules
    - Show visual progress indicator (progress bar or stars) per module
    - _Requirements: 1.2, 1.4, 1.6, 5.4_

  - [x] 9.3 Implement Lesson List screen
    - Create `src/renderer/screens/LessonListScreen.tsx`
    - Display lessons within selected module
    - Show completion status and accuracy for previously completed lessons
    - _Requirements: 1.6, 5.3_

- [x] 10. Build React UI — Typing Exercise screen
  - [x] 10.1 Implement Exercise screen core
    - Create `src/renderer/screens/ExerciseScreen.tsx`
    - Display one word at a time in large dyslexia-friendly font (min 24pt)
    - Auto-play audio when word is displayed
    - Show audio replay button; show "Audio unavailable" badge on failure
    - Display typed characters in real time with visual cursor
    - Optionally show context sentence (toggled by learner)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 3.4, 4.7, 6.4, 7.4_

  - [x] 10.2 Implement input handling and feedback
    - Capture keyboard input, filter through InputValidator
    - Handle Backspace to delete last character
    - On Enter: submit word, show green highlight/tick for correct, highlight incorrect characters in distinct colour for wrong
    - Allow retry on incorrect attempt
    - On repeated incorrect attempts, show hint highlighting first incorrect position
    - _Requirements: 2.5, 2.6, 2.7, 2.8, 7.1, 7.2, 7.3, 7.5, 10.5_

  - [x] 10.3 Implement lesson completion and encouragement
    - Show celebratory visual (star/thumbs-up) on first-attempt correct
    - Display lesson summary screen with accuracy score and word count on completion
    - Show encouraging message ("Well done!", "Great effort!")
    - Show special achievement notification on module completion
    - Use only positive, supportive language
    - _Requirements: 2.9, 10.1, 10.2, 10.3, 10.4_

- [x] 11. Build React UI — Progress and Settings screens
  - [x] 11.1 Implement Progress screen
    - Create `src/renderer/screens/ProgressScreen.tsx`
    - Display completed modules, completed lessons, average accuracy per module
    - Show visual progress indicators per module
    - _Requirements: 5.3, 5.4_

  - [x] 11.2 Implement Settings screen
    - Create `src/renderer/screens/SettingsScreen.tsx`
    - Background colour picker (cream, light-blue, light-green)
    - Volume slider (0.0–1.0)
    - Context sentence toggle
    - Font size control (minimum 24)
    - _Requirements: 3.5, 4.2, 4.5, 6.4_

- [x] 12. Implement session resume flow
  - [x] 12.1 Add session resume on app launch
    - On startup, check `SessionManager.hasActiveSession()`
    - If active session exists, prompt learner to continue or start fresh
    - On continue, restore lesson to exact word position
    - Save session state on pause/close via Electron `before-quit` event
    - _Requirements: 8.1, 8.2, 8.3_

- [x] 13. Wire Electron main process
  - [x] 13.1 Configure Electron main process
    - Create `src/main/main.ts` with BrowserWindow setup
    - Load React renderer
    - Set up IPC channels for file system operations (read/write progress, settings, session files)
    - Handle `before-quit` to save session
    - Ensure fully offline operation — no network requests
    - _Requirements: 8.4, 9.1, 9.3_

- [x] 14. Final checkpoint — Full integration
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document (18 properties total)
- Unit tests validate specific examples and edge cases
- All audio files are bundled MP3s in `assets/audio/`; curriculum data is bundled in `assets/curriculum.json`
- fast-check property tests should run a minimum of 100 iterations each
