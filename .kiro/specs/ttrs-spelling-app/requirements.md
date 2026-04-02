# Requirements Document

## Introduction

A local desktop application inspired by the Touch-type Read & Spell (TTRS) programme, designed to help a dyslexic 11-year-old child learn spelling and reading through a multi-sensory, typing-based approach. The application uses British English throughout and combines visual word display, audio pronunciation, and keyboard input to reinforce spelling patterns through muscle memory. The programme follows a structured, phonics-based curriculum with progressive modules, dyslexia-friendly design, and progress tracking.

## Glossary

- **Application**: The local TTRS-inspired spelling and reading programme
- **Learner**: The child user of the application (an 11-year-old with dyslexia)
- **Module**: A structured unit of learning content grouped by phonics pattern or spelling rule
- **Lesson**: An individual exercise within a Module, consisting of a set of words to practise
- **Word_List**: A curated collection of British English words associated with a specific Lesson
- **Audio_Engine**: The component responsible for playing spoken word audio to the Learner
- **Display_Engine**: The component responsible for rendering text and visual elements on screen
- **Input_Handler**: The component responsible for capturing and validating keyboard input from the Learner
- **Progress_Tracker**: The component responsible for recording and displaying the Learner's performance and advancement
- **Curriculum**: The complete ordered set of Modules covering the British English phonics-based spelling programme
- **Session**: A single sitting where the Learner completes one or more Lessons
- **Accuracy_Score**: The percentage of correctly typed characters in a Lesson
- **Dyslexia_Friendly_Mode**: The default visual presentation using accessible fonts, colours, and spacing

## Requirements

### Requirement 1: Curriculum Structure and Module Progression

**User Story:** As a Learner, I want to work through structured modules in a logical order, so that I build spelling and reading skills progressively from simple to complex patterns.

#### Acceptance Criteria

1. THE Curriculum SHALL organise content into Modules ordered by increasing phonics complexity (e.g. CVC words, consonant blends, vowel digraphs, silent letters, common irregular words).
2. WHEN the Learner opens the Application, THE Application SHALL display the list of available Modules with clear indication of which Modules are unlocked and which are locked.
3. WHEN the Learner completes all Lessons in a Module with an Accuracy_Score of 80% or above, THE Progress_Tracker SHALL unlock the next Module in the Curriculum.
4. WHILE a Module is locked, THE Application SHALL prevent the Learner from accessing that Module's Lessons.
5. THE Curriculum SHALL contain a minimum of 10 Modules covering core British English phonics patterns.
6. WHEN the Learner selects an unlocked Module, THE Application SHALL display the list of Lessons within that Module.

### Requirement 2: Lesson Delivery — Multi-Sensory Typing Exercise

**User Story:** As a Learner, I want to see a word, hear it spoken, and type it, so that I reinforce spelling through visual, auditory, and kinesthetic channels simultaneously.

#### Acceptance Criteria

1. WHEN a Lesson begins, THE Display_Engine SHALL present the first word from the Word_List in a large, dyslexia-friendly font on screen.
2. WHEN a word is displayed, THE Audio_Engine SHALL automatically play the spoken British English pronunciation of that word.
3. WHEN the Learner presses the audio replay button, THE Audio_Engine SHALL replay the pronunciation of the currently displayed word.
4. WHILE the Learner is typing, THE Input_Handler SHALL display each typed character in real time beneath or beside the target word.
5. WHEN the Learner finishes typing a word and presses Enter, THE Input_Handler SHALL compare the typed input against the correct spelling from the Word_List.
6. WHEN the typed input matches the correct spelling, THE Display_Engine SHALL show a positive visual confirmation (e.g. green highlight, tick icon) and advance to the next word.
7. WHEN the typed input does not match the correct spelling, THE Display_Engine SHALL highlight the incorrect characters in a distinct colour and display the correct spelling alongside the Learner's attempt.
8. WHEN the Learner makes an incorrect attempt, THE Application SHALL allow the Learner to retype the word before advancing.
9. WHEN all words in a Lesson's Word_List have been completed, THE Application SHALL display a Lesson summary showing the Accuracy_Score and number of words practised.

### Requirement 3: Audio Support

**User Story:** As a Learner, I want to hear each word spoken clearly in British English, so that I can connect the sound of the word with its spelling.

#### Acceptance Criteria

1. THE Audio_Engine SHALL use British English pronunciation for all spoken words.
2. THE Audio_Engine SHALL play audio at a clear, moderate pace suitable for a child with dyslexia.
3. WHEN the Learner presses the audio replay button during a Lesson, THE Audio_Engine SHALL replay the current word's pronunciation without limit on the number of replays.
4. IF the audio file for a word is unavailable or fails to load, THEN THE Audio_Engine SHALL display a visible notification to the Learner indicating that audio is temporarily unavailable for that word.
5. THE Application SHALL provide a volume control accessible during Lessons.

### Requirement 4: Dyslexia-Friendly Visual Design

**User Story:** As a Learner with dyslexia, I want the application to use accessible fonts, colours, and spacing, so that I can read text comfortably without visual stress.

#### Acceptance Criteria

