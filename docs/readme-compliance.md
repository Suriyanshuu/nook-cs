# README compliance map

Where each README rule lives in the code, and what checks it. "Test" means it fails CI if broken.
Items marked **v1.1** or **later** are in the README's own later lists (§15). Open decisions are in `open-questions-for-testers.md`.

## §1 Non-negotiables
| Rule | Where | Check |
|---|---|---|
| Same on every screen | `web/src/lesson/LessonPage.tsx` renders every lesson part | Test: Back/Next/Help/Settings boxes identical on every screen |
| Literal and complete | `web/scripts/lint-content.ts` | Test: content linter |
| Zero pressure | no timers, streaks, scores anywhere | Test: grep for `setTimeout`/`setInterval`; manual PR checklist |
| Learner control | `web/src/settings/` | Test: settings change only after Apply; Reset can be undone |

## §2 Hard bans
| Ban | How it is met | Check |
|---|---|---|
| Timers, streaks, leaderboards, lives | none built; days practised is a total, never a streak | PR checklist |
| Pop-ups, modals | confirmations are inline (`ConfirmButton`); forms use `noValidate` so the browser shows no validation bubbles | Test: no form without `novalidate` |
| Horizontal scrolling | code and tables wrap; code lines ≤ 60 characters | Test: 320 px, every lesson part, both views; linter |
| Panels out of sync | the Back/Next bar is fixed, it never lags or jumps | manual |
| Autoplay, sound by default | no media, no sounds | Test |
| Red, alarm signals | muted ochre `--not-yet`, ○ "Not this one." | Test: theme contrast |
| Timeouts, lost progress | 1-year rolling session; every step saved locally first | Test: refresh and offline |
| Grading on click | only `Check my answer` grades | Test |
| Guilt, nagging | "Welcome back" without a day count; no notifications | manual |
| Silent redesigns | `CHANGELOG-FOR-LEARNERS.md` + "What changed" note | PR checklist |
| Diagnosis questions | none; settings are UI preferences only | API test: unknown setting keys are dropped |
| Icon-only buttons | every icon has text | Test: every button and link has visible text |
| Trick questions | positive stems, no all/none of the above, NOT/EXCEPT | Linter |

## §3–§4 Tech and accessibility
| Rule | Check |
|---|---|
| WCAG 2.1 AA: contrast in every theme, text-spacing, page titles, form errors linked to fields | Test: `e2e/wcag.spec.ts` (axe across all themes, text-spacing, page titles) |
| WCAG 2.2 AA | Test: axe on home, module, every lesson part (both views), settings, help, how this works, account; dark and high contrast |
| 44 × 44 px targets, no exceptions | Test: every link, button and field on every page type and lesson part |
| 200% zoom, 1.4.12 spacing | Test: 320 px with text-spacing overrides and with Extra large text; no text cut off |
| Keyboard, focus | visible focus ring; focus moves to the result after Check my answer / Run the code. Test |
| Reduced motion | Test: no transition or animation runs |
| < 200 KB JS, Lighthouse ≥ 90 | `npm run size` (111 KB); Lighthouse mobile 98 on a lesson page (CI step) |

## §5 Visual design
| Rule | Where | Check |
|---|---|---|
| One main action per screen | `.primary`; bar Next is filled only when the screen has no task | Test: exactly one filled button, and it is the task on task screens |
| Themes × light/dark, follow OS | `web/src/settings/themes.ts` | Test: contrast for all 6 |
| Themes recolour diagrams; Soft filters images | SVG diagrams use theme classes; `[data-theme=soft] img` | Test |
| Decorative images hidden by default | the logo shows only when Decorative images is Show | manual |
| One font, no caps or italics | Atkinson Hyperlegible (+ Mono for code) | grep |
| Calm syntax theme, few low-saturation colours | `CodeBlock.tsx` + `code-string/number/keyword` tokens per theme | Test: highlighter; contrast for all 6 themes |
| Code wraps with a visible marker (↪) on each wrapped row | `.lc::before` mask in `index.css` | Test |
| Visuals explain, with caption and alt | `web/src/diagrams/`, content `diagram` | schema requires alt and caption |
| Most concept screens have a diagram, flow chart or table; a few rely on text or a table alone because a visual would only repeat the text (§16, e.g. safe-02 concept 2); many worked examples have a diagram or trace table; each figure has alt text and a caption | `web/public/figures/`, lesson `diagram` fields | Linter rules for figures; Test: `e2e/figures.spec.ts` |
| Module icon always with its title | 5 × 5 bit grid on module cards and module page | manual |
| Each icon means one thing | status: □ ◧ ■ →; feedback: ✓ ○ ℹ | manual |

