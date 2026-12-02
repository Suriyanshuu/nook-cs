# Open questions for testers

Decisions marked *inference — validate with users* (README §16, §17). Each one needs testing with paid autistic testers before it is treated as settled.

## Lesson design
- **Lesson length.** Lessons have 10–13 screens (one per part of the §8 template). README targets 3–7 screens. Test whether many short screens or fewer longer screens feel calmer. *Inference — validate with users.*
- **Time ranges** shown on lessons and modules (8–15 minutes per lesson) are estimates written before any testing.
- **Recap questions** are on one screen together (up to 2). Check questions are one per screen.
- **"Next" always works**, even before a check question is answered. This keeps learner control; test whether some learners expect it to be blocked.
- **Whole lesson on one page** marks a lesson completed when the learner presses Next, Start next lesson or Back to modules. In Step by step view, reaching the last part completes it. *Inference — validate with users.*
- **Whole lesson view** has many main actions on one page (one per question). The one-filled-button rule (README §5, §14) is enforced for Step by step view only.
- **Welcome back after a long gap** (14 days, an estimate) offers `Resume` and `Restart lesson`. The `2-minute refresher` is in the v1.1 list (README §15).
- **Lesson unlocking (changed 2026-10-20, owner request: "students can click and learn based on what they want to learn").** Every module is open, so the learner chooses the topic. Inside a module, a lesson opens after the Check questions of the lesson before it are answered (README §8), or after that lesson is completed, skipped or tested out. A module that uses words from other modules lists them in `buildsOn`; its page names and links those modules, and the content linter checks that every term is defined in the module or in a module it builds on. Answering a Check question wrongly still counts as answered. *Validate with users: is a link to the earlier module enough, or do learners who start in Module 6 get lost?*
- **Test out** opens a lesson's Check questions; answering every one correctly (or showing its answer) completes the lesson.

## Visual design
- **Two bars.** README §5 says "one toolbar only". The header (Modules, Help, Settings, Account) is the one toolbar. Back and Next sit in a fixed bar at the bottom of lesson screens because README §6 requires them in a fixed place. Test whether learners see this as one system or two toolbars.
- **Back/Next bar height on phones** is about 7 lines of body text tall, so destinations like "In this lesson you will learn" never get cut off, even with text-spacing overrides. Test whether this takes too much screen space.
- **Font: Atkinson Hyperlegible Next** (body) and **Atkinson Hyperlegible Mono** (code), self-hosted, in place of the README's `system-ui` starter. It is one plain sans-serif family made for legibility. Its zero has a slash (0), so 0 and O never look the same, which matters in a binary course. Test whether the slashed zero is helpful or distracting in ordinary numbers such as "40–55 minutes". *Inference — validate with users.*
- **Palette: muted green-teal with ochre** (README §5 says green and brown were preferred) in place of the README's blue starter tokens. All themes pass the contrast tests.
- **Bit motif.** Progress, the step bar and module icons are drawn as rows and grids of bit cells (filled = done). Module icons are 5 × 5 bit grids: a screen on a stand (Module 1) and the numbers 1 to 5 counting in binary (Module 2). Test whether learners recognise them, and whether they help scanning.
- **Colour defaults.** `--border` was darkened from the README starter `#D5D9DC` to `#7C8B88` so input borders meet WCAG 1.4.11 (3:1). Test whether this looks too heavy.
- **Soft theme** text contrast is about 3–4:1 by design. Test readability.
- **Main action styling.** Only the main action is a filled button. In the lesson bar, Next is filled unless the screen has its own main action (for example Check my answer); then Next is an outlined button in the same place. Test whether the change of fill on Next is noticed or confusing.
- **Diagrams** are drawn as SVG with theme colours: the input–process–output flow (Module 1, Lesson 2) and bit switches (Module 2, Lesson 1). They sit beside the text on wide screens and below it on phones (README §8). Test whether they help or add clutter (README §5: text first).
- **Syntax colours** in code: three muted token colours (text, numbers, keywords) plus muted comments, per theme. Test whether learners find them helpful or distracting.
- **Focus mode** applies on lesson screens (README §10: only content, progress, Back, Next). On every other page the header with Help, Settings and Account stays, so a learner leaves focus mode by pressing Back to the module page, then Settings. Test whether this is clear.
- **Words on this screen.** Inline term definitions (README §12) are a static box under each concept screen and worked-example step, listing the lesson's terms used in that text. There are no small tap targets in the text (README §4). Test whether the box helps or adds clutter.
- **Correct answer positions** are spread evenly over the option positions (12 / 12 / 12), in a fixed order.

## Hints and feedback
- **Hint timing.** Default is On request. "Offer after a wrong attempt" shows the line "A hint is available." after a wrong answer; the hint appears only when the learner presses See a hint. Test which default learners prefer.
- **Brief feedback** puts the explanation behind a Show the explanation button.

## Python
- **Pyodide download** (about 6–10 MB, once per visit, only after pressing Run the code). On 3G this can take a minute or more. Test whether the loading text is enough, and whether a "download Python now" button on the How this works page would help.

## Privacy and legal (needs legal review, not tester review)
- **18+ self-declaration** ("I am 18 or older" checkbox) is the only age check. Confirm this is enough under the India DPDP Act and Rules.
- **Where account data is stored.** Accounts, settings, progress, reports, contact messages, survey answers and counts are stored in Cloudflare D1 with an APAC location hint. A location hint is not a guarantee, so the data is not guaranteed to stay inside India. Legal review is needed under the DPDP Act (cross-border transfer rules). The owner accepted the APAC hint on 2026-10-21.
- **No-account mode.** Everyone can use all lessons without an account; progress and settings stay only in the browser. Some anonymous data is still sent: daily counts of views, retries, hints, shown answers and completions; question reports; contact messages; and end-of-module survey answers. None of these include a user id. Confirm this mode is acceptable for under-18 users.
- **Anonymous metrics** (daily counts per lesson part: views, retries, hints, answer reveals, completions; no user or session id). Confirm these do not count as "behavioural monitoring" of children under DPDP, given that under-18s may use the no-account mode.
- **Survey answers** are anonymous and not linked to accounts.
- **Settings-change counts** (README §10) are sent only for signed-in accounts, which are 18+ only, and store no user id. No counts are collected in no-account mode, because the age of those learners is unknown.

## Decisions from Fixes.md (owner audit)
- **Completing a lesson:** only when every Check question has an answer ("Check my answer" pressed, including "I'm not sure — show me") or its answer was shown. Showing the answer counts, because README §9 says there is no penalty for Show the answer. Skip stores `skipped`, shown as "Skipped", and opens the next lesson (README §8 "Skip this lesson").
- **Locks:** kept, because README §8 says "Lessons unlock after the previous Check". A locked lesson address redirects to the nearest open lesson, which says why.
- **"Resume" vs "Continue":** both kept. README §6 uses "Continue Lesson 3" on module cards and "Resume where I stopped" for returning, and Fixes.md says the README wins on conflicts.
- **Sound setting:** kept, because README §15 lists sound in the v1 settings panel. Its note says there are no sounds in this version. Later-version settings and "Show badges and collection" (badges are v1.1) are hidden.
- **Module icons:** unchanged. Every icon is a 5 × 5 grid, always next to the module title, and hidden from screen readers. The title carries the meaning, not the shape.
- **Compact lesson bar:** on phones and short screens, Back/Next show the label only; the destination stays in the accessible name. Test whether learners miss the visible destination.
