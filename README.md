# Calm CS — Build Rules for an Autism-Friendly Learning Platform

> **For Claude Code (and any human contributor): read this whole file before writing code or lesson content.**
> These rules come from a research review of autism web-design guidance (W3C COGA, WCAG 2.2, AASPIRE, GOV.UK, National Autistic Society), eye-tracking and usability studies with autistic adults, participatory design workshops with autistic adults (Fabri), Irina Rusakova's overview "Designing for autistic people" (UX Collective, 2020), and computing-education research. When a rule here conflicts with a "common best practice" (streaks, growth hacks, A/B tests, playful copy), **this file wins**. If a request from the project owner conflicts with a rule here, point out the conflict and ask before going ahead.

---

## 1. What we are building

A self-paced web platform where autistic teens and adults learn basic computer-science fundamentals **on their own, without help**. The home page is a list of modules. The learner clicks a module, works through short lessons, and always knows where they are, how much is left, and what comes next.

**Design philosophy, in one line:** *consistency is the feature.* Build one calm, predictable default, then let each learner adjust it through settings. Autistic people differ widely, so **settings beat one fixed "autistic" design**.

### The four non-negotiables
1. **Same on every screen.** Same layout, same button positions, same words, same order — every lesson, every module.
2. **Literal and complete.** No implied steps, no idioms, no unexplained metaphors. Every instruction says exactly what to do and how to know it worked.
3. **Zero pressure.** No timers, streaks that reset, leaderboards, lives/hearts, pop-ups, surprise animations, or guilt messages.
4. **Learner control.** Colour theme, text size, motion, sound, pace, media type and gamification can all be changed by the learner, and nothing changes unless the learner changes it.

---

## 2. Hard bans (never ship these)

If you are about to add any of these, stop. They are banned even if requested casually — raise it with the owner instead.

| Banned | Why |
|---|---|
| Countdown timers, time limits, "speed" scoring (except an opt-in mode that is off by default) | Autistic adults respond more slowly but learn as well; timers add anxiety |
| Streaks that reset to zero, "Don't lose your streak!" | Streak loss is a top reason learners quit; all-or-nothing pressure |
| Leaderboards, rankings, public progress, comparison to others | Main source of pressure in learning apps |
| Lives / hearts / "game over" / limited attempts in practice | Fear of failure stops autistic learners from trying |
| Random or variable rewards, loot boxes, surprise animations, confetti | Unpredictability drives anxiety |
| Pop-ups, modals, chat bubbles, rating prompts, newsletter prompts during a lesson | "A single pop-up could be a crash to my whole flow"; about 40% of autistic people have an anxiety disorder |
| Horizontal page scrolling | Reported as unpleasant; also breaks on phones |
| Panels that scroll out of sync with the page (parallax, sticky sidebars that lag or jump) | Reported as disorienting by autistic users |
| Autoplaying video, audio or animation; carousels that move by themselves | WCAG 2.2.2; sensory overload |
| Flashing content (> 3 flashes/second) | WCAG 2.3.1 |
| Sounds by default (chimes, buzzers, background music) | Auditory sensitivity |
| Big red X, red screen flash, shaking inputs on wrong answers | Alarm signals; red read as danger |
| Session timeouts or losing progress on refresh / bad connection | Autistic inertia makes resuming very hard |
| Auto-advance, auto-grading on click, any change of context on focus/selection | WCAG 3.2.1 / 3.2.2; learner must press a button |
| Guilt or nagging notifications ("We miss you!", sad mascot, "You've been away 47 days") | Shame drives drop-out |
| Silent UI redesigns, A/B tests that move core controls, seasonal themes | Small UI changes measurably lower autistic users' comfort |
| Asking the learner whether they are autistic or for any diagnosis | Privacy + India DPDP; not needed |
| Puzzle-piece imagery; "suffers from", "special needs", "high/low functioning", cure language | Rejected by most autistic people |
| Cartoonish/childish styling for the whole app (primary colours, over-praise) | Infantilising for teens and adults |
| Icon-only buttons | Icons need text labels |
| "All of the above", NOT/EXCEPT questions, trick questions | Ambiguity is the main cause of wrong answers |