1. THE Display_Engine SHALL use a dyslexia-friendly font (e.g. OpenDyslexic or a comparable sans-serif font) as the default typeface.
2. THE Display_Engine SHALL render all lesson text at a minimum font size of 24 points.
3. THE Display_Engine SHALL use a high-contrast colour scheme with a soft, non-white background (e.g. cream or light pastel) to reduce visual stress.
4. THE Display_Engine SHALL apply generous line spacing (minimum 1.5x) and letter spacing (minimum 0.12em) to all displayed text.
5. THE Application SHALL allow the Learner to choose from at least three background colour options (e.g. cream, light blue, light green).
6. THE Application SHALL avoid flashing, strobing, or rapidly moving visual elements.
7. THE Display_Engine SHALL present one word at a time during typing exercises to minimise visual clutter.

### Requirement 5: Progress Tracking and Reporting

**User Story:** As a Learner (and supporting parent/teacher), I want to see my progress through the programme, so that I can understand how much I have achieved and what to work on next.

#### Acceptance Criteria

1. WHEN a Lesson is completed, THE Progress_Tracker SHALL record the Accuracy_Score, the date, and the time spent on that Lesson.
2. THE Progress_Tracker SHALL store all progress data locally on the device in a persistent data file.
3. WHEN the Learner navigates to the progress screen, THE Progress_Tracker SHALL display a summary showing completed Modules, completed Lessons, and average Accuracy_Score per Module.
4. THE Progress_Tracker SHALL display a visual progress indicator (e.g. progress bar or star rating) for each Module.
5. WHEN the Learner replays a previously completed Lesson, THE Progress_Tracker SHALL record the new attempt and retain the history of all previous attempts.
6. IF the local progress data file becomes corrupted or unreadable, THEN THE Application SHALL notify the Learner that progress data could not be loaded and create a new empty progress file without crashing.

### Requirement 6: British English Word Lists and Phonics Content

**User Story:** As a Learner, I want all words and content to use British English spelling, so that I learn the correct spelling conventions for my context.

#### Acceptance Criteria

1. THE Curriculum SHALL use British English spelling exclusively (e.g. "colour" not "color", "centre" not "center", "recognise" not "recognize").
2. THE Word_List for each Lesson SHALL contain between 5 and 20 words grouped by a common phonics pattern or spelling rule.
3. THE Application SHALL include contextual sentence examples for each word to support reading comprehension.
4. WHEN a word is displayed during a Lesson, THE Display_Engine SHALL optionally show a short sentence using that word in context, toggled by the Learner.

### Requirement 7: Keyboard Input and Typing Interaction

**User Story:** As a Learner, I want a clear and forgiving typing experience, so that I can focus on learning spelling without frustration from the interface.

#### Acceptance Criteria

1. THE Input_Handler SHALL accept standard keyboard input and ignore modifier keys (Ctrl, Alt, Shift combinations other than for capitalisation).
2. WHEN the Learner presses the Backspace key, THE Input_Handler SHALL delete the last typed character.
3. THE Input_Handler SHALL perform case-insensitive comparison when validating typed words against the Word_List.
4. WHILE the Learner is typing, THE Display_Engine SHALL provide a visual cursor indicating the current typing position.
5. THE Input_Handler SHALL ignore non-alphabetic key presses (except Backspace and Enter) during word typing exercises.

### Requirement 8: Session Management

**User Story:** As a Learner, I want to start, pause, and resume my learning sessions, so that I can learn at my own pace without losing progress.

#### Acceptance Criteria

1. WHEN the Learner launches the Application, THE Application SHALL present the option to continue from the last incomplete Lesson or start a new Session.
2. WHEN the Learner pauses or closes the Application mid-Lesson, THE Progress_Tracker SHALL save the current position within the Lesson.
3. WHEN the Learner resumes a paused Session, THE Application SHALL restore the Lesson to the exact word where the Learner left off.
4. THE Application SHALL operate entirely offline without requiring an internet connection after initial installation.

### Requirement 9: Local Data Persistence

**User Story:** As a Learner, I want my progress and settings to be saved locally, so that I do not lose my data between sessions.

#### Acceptance Criteria

1. THE Application SHALL store all Learner progress, settings, and session state in local files on the device.
2. THE Application SHALL use a structured data format (e.g. JSON) for storing progress and configuration data.
3. THE Application SHALL load saved progress and settings automatically on startup.
4. WHEN the Application serialises progress data to the local file, THE Application SHALL produce valid structured data that can be deserialised back into the same progress state (round-trip property).
5. IF the settings file is missing on startup, THEN THE Application SHALL create a default settings file and proceed with default configuration values.

### Requirement 10: Encouragement and Positive Reinforcement

**User Story:** As a Learner, I want to receive encouraging feedback as I learn, so that I stay motivated and feel positive about my progress.

#### Acceptance Criteria

1. WHEN the Learner types a word correctly on the first attempt, THE Display_Engine SHALL show a celebratory visual element (e.g. a star, thumbs-up icon, or brief animation).
2. WHEN the Learner completes a Lesson, THE Application SHALL display an encouraging message (e.g. "Well done!", "Great effort!").
3. WHEN the Learner completes a Module, THE Application SHALL display a special achievement notification acknowledging the milestone.
4. THE Application SHALL use only positive, supportive language in all feedback messages and avoid negative or discouraging phrasing.
5. WHEN the Learner makes repeated incorrect attempts at a word, THE Application SHALL offer a hint by highlighting the first incorrect letter position rather than displaying a failure message.
