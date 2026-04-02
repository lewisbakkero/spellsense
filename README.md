# SpellSense

A desktop application that teaches spelling and reading to dyslexic learners through a multi-sensory, typing-based approach. The learner sees a word, hears it spoken in British English, and types it — reinforcing spelling through visual, auditory, and kinesthetic channels simultaneously.

Built with Electron, React, and TypeScript. Runs fully offline.

## Prerequisites

- **Node.js** 18 or later — [download here](https://nodejs.org/)
- **npm** (comes with Node.js)

Verify your installation:

```bash
node --version   # should print v18.x or higher
npm --version    # should print 9.x or higher
```

## Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd spellsense
```

### 2. Install dependencies

```bash
npm install
```

This installs Electron, React, TypeScript, Vitest, fast-check, and all other dependencies.

### 3. Run in development mode

```bash
npm run dev
```

This starts the Electron app with hot-reload enabled via electron-vite. The app window will open automatically.

### 4. Build for production

```bash
npm run build
```

Compiled output goes to the `dist/` directory. You can then run the built app with:

```bash
npm run preview
```

## Available Scripts

| Command            | Description                                      |
| ------------------ | ------------------------------------------------ |
| `npm run dev`      | Start the app in development mode with hot-reload |
| `npm run build`    | Build the app for production                      |
| `npm run preview`  | Preview the production build                      |
| `npm start`        | Run the built Electron app directly               |
| `npm test`         | Run all tests once (174 tests)                    |
| `npm run test:watch` | Run tests in watch mode                         |
| `npm run lint`     | Lint TypeScript files with ESLint                 |

## Running Tests

The project has 174 tests including unit tests and property-based tests (using fast-check):

```bash
npm test
```

To run tests in watch mode during development:

```bash
npm run test:watch
```

To run a specific test file:

```bash
npx vitest run tests/InputValidator.test.ts
```

## Project Structure

```
spellsense/
├── assets/
│   ├── audio/              # Bundled MP3 pronunciation files (add your own)
│   ├── fonts/              # OpenDyslexic font files
│   └── curriculum.json     # 12 modules, 28 lessons, 174 words
├── src/
│   ├── main/
│   │   └── main.ts         # Electron main process, IPC handlers
│   ├── preload/
│   │   └── preload.ts      # Context bridge for renderer ↔ main IPC
│   ├── renderer/
│   │   ├── screens/
│   │   │   ├── ModuleListScreen.tsx
│   │   │   ├── LessonListScreen.tsx
│   │   │   ├── ExerciseScreen.tsx
│   │   │   ├── ProgressScreen.tsx
│   │   │   ├── SettingsScreen.tsx
│   │   │   └── SessionResumeDialog.tsx
│   │   ├── App.tsx          # Root component with routing
│   │   ├── App.css          # Global dyslexia-friendly styles
│   │   ├── index.tsx        # React entry point
│   │   └── index.html       # HTML shell with OpenDyslexic @font-face
│   ├── services/
│   │   ├── InputValidator.ts    # Key filtering, word comparison, hints
│   │   ├── SettingsManager.ts   # User preferences (font, colour, volume)
│   │   ├── ProgressTracker.ts   # Lesson results, module unlock logic
│   │   ├── SessionManager.ts    # Mid-lesson save/restore
│   │   ├── CurriculumService.ts # Loads and validates curriculum data
│   │   ├── AudioManager.ts      # Audio playback with graceful failure
│   │   └── LessonEngine.ts      # Orchestrates a typing exercise session
│   └── shared/
│       └── types.ts         # All TypeScript interfaces and types
├── tests/                   # Unit tests and property-based tests
├── electron.vite.config.ts  # Electron + Vite build configuration
├── vitest.config.ts         # Test runner configuration
├── tsconfig.json            # TypeScript configuration
└── package.json
```

## How It Works

1. **Choose a module** — Modules are ordered by phonics complexity (CVC words → advanced patterns). The first module is always unlocked; subsequent modules unlock when you complete all lessons in the previous module with 80%+ accuracy.

2. **Pick a lesson** — Each module has 2–3 lessons with 5–20 words grouped by a common phonics pattern.

3. **Type the word** — You see the word displayed in a large dyslexia-friendly font, hear it spoken, and type it. Press Enter to submit.
   - Correct on first try → green highlight + star celebration
   - Incorrect → wrong characters highlighted, correct spelling shown, press Enter to retry
   - After 2+ incorrect attempts → a hint highlights the first wrong letter

4. **Track progress** — The Progress screen shows completed modules, lessons, accuracy per module, and star ratings.

5. **Customise settings** — Change background colour (cream, light blue, light green), volume, font size (minimum 24pt), and toggle context sentences.

6. **Resume anytime** — If you close the app mid-lesson, it saves your position. On next launch, you can continue where you left off or start fresh.

## Adding Audio Files

The app expects MP3 pronunciation files in `assets/audio/`. Each word in the curriculum references an audio file path like `assets/audio/cat.mp3`.

To add audio:

1. Record or obtain British English pronunciation MP3 files for each word
2. Name them to match the curriculum (e.g. `cat.mp3`, `colour.mp3`, `knight.mp3`)
3. Place them in `assets/audio/`

The app handles missing audio gracefully — it shows an "Audio unavailable" badge and continues the lesson without audio.

## Curriculum

The bundled curriculum (`assets/curriculum.json`) contains 12 modules:

1. CVC Words (cat, dog, pen…)
2. CVCC & CCVC Words (lamp, frog, drum…)
3. Consonant Blends (black, green, track…)
4. Long Vowel Patterns (rain, cake, home…)
5. Vowel Digraphs (cloud, snow, play…)
6. Silent Letters (knee, write, lamb…)
7. Common Suffixes (-ing, -ed, -tion, -ness…)
8. Common Prefixes (un-, re-, dis-, mis-…)
9. Common Irregular Words (said, could, through…)
10. Advanced Patterns (though, light, bridge…)
11. R-Controlled Vowels (farm, bird, turn…)
12. British English Spellings (colour, centre, recognise…)

All content uses British English spelling exclusively.

## Data Storage

All data is stored locally on your machine — no internet connection required after installation.

- `progress.json` — Lesson results and accuracy history
- `settings.json` — User preferences
- `session.json` — Mid-lesson save state (deleted on lesson completion)

Files are stored in the Electron user data directory:
- macOS: `~/Library/Application Support/spellsense/`
- Windows: `%APPDATA%/spellsense/`
- Linux: `~/.config/spellsense/`

## Accessibility

The app is designed with dyslexia-friendly defaults:

- OpenDyslexic font throughout
- Minimum 24pt font size (configurable up to 48pt)
- 1.5× line spacing, 0.12em letter spacing
- Soft background colours (cream, light blue, light green)
- High contrast text
- No flashing or strobing elements
- One word at a time during exercises
- Only positive, encouraging feedback language
- Keyboard-driven interaction
- Semantic HTML with ARIA labels

## Technology

- **Electron** — Cross-platform desktop shell
- **React** — UI components
- **TypeScript** — Type safety
- **electron-vite** — Build tooling with hot-reload
- **Vitest** — Test runner
- **fast-check** — Property-based testing (18 correctness properties)
- **React Router** — Client-side routing

## Licence

MIT