---

## 3. Tech defaults

Use these unless the owner has chosen otherwise (check `package.json` / existing code first).

- **Frontend:** React + TypeScript (Next.js or Vite). Semantic HTML first; ARIA only when HTML can't express it.
- **Styling:** CSS custom properties (design tokens, §5) so themes swap by changing tokens only.
- **Lesson content:** stored as structured data (JSON/YAML/MDX) that follows the lesson schema in §8. **Lessons are content, not code.** Never hand-build a lesson page; render every lesson through the same `LessonLayout`.
- **Progress storage:** autosave locally first (IndexedDB/localStorage, wrapped in try/catch) and sync to the server when online. A dropped connection must never lose progress.
- **Performance:** must work on a low-end Android phone on a slow connection (target: lesson page < 200 KB JS gzipped, usable on 3G). No heavy animation libraries.
- **Accessibility testing:** `axe-core` (via `@axe-core/playwright` or jest-axe) in CI, plus Playwright tests from §14.

---

## 4. Accessibility floor

- **WCAG 2.2 AA everywhere**, plus these **AAA** criteria, which matter most for this audience:
  - 2.4.8 Location (learner always knows where they are)
  - 2.2.6 Timeouts / 2.2.4 Interruptions (no timeouts, no interruptions)
  - 2.3.3 Animation from Interactions (motion can be turned off)
  - 3.2.5 Change on Request (nothing changes unless the learner asks)
  - 1.4.8 Visual Presentation (line length ≤ 80 chars, line-height ≥ 1.5, no justified text, user-selectable colours)