## §6 Navigation
| Rule | Where | Check |
|---|---|---|
| Home = module list, fixed card fields, one labelled button on every card (a closed module: what opens it + "Go to Module 1: …") | `web/src/pages/Home.tsx` (`ClosedModule`) | Test |
| Skip all lessons in a module: confirmation says what happens, Undo until leaving the page | `ModulePage.tsx` | Test |
| Breadcrumb exactly `Modules > {module} > Lesson n`, position, step bar | `LessonPage.tsx` | Test: breadcrumb text; bounding boxes |
| Literal button labels | `web/src/strings/en.json` | linter scans UI strings |
| Autosave, resume, Welcome back (`Resume`, `Restart lesson`; refresher is v1.1) | `web/src/progress/`, `Home.tsx` | Test: refresh, offline, resume link |
| Say what happens next | before Check, Run, Apply and Skip | manual |
| Confirm and undo resets | Restart lesson, Reset settings, Delete account (confirm only), Put back the starting code ("Undo: bring back my code") | Test: settings undo; code undo |

## §7–§9 Content, lessons, feedback
| Rule | Check |
|---|---|
| Plain, literal, no idioms, no anthropomorphism (incl. expects / reads / "tell Python"), sentence length, synonyms, analogies only in Comparison | Linter (lessons, modules, glossary and UI strings) |
| One term per concept (for example "the computer is switched off") | content; glossary `doNotUse` |
| Terms defined before use, inside the module or in a module it builds on (`buildsOn`), including plurals and abbreviations (KB, MB, GB) | Linter |
| Inline term definitions without small targets | `WordsOnScreen` in `Prose.tsx` | Test |
| Each screen says what it is for | Test: purpose line on every part |
| Lesson schema + JSON Schema | `web/content/schema.ts`, `web/content/lesson.schema.json` (CI checks it is current) |
| Field names and types match the README `Lesson` type (`yourTurn.instructions: string`, `extra.body: string`, `diagram: { src, alt, caption }`); additions are optional (`yourTurn.steps`, `diagram.labels`, `predictRun.expectedOutput`, `concept.heading`) | `web/content/schema.ts`; validator |
| Concept 3–5 sentences (counted as sentences) | Linter rule `conceptSentenceIssues` (unit test) |
| 2–4 terms, 2–4 checks, 3 predict options | Schema |
| Diagram "placed beside the text" (§8) / "next to the sentence it explains" (§5) | Read as *directly next to in reading order*: the diagram comes immediately after the concept sentences, before the Comparison, unplugged and Words boxes. The text column is ~70 characters (31em); sharing it with a diagram would leave ~25 characters per line, so side by side is not used. `LessonPage.tsx` | Test: no element between text and diagram; text line ≥ 60 characters |
| Unlock after the previous Check, inside a module (every module is open, owner request); Skip this lesson / Test out | `isUnlocked`, `completeIfChecksDone` in `web/src/progress/progress.ts` | Unit test: every module opens on its first lesson; e2e: learner choice, unlock after Check, Test out |
| Correct answers vary in position (12 / 12 / 12) | lesson JSON | manual |
| You have finished: `Start next lesson`, `Back to modules` | `LessonPage.tsx` | Test: full lesson |
| Predict, then Run: expected vs actual side by side | `CodeTasks.tsx` (`Expected (your choice)` / `Actual output`) | manual |
| Two lesson views share answers | Test |
| Verdict → Why → Next; hint ladder; Show answer; I'm not sure | `QuestionCard.tsx`, `CodeTasks.tsx`; Test |
| Calm code errors, did not run vs ran differently | `web/src/runner/explainError.ts`; unit tests + Python e2e test |

## §10–§13 Settings, engagement, help, privacy
| Rule | Check |
|---|---|
| All settings rows with the README's exact option labels and defaults, preview, Reset, grouped | `web/src/settings/SettingControls.tsx`; Example theme, Language level, Media, Reminders shown as **v1.1** |
| Hints: On request / Offer after a wrong attempt (offers, never auto-shows) | Test |
| Before a check: number of questions, untimed, retryable, what is saved and what is recorded | `QuestionCard.tsx` | manual |
| Your turn feedback: Verdict → Why → Next action (Try again, hint button, "Change the code. Then press Run the code again.") | `CodeTasks.tsx` | Test |
| Focus mode hides everything except content, progress, Back, Next | Test |
| Anonymous settings counts, not for children | sent only for signed-in 18+ accounts; API test |
| Cumulative progress that never goes down | bit row on home; `mergeProgress` never lowers progress (unit test) |
| How this works (incl. typical time as a range) + optional preferences step | `HowItWorks.tsx` |
| Help on every page; focus mode hides the header only on lesson screens | `App.tsx`, `index.css` | Test |
| Help in the same place: glossary, I'm stuck, FAQ, contact with response time | `HelpPage.tsx` |
| Data minimisation, 18+ accounts, anonymous metrics | `api/app/main.py`; API tests |
| All UI text in a strings file | `web/src/strings/en.json` (no literal text in components) |
