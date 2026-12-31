# Changelog

All notable changes to Learning Bytes. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/) as described in [docs/RELEASING.md](docs/RELEASING.md).

## [Unreleased]

## [1.8.3] - 2026-12-30
### Fixed
- Every quiz question's Hint and Reread now lead to the text that teaches the answer, opening the "Go deeper" fold when it sits inside one. Eight questions had no section before; three lessons gained a sentence that was missing.
- The chat's "Talking about" label writes two-word terms as you typed them, not joined together.
- Diagram labels no longer collide or spill out of their boxes in nine lessons, and the Spanner commit-wait diagram no longer starts with its labels piled up at the left edge.
- The Iceberg 101 footer links are styled, and the Storage trailer says seven lessons, matching the menu.
- Five lessons no longer scroll sideways on the smallest phones (320 px).

## [1.8.2] - 2026-12-30
### Fixed
- The chat finds two-word terms other lessons teach. "How do Kafka consumer groups work" was refused because the words were read only as `consumergroup`.
- "Explain this" explains a short section at the top of the screen instead of the one after it.

## [1.8.1] - 2026-12-30
### Fixed
- "Explain this" in the chat explains the section on screen. On lessons with a "True about what?" story it always explained the story. (#57)

## [1.8.0] - 2026-12-30
### Added
- Two short videos with captions and a transcript: a 30 s Storage track trailer on the object storage lesson and a 60 s "Which commit won?" explainer on the Delta Lake lesson. Nothing downloads until play; `node video/render.mjs` re-renders them (#33)
- The chat knows which section you are reading: ask "Explain this" or "What is this section about?", or use the new suggestion chip (#32)

### Changed
- Deploys wait for a mobile Lighthouse check of the home page and the three pilot lessons: accessibility and best practices must score 90 or more, and a repeated accessibility failure blocks. Performance only warns (#34)
- A course-wide chat question loads a small index and only the lessons it needs, about half the download it was. Answers are unchanged on a 220-question comparison (#32)

### Fixed
- Dimmed code lines and the vector index setting cards keep readable contrast, and the Delta log figure keeps its title for screen readers.
- Hint and Reread open the section that teaches the answer. Each quiz question now names its section, so the choice no longer depends on word matching, motion settings or page load. Where no section teaches it, Hint says so (#35)

## [1.7.2] - 2026-12-30
### Fixed
- The track list on the home page shows its cards, badges and page counts again. The v1.7.0 rebuild had dropped their styles. A new test fails if home page markup uses a class that no stylesheet defines.

## [1.7.1] - 2026-12-30
### Changed
- Course nav, code block and chat code is loaded from seven shared files instead of being copied into every page, about 197 KB less per lesson and cached after the first one. `scripts/stamp_shared.py` stamps their versions and fails the build if a page misses one (#46)

## [1.7.0] - 2026-12-23
### Added
- "True about what?" stories on nine more lessons, so order 4217 now runs through all twelve floors: HTTP APIs, Cosmos DB, exactly-once, warehouses compared, Airflow, lineage, IAM, feature stores and connecting customer data. Each has a SAYS/IS table, one guess before the explanation, a repair with its price, and links to the floor before and after. Scenes, times and figures are labelled as an illustrative composite.
- Home page: a lift with twelve floors, one per system, each with what that system can and cannot say. It is a plain list without JavaScript. A line says when review questions are due.
- Reference sections on lesson pages (clouds, numbers, incidents, interview) fold to their heading. They open from a link, on scroll or focus, and in print. Sections with form controls or a simulator stay open.

### Changed
- Home page rebuilt around the lift; the six stages and five paths are now under "Choose a route".
- Hero text on the lessons with new stories is shorter and leads with the symptom.
- Hints used on a question are remembered across a reload in the same tab.
- The end-of-lesson card also offers the next lesson when it recommends going back.
- Simulator verdicts can be marked with `data-verdict`.
- The three earlier story lessons were tightened to match the new ones.
- Front end of the agent app (FDE 11): the engineer is now Anika Rao, because Priya is a different person in the order 4217 story.
- Chat data on the edited pages and the home page points at the new positions of moved text. The new story sections are not indexed for chat yet.

### Removed
- Home page: the learning map and the seven-stop order row.

### Fixed
- Keyboard focus is no longer lost when a quiz disables the answered button or a step button is disabled.
- Printed timelines show every step.
- query-03: the Fabric "throttled at noon" incident used a load far too small to throttle an F64; its numbers now add up.

## [1.6.0] - 2026-12-22
### Added
- "True about what?" story pilots: order 4217 at Kestrel Lifts followed through three lessons (Delta Lake log, managed Spark, vector indexes), each with a SAYS/IS table, a guess and reveal, and a guard with code; a story strip merged into "Before this"; the course chat knows the new sections (#31, #41)

## [1.5.0] - 2026-12-22
### Added
- Roadmap with analysis of the course and 15 accepted decisions, in `docs/roadmap.md` (#26)
- On-device learner model: review scheduling (FSRS-6), skill estimates (BKT), a recommended next lesson with its reason, a review block on the home page, an end-of-lesson card, hints, a "Your data" panel with export, import and clear, and a "Before this" prerequisite strip. Nothing leaves the browser. (#28, #30)
- Learner model unit tests run in CI before deploy (#28)
- Changelog, release process (docs/RELEASING.md), issue and pull request templates (#40)

### Fixed
- Content, accessibility and quiz fixes found by the roadmap analysis (#27, #29)

## [1.4.1] - 2026-12-19
### Fixed
- stream-01: Kafka dates and defaults checked against the 4.4 docs; unconfirmed `leader.imbalance` default removed
- engines-05: moved Fabric native execution engine link updated
- Iceberg primer: read-path diagram in the wrap-up
- Learning audit: remaining flagged claims and bot-blocked links checked (#25)

## [1.4.0] - 2026-12-19
### Added
- Iceberg primer: six-question check-yourself quiz, also in the Ask widget's quiz mode (#24)
### Fixed
- Course-wide Ask chat data synced with the reworked lessons; the build now fails when it drifts (#22)
- Databricks Runtime and Spark versions stated the same way across three engine lessons (#22)
- Five dead links repointed; agents lesson cost story labelled as a composite (#23)

## [1.3.0] - 2026-12-19
### Added
- Shared lesson visual components and a course learning audit (#9)
### Changed
- Ten lessons reworked around diagrams, interactive visuals and real incidents, with every number checked against its source (#10 to #21)

## [1.2.2] - 2026-12-17
### Fixed
- fde-12 hero caption no longer runs past the figure edge (#8)

## [1.2.1] - 2026-12-17
### Added
- Chat bot answers "which lessons cover X" and track questions with lesson links
### Fixed
- Card names no longer show a glued number prefix

## [1.2.0] - 2026-12-17
### Changed
- Smarter in-browser chat bot: better ranking, multi-part questions, follow-ups, typo correction, honest "not covered" answers

## [1.1.0] - 2026-12-17
### Added
- FDE lessons: Run the engagement (fde-12) and The front end of the agent app (fde-11)
### Changed
- Storytelling and fact-checking pass across 60 lessons

## [1.0.0] - 2026-12-17
### Added
- First release: 73 lessons across 12 tracks plus the Iceberg 101 primer

[Unreleased]: https://github.com/jthiruveedula/learning-bytes/compare/v1.8.3...HEAD
[1.8.3]: https://github.com/jthiruveedula/learning-bytes/compare/v1.8.2...v1.8.3
[1.8.2]: https://github.com/jthiruveedula/learning-bytes/compare/v1.8.1...v1.8.2
[1.8.1]: https://github.com/jthiruveedula/learning-bytes/compare/v1.8.0...v1.8.1
[1.8.0]: https://github.com/jthiruveedula/learning-bytes/compare/v1.7.2...v1.8.0
[1.7.2]: https://github.com/jthiruveedula/learning-bytes/compare/v1.7.1...v1.7.2
[1.7.1]: https://github.com/jthiruveedula/learning-bytes/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/jthiruveedula/learning-bytes/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/jthiruveedula/learning-bytes/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/jthiruveedula/learning-bytes/compare/v1.4.1...v1.5.0
[1.4.1]: https://github.com/jthiruveedula/learning-bytes/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/jthiruveedula/learning-bytes/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/jthiruveedula/learning-bytes/compare/v1.2.2...v1.3.0
[1.2.2]: https://github.com/jthiruveedula/learning-bytes/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/jthiruveedula/learning-bytes/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/jthiruveedula/learning-bytes/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/jthiruveedula/learning-bytes/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/jthiruveedula/learning-bytes/releases/tag/v1.0.0