- Full keyboard support, visible focus ring, logical tab order.
- Click/tap targets **at least 44×44 px** (WCAG minimum is 24×24; we use 44).
- No drag-only interactions — always offer a click/keyboard alternative.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`.
- Text must still work at 200% zoom and with WCAG 1.4.12 spacing overrides.

---

## 5. Visual and sensory design

Clutter is the best-evidenced problem: autistic adults look at more irrelevant elements on busy pages and spend more effort to reach the same result. **Every visible element must serve the current task.**

### Layout
- One-column, left-aligned lesson content, generous white space and large margins, max content width ~70ch.
- Text areas clearly separated from other content (clear section boundaries, never text on top of an image).
- **One main call to action per screen** (usually `Next` or `Check my answer`). Secondary actions are visually quieter.
- On complex pages (settings, help), group related controls and show the most-used ones first; put the rest under a clearly labelled section, not a hidden menu.
- No sidebars of unrelated links, no textured/patterned backgrounds, no background images, no decorative illustrations (hide by default).
- **One toolbar only.** Navigation visible, not hidden in drop-downs or hamburger-only menus on desktop.
- Minimise vertical scrolling in step-by-step view: one concept per screen. Never require horizontal scrolling (see code blocks below).

### Colour
- **Default:** muted, analogous palette (soft blues/greens/neutrals) on an off-white background. Body text still **≥ 4.5:1 contrast**.
- Avoid neon, bright/saturated yellow (in one study autistic boys preferred yellow significantly less, likely because of its brightness; green and brown were preferred more), purple-on-green, and red used as decoration. Avoid large areas of very bright colour in general — brightness, not just contrast, causes overload.
- Status colours are muted and **always paired with text and an icon** (never colour alone).
- Provide themes (§10): **Soft (low contrast)**, **Standard**, **High contrast**, each in light and dark. Default follows the OS colour scheme.
- Themes apply to **everything**, including diagrams, illustrations and photos (e.g. the Soft theme lowers image saturation/brightness with a CSS filter), the way the National Autistic Society's calm/vivid switch does. Draw diagrams as SVG using theme tokens so they recolour automatically.

Starter tokens (adjust in testing; do not hard-code colours anywhere else):

```css
:root {
  --bg: #F7F7F4;          --surface: #FFFFFF;
  --text: #1F2A33;        --text-muted: #4A5560;   /* both ≥ 4.5:1 on --bg */
  --accent: #3D6E8F;      --accent-text: #FFFFFF;
  --border: #D5D9DC;      --focus: #2B5C7A;
  --ok: #3F7A5A;          --not-yet: #8A6D3B;      /* muted, never alarm-red */
  --code-bg: #F1F3F4;
  --font: system-ui, "Segoe UI", Roboto, Arial, sans-serif;
  --size-body: 1.0625rem; /* ~17px, user can go smaller or larger */
  --line-height: 1.6;
  --radius: 8px;
  --motion: 150ms;        /* set to 0ms when motion is off */
}
```

### Typography
- **One** plain sans-serif font, used everywhere. Do not change fonts between modules or releases.
- Body ~16–18 px, adjustable **smaller as well as larger** (some autistic users find large text cluttered).
- Left-aligned. No justified text. No ALL CAPS or italics for emphasis — use **bold** sparingly.

### Imagery
- Autistic adults in participatory workshops preferred **well-structured text over illustrations, infographics and videos**. They accepted visuals only when the visual gave information the text could not. So: text first, and a visual only when it explains something (a place-value table, a flowchart, a trace table, a step-by-step code visualiser).
- Every visual sits next to the sentence it explains, has a caption, and has alt text.
- Use simple, flat graphics. No stock photos, no decorative scenes.
- Each module may have **one** simple icon that stays the same everywhere that module appears, always shown with its text title (some learners find image-based options faster to scan than text lists).

### Motion and sound
- Animation minimal by default (simple fades ≤ 150 ms at most); **off** when the user or OS asks. Use animation only when it adds clear information (e.g. showing a value moving into a variable in the visualiser), never for decoration.
- No parallax, bouncing, sliding transitions, or confetti. Nothing moves that the learner cannot stop.
- Never hide important information behind hover — hover does not exist on touch screens. Hover may only add an optional extra detail.
- Sound **off by default**, with separate toggles for sound effects and narration.
- Algorithm/code visualisations start **only when the learner presses Play**, and always have Pause, Step forward, Step back.

### Icons
- Every icon has a visible text label. Each icon means exactly one thing across the whole app.
- No abstract metaphor icons (rocket = start, trophy = progress).

### Code blocks
- Calm syntax theme with few, low-saturation token colours. Consistent formatting and indentation in every example.
- Keep example code lines short (≤ 60 characters) so code blocks never need horizontal scrolling on a phone. If a line must be longer, wrap it visibly with a wrap marker rather than adding a horizontal scrollbar.

---

## 6. Navigation and predictability

### Structure (max 3 levels)
```
Modules (home)  >  Module  >  Lesson
```

### Home = module list
- The module list **is** the home page. Never land on a quiz, sign-up form or marketing carousel.
- Every module card shows the **same fields in the same order**:
  1. Title
  2. One-line literal description ("Learn how computers store numbers using only 0 and 1.")
  3. Number of lessons
  4. Time range ("About 40–60 minutes in total")
  5. Status: `Not started` / `In progress` / `Completed` (text + icon)
  6. One labelled button: `Start Module 2: Binary numbers` / `Continue Lesson 3` / `Review`

### Fixed lesson frame (identical on every lesson screen)
- Breadcrumb: `Modules > Binary numbers > Lesson 2`
- Position: `Lesson 2 of 5 · Part 3 of 6`
- Step bar showing done / current / remaining parts
- `Back`, `Next`, `Help`, `Settings` — **always in the same positions**. Never move the Next button.

### Buttons and labels
- Descriptive, literal labels: `Start Lesson 1: What is a bit?`, `Check my answer`, `Next lesson: Loops`.
- Never: `Go`, `Continue`, `Let's go!`, `Click here`.

### Saving and resuming
- Autosave continuously (every answer, every step).
- On return: `Resume where I stopped` with a one-line recap of where they were.
- After a long gap: neutral `Welcome back` — no count of missed days — offer: `Resume`, `2-minute refresher`, `Restart lesson`.

### Other rules
- Label optional content clearly: `Extra (optional)`.
- Show "what happens next" before it happens (e.g. "After this question you will see the answer and an explanation").
- Every action that deletes or resets something asks for confirmation and can be undone where possible.

### Changing the UI (process rule)
Every UI change has a cost for these users. Before changing any existing layout, label, font, colour or button position:
1. There must be a functional reason (not "freshening up").
2. Batch changes into planned releases; never ship silent tweaks.
3. Add a plain-language entry to `CHANGELOG-FOR-LEARNERS.md` and show a dismissible "What changed" note on next visit.
4. Never A/B test core navigation or lesson-frame controls.

---

## 7. Content style guide (for every word in the UI and lessons)

### Language rules
- **Literal and concrete.** Short sentences, one idea per sentence, 3–5 sentences per text block.
- **One term per concept, everywhere.** Pick "instruction" (or "statement") and use only that. If a synonym must appear later, write "X means the same as Y".
- **Define every technical term at first use**, giving the everyday meaning and the CS meaning, linked to the glossary. Watch for everyday words with CS meanings: memory, bug, string, run, save, cloud, file, loop, function, input.
- **No idioms:** dive into, under the hood, in a nutshell, boils down to, piece of cake, on the fly, a bunch of, wrap your head around, hit the ground running, etc.
- **No anthropomorphism:** not "the computer thinks / wants / knows / likes" → "the computer checks / stores / follows".
- **No judging words:** obviously, simply, just, easy, of course, everyone knows, "pretty easy, right?".
- **No sarcasm, jokes that rely on implied meaning, or excessive exclamation marks/emoji.**
- **Analogies are allowed only inside a labelled `Comparison` box that states where the analogy stops being true.**
- **Explain symbols explicitly** (`=` vs `==`, `0b1010`, brackets, quotes).
- **Spell out connections:** state what each screen is for ("After this screen you will be able to…").
- **Every instruction has an exact success criterion.** "Change the 3 on line 2 to 5. Press Run. 'Hello' should appear 5 times." — never "play around and see what happens".
- **Rules are deterministic.** State the rule, then list any exceptions explicitly. Avoid "it depends" without saying on what.
- **Invitational, not commanding, tone for optional things** ("You can try the Extra challenge"), clear and direct for steps.
- Default reading level: plain language. A "Simpler" language track is an optional setting (v1.1).

### Rewrite examples

| Don't | Do |
|---|---|
| "A variable is a box." | "A variable is a name the computer uses to store one value. **Comparison:** like a labelled box. **Difference:** a variable holds only one value at a time. Storing a new value removes the old one." |
| "Let's dive into loops!" | "This lesson teaches loops. A loop tells the computer to repeat some instructions." |
| "Play around with the code." | "Change the 3 on line 2 to 5. Press Run. 'Hello' should appear 5 times." |
| "`=` means equals." | "`=` means 'store this value'. It does not mean 'is equal to' as in maths." |
| "Oops! Wrong!" | "Not this one. 1011 in binary is 11, not 13: 8 + 0 + 2 + 1 = 11." |

### Content linter (build this — v1)
Create `scripts/lint-content.ts` that scans all lesson and UI-string files and **fails CI** on:
- Banned idioms / judging words (keep the list in `content/banned-phrases.json`).
- Anthropomorphic verbs after "computer"/"program" (thinks, wants, knows, likes, feels).
- Sentences over 25 words (warning) / 35 words (error).
- Glossary terms used in a lesson before they are defined in that lesson's `terms` section.
- Synonyms listed as "do not use" in `content/glossary.json` (e.g. using "command" when the chosen term is "instruction").
- Quiz items containing "all of the above", "none of the above", " NOT ", " EXCEPT ".
- Analogy keywords ("is like", "think of it as") outside a `comparison` block.

---

## 8. Lesson template (every lesson, same sections, same order, same names)

Answer the four structured-teaching questions on every lesson: **What do I do? How much is there? How do I know I'm finished? What happens next?**

| # | Section (fixed name) | Contents |
|---|---|---|
| 0 | **Header** (always visible) | `Module 2: Binary numbers · Lesson 3 of 5 · Part 1 of 6 · About 8–12 minutes`; step bar; Back / Next / Help / Settings |
| 1 | **In this lesson you will learn** | 2–3 concrete, checkable objectives ("You will be able to convert 1011 to a decimal number.") |
| 2 | **Quick recap** (optional, skippable) | 1–2 untimed, unscored questions on the previous lesson |
| 3 | **Words you will see** | 2–4 new terms: everyday meaning vs CS meaning, linked to glossary |
| 4 | **Concept** (1–3 screens, one concept each) | 3–5 short sentences + one functional diagram placed beside the text. Optional `Comparison` box. Optional unplugged activity ("Take 4 coins…") |
| 5 | **Worked example** | Every step labelled. For code: step-through visualiser (Next step / Previous step) showing values changing. Video only with captions + transcript |
| 6 | **Predict, then Run** | "What will this code print? Choose one." (3 options) → press Run → expected vs actual side by side |
| 7 | **Your turn** (guided) | Partly completed task: fill one blank or change one value. Exact success criterion. Hint ladder |
| 8 | **Check** | 2–4 untimed questions, one per screen, `Check my answer` button, unlimited retries, `Show answer` always available |
| 9 | **Extra (optional)** | Deeper dive or sandbox challenge, in the learner's chosen interest theme |
| 10 | **You have finished** | "You finished Lesson 3. You learned: [list]. Next: Lesson 4, Adding binary numbers (about 10 minutes). You can stop here. Your progress is saved." Buttons: `Start next lesson`, `Back to modules` |

Rules:
- Target **10–15 minutes and 3–7 screens per lesson** (an estimate — adjust after user testing).
- **Two views of the same lesson** (setting in §10): `Step by step` (default: one section per screen) and `Whole lesson on one page` (all sections on one scrolling page, same order, same headings). Research conflicts here: chunking helps many learners, but some autistic adults prefer all content about one subject on one page so they can scan it and process it at their own pace. Both views render from the same lesson data; progress and answers are shared between them.
- Time is always shown as a **range**, never as a countdown.
- Visuals must carry content (place-value tables, flowcharts, trace tables). No decorative images.
- Order concrete → visual → symbolic (e.g. binary: light switches/cards → place-value table → `1011`).
- Lessons unlock after the previous Check, but provide `Skip this lesson` / `Test out` so learners keep control.

### Lesson data schema (enforce with a TypeScript type + JSON Schema validation in CI)

```ts
type Lesson = {
  id: string;                    // "binary-03"
  moduleId: string;
  number: number;                // 3
  title: string;                 // literal: "Converting binary to decimal"
  timeRangeMinutes: [number, number];   // [8, 12]
  objectives: string[];          // 2–3 items, each starts with "You will be able to"
  recap?: Question[];            // optional, unscored
  terms: { term: string; everyday?: string; cs: string }[];  // 2–4
  concept: ConceptScreen[];      // 1–3 screens
  workedExample: Step[];
  predictRun?: { code: string; options: string[]; correctIndex: number; explanation: string };
  yourTurn: { instructions: string; starterCode?: string; successCriterion: string; hints: [string, string]; solution: string };
  check: Question[];             // 2–4
  extra?: { title: string; body: string; themed: boolean };
  finished: { learned: string[]; nextLessonId?: string };
};

type ConceptScreen = {
  text: string[];                // 3–5 sentences
  diagram?: { src: string; alt: string; caption: string };
  comparison?: { like: string; difference: string };   // the ONLY place analogies may appear
  unplugged?: string;
};

type Question = {
  stem: string;                  // positive wording, one question
  options: string[];             // 3–4, similar length
  correctIndex: number;
  whyCorrect: string;            // explanation shown after answering
  whyWrong: Record<number, string>;  // specific explanation per wrong option
  hint: string;
};
```

### Suggested starter modules (concrete → abstract)
1. What a computer does (input → process → output → storage)
2. Binary numbers (bits, bytes, converting)
3. Algorithms (step-by-step instructions, flowcharts)
4. Variables and values
5. Conditions (if / else)
6. Loops (repeat, for, while)
7. Functions (naming a group of instructions)
8. How the internet sends information (packets, addresses)

---

## 9. Feedback, quizzes and errors

### One feedback structure everywhere: **Verdict → Why → Next action**
```
○ Not this one.
1011 in binary is 11, not 13: 8 + 0 + 2 + 1 = 11.
[Try again]  [See a hint]  [Show the answer]
```
```
✓ Correct.
1011 is 8 + 0 + 2 + 1 = 11.
[Next question]
```
- Neutral signals: muted ✓ with "Correct", ○ with "Not this one". Text always present. No sound by default.
- Feedback is about the **task**, never the person ("Your loop stops at 10, as required", not "You're a genius!").
- Feedback stays **on screen next to the answer until dismissed**. No toasts that disappear.
- Progress is reported as **mastery** ("You can now convert binary to decimal"), not percentages or grades.

### Retries and hints
- Unlimited retries in practice and checks. No score penalty for hints or `Show answer`.
- Hint ladder: hint 1 → hint 2 → full worked solution.
- Never show a `FAILED` state.
- Before any check, tell the learner how it works: number of questions, untimed, retryable, whether anything is recorded.

### Question writing rules
- Positive stems. No NOT/EXCEPT, no double negatives, no "always/never" traps.
- 3–4 options of similar length; plausible distractors; no trick options.
- No "all of the above" / "none of the above".
- One question per screen; all needed information on that screen.
- Avoid words with two meanings.
- Include `I'm not sure — show me` as an option that leads to the explanation (not counted as wrong).
- Code tasks: state exact success criteria; accept equivalent answers (ignore irrelevant whitespace/case).
- Every item has a `Report a confusing question` link (opens a small inline form, not a pop-up).

### Code error messages (rewrite raw interpreter errors)
State **what happened, where, why, and how to fix it**, calmly:
```
Line 4: the closing bracket ) is missing.
print("hello"    ← here
Add ) after "hello". Then press Run again.
```
- Highlight the line. Show expected vs actual output side by side.
- Separate "The code did not run" from "The code ran, but the output is different".
- Never show raw stack traces or "SyntaxError: invalid syntax" alone (offer `Show technical details` as an expandable option).

---

## 10. Settings panel

Same corner on every page. Per user. Show a preview before applying. `Reset to default` button. Settings change **only** when the learner changes them — never auto-adapt silently.

| Setting | Options (**default**) |
|---|---|
| Theme | **Standard** / Soft (low contrast) / High contrast — each Light/Dark; **follow OS** |
| Text size | Small / **Medium** / Large / Extra large |
| Spacing | **Normal** / Wide |
| Line spacing | **1.6** / 1.8 / 2.0 |
| Lesson view | **Step by step** / Whole lesson on one page |
| Motion | **Minimal (follow OS)** / Off |
| Sound | **Off** / Sound effects on / Narration on |
| Focus mode | **Off** / On (hides everything except content, progress, Back, Next) |
| Decorative images | **Hide** / Show |
| Feedback detail | Brief / **Explained** |
| Hints | **On request** / Offer after a wrong attempt |
| Progress display | **Show progress** / Show badges and collection / Hide all game elements |
| Example theme | **General** / Trains / Music / Space / Games / Cricket / … |
| Language level | **Plain** / Simpler |
| Media | **Text first** / Show captioned video / Read aloud |
| Reminders | **Off** / Choose days, times and wording / Pause for N weeks |

Store settings as **UI preferences**, never as disability data.

Settings usage is also useful feedback: record **anonymous, aggregate counts** of which settings people change (e.g. "28% switched to Soft theme") to learn which defaults are wrong. Never link these counts to a person, and do not collect them for under-18 users unless that has been cleared legally (§13).

---

## 11. Engagement (without pressure)

The evidence-backed levers are **meaning** (interests), **competence** (visible cumulative progress, specific feedback) and **control** (settings, structured choice).

**Use**
- One obvious next step on every screen, plus optional choices ("structured autonomy").
- Cumulative progress that **never goes down**: concept map filling in, "12 of 30 lessons completed", "You've practised on 23 days" (total, not consecutive).
- Interest themes that reskin examples and datasets **without changing structure or gating access**. Interests give meaning; they are **never** rewards to earn or things taken away.
- Optional depth: `Extra` sections for learners who want to go deep.
- `Low-energy mode`: review only, or one short part.

**Use carefully (optional, hideable, off or calm by default)**
- Badges / concept collection: predictable, earned by learning, never by chance.
- A calm guide character that can be switched off and never shows disappointment.
- Opt-in community (later): asynchronous, moderated, interest-tagged, reading-only allowed.

**Reminders**
- Off by default. Learner chooses days, times and wording.
- Phrase as information: "Lesson 4 is ready when you are." One-tap `Pause reminders for 2 weeks`.

---

## 12. Onboarding and help

- **First visit:** a short, skippable, replayable `How this works` page stating: what a module contains, typical time as a range, that nothing is timed, that checks can be retried, what is saved, and where Help is. Then an optional preferences step (theme, text size, sound, example theme).
- **Never** ask about autism or diagnosis.
- **Help panel (every page, same place):**
  - Glossary (also available as inline term definitions)
  - `I'm stuck` checklist: re-read the hint → see the worked example → show the answer → skip and come back later
  - FAQ
  - Written contact form / email with a stated response time (no phone-only or chat-only support)
- **AI tutor:** not in v1. If added later: grounded only in course content, literal and concise register, clearly labelled as AI, flags uncertainty, `Report wrong answer` button, **never receives disability information**, and non-AI help always remains available.

---

## 13. Privacy, framing and India-specific rules

- **Data minimisation.** Collect only what is needed to save progress. No diagnosis, no disability field, no demographic profiling.
- **India DPDP Act + Rules (key obligations from 14 May 2027):** anyone under 18 is a child → verifiable parental consent required, and no tracking, behavioural monitoring, profiling or targeted ads for children.
  - v1 decision required: **launch 18+ only**, or offer a **no-account mode** with progress stored only in the browser. Do not build adaptive profiling for minors.
  - Flag to the owner: whether ordinary progress tracking counts as "behavioural monitoring" needs legal review.
  - **Before any public launch:** accounts currently use a self-declared "I am 18 or older" checkbox (marked `TODO(legal)` in the code). The DPDP rules on under-18 consent and on no behavioural monitoring of children (from 14 May 2027) need legal review first. Collect nothing beyond what is needed to save progress.
- **Analytics:** anonymous and aggregate only (completion, drop-off by screen, retries/hints/reveals per item). No third-party ad trackers.
- **Accessibility law:** RPwD Act 2016 and IS 17802 apply; WCAG 2.2 AA is the floor.
- **Framing:** market the platform as "clear, predictable, calm CS learning for anyone who learns best that way". Do not claim autistic people are "natural coders". Use identity-first language ("autistic people") by default in any copy that mentions autism, and test wording with Indian autistic users.
- **Localisation-ready:** keep all UI strings in a strings file (no hard-coded text) so Hindi and regional languages can be added later.

---

## 14. Definition of done

A feature or lesson is **not done** until all of these pass.

### Automated (CI must enforce)
- [ ] `axe-core` reports 0 violations at WCAG 2.2 AA on every page type (home, module, each lesson section, settings, help).
- [ ] Lesson JSON validates against the schema (§8).
- [ ] Content linter passes (§7).
- [ ] Playwright: with `prefers-reduced-motion: reduce`, no CSS animation/transition longer than 0 ms runs.
- [ ] Playwright: no `<video>`/`<audio>` has `autoplay`; no sound plays on page load or answer.
- [ ] Playwright: the Back / Next / Help / Settings controls have identical bounding boxes on every lesson screen (snapshot test).
- [ ] Playwright: refreshing mid-lesson returns to the same step with answers preserved; going offline and back loses nothing.
- [ ] Playwright: selecting a quiz option does **not** grade it until `Check my answer` is pressed.
- [ ] No `setTimeout`/`setInterval` that changes page content or navigates without user action (grep check + review).
- [ ] Every icon button has an accessible name **and** visible text.
- [ ] Playwright: at 320 px viewport width, no page (including code blocks) has horizontal scrolling (`document.documentElement.scrollWidth <= innerWidth`).
- [ ] Playwright: each lesson screen has exactly one primary-styled button.
- [ ] Switching themes recolours diagrams and applies the image filter (visual snapshot per theme).
- [ ] `Step by step` and `Whole lesson on one page` views render the same sections in the same order and share saved answers.
- [ ] Each theme passes contrast checks (Soft theme is the only one allowed below 4.5:1, and it is never the default).
- [ ] Lighthouse mobile performance ≥ 90 on a lesson page.

### Manual review checklist (put in the PR template)
- [ ] Does this screen look and behave exactly like the other screens of its type?
- [ ] Is every word literal? Any idioms, jokes, vague instructions, or undefined terms?
- [ ] Does the learner know: what to do, how much is left, how they know they're done, what's next?
- [ ] Does anything move, flash, play sound or appear without the learner asking?
- [ ] Is there exactly one main action on this screen? Does every image explain something the text cannot?
- [ ] Is there any pressure (time, loss, comparison, guilt)?
- [ ] Can the learner pause here and resume exactly here later?
- [ ] Does this change any existing UI? If yes, is there a functional reason and a learner changelog entry?
- [ ] Is any new data collected? If yes, is it needed, and is it safe for minors under DPDP?

---

## 15. Build order

**v1 (minimum to honestly call it autism-friendly)**
1. Design tokens + three themes × light/dark; settings panel (theme, text size incl. smaller, motion, sound, focus mode, hide gamification)
2. Module list home + identical module cards; fixed lesson frame; breadcrumbs; "Lesson X of N"
3. `LessonLayout` rendering the 11-section template from lesson data; schema validation
4. Autosave, resume, offline-tolerant saving, no timeouts
5. Feedback component (Verdict → Why → Next), hint ladder, Show answer, unlimited retries
6. Content style guide, glossary, content linter
7. How this works page + Help panel
8. Anonymous metrics + 2–3 question end-of-module survey (concrete questions, "Not sure" option, picture scale)
9. First two modules written and tested with paid autistic testers
10. CI checks from §14

**v1.1** — interest themes; step-through code/algorithm visualiser; captioned videos + transcripts; optional badges/collection; cumulative practice calendar; Welcome-back refresher; low-energy mode; Simpler language track; read-aloud; learner changelog flow.

**Later** — Blockly track for younger learners / learners with intellectual disability; transparent adaptive sequencing with an off switch (not for minors unless legally cleared); retrieval-grounded AI tutor; opt-in moderated community; verified parental consent flow; Hindi/regional localisation; formal pre/post evaluation.

---

## 16. Working with autistic testers (for the owner; Claude Code should support it)

- Pay autistic teens and adults as advisors from the start (varied profiles, including people with ADHD, dyslexia, intellectual disability, non-speaking people, and women).
- Send a written outline of every session in advance; start on time; keep to the stated length; allow stopping anytime with payment guaranteed.
- Offer remote sessions with cameras optional and a text-chat channel.
- Observe behaviour rather than relying on think-aloud; repeated failed actions point to usability problems.
- If many learners choose the same wrong option, suspect an ambiguous question before a hard concept.
- Claude Code: when building features, keep a `docs/open-questions-for-testers.md` list of decisions marked *inference — validate with users* (lesson length, colour defaults, guide character, hint timing).

---

## 17. When in doubt

Choose the option that is **more predictable, more literal, quieter, and gives the learner more control**. If still unsure, leave it out of v1 and add it to `docs/open-questions-for-testers.md`.