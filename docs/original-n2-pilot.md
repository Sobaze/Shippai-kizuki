# Original N2 practice

Open **Quiz → JLPT practice** and choose **Kanji exercises** or
**Reading comprehension**. Original sets are grouped first in the selector;
the eleven user-supplied kanji exercises remain under “Supplied exercise sets”.

| Set | Focus | Questions |
| --- | --- | ---: |
| Original Kanji 1 — Work and decisions | Three readings + three spellings | 6 |
| Original Kanji 2 — Results and cooperation | Three readings + three spellings | 6 |
| Original Kanji 3 — Travel and public services | Three readings + three spellings | 6 |
| Original Kanji 4 — Products and preparation | Three readings + three spellings | 6 |
| Original Kanji 5 — Research and practical use | Three readings + three spellings | 6 |
| Original Kanji 6 — Applications and interviews | Three readings + three spellings | 6 |
| Original Kanji 7 — Health and materials | Three readings + three spellings | 6 |
| Original Kanji 8 — Data and production | Three readings + three spellings | 6 |
| Original Reading 1 — Rethinking meetings | Main point and cause/reason | 2 |
| Original Reading 2 — Beyond the numbers | Writer's position and implied purpose | 2 |
| Original Reading 3 — Course information | Eligibility, deadlines, and conditions | 2 |
| Original Reading 4 — Learning before the answer | Teacher's intention and main point | 2 |
| Original Reading 5 — Two views on participation | Shared views and differing priorities | 2 |
| Original Reading 6 — Bicycle rental conditions | Combined fees, return rules, and cancellation | 2 |

These are original, untimed, JLPT-inspired sets targeting N2 practice. They are
an expanding bank that began as a small pilot, not official exam questions or a
full mock exam. The course and bicycle-rental notices describe fictional services.
The bank now has **eight kanji sets and six reading sets: 60 questions total**.

The November 17 expansion adds **Kanji 3–5** and **Reading 4–6**, with 24 new
questions and 18 previously unused kanji targets. Existing set IDs and content
are retained so earlier scores and progress continue to make sense. Sets are
fixed authored exercises; fresh variations come from choosing a new set rather
than regenerating the same question whenever it is opened.

The November 23 expansion adds **Kanji 6–8**, with 18 new questions/targets.
The full written [mock exams](n2-mock-exam.md) are separate 75-question papers.

## Content choices

The initial twelve kanji targets are:
対策, 能率, 見直す, 方針, 応対, 工夫, 比較的, 実績, 妥当, 調整, 活躍, 応援.
The next eighteen are 往復, 期限, 臨時, 片道, 免税, 乗換, 修繕, 調節, 湿度,
基準, 包装, 予備, 観測, 実用, 増減, 統一, 貯蔵, 応用.
Kanji 6–8 add 申請, 手続き, 面接, 募集, 承る, 応接, 保健, 診断, 消毒,
乾燥, 蒸発, 循環, 測定, 統計, 複数, 縮小, 延長, 製作. All 48 targets are
distinct and their source word/reading pairs are checked offline against the
existing estimated-N2 vocabulary data in `n2.audit.json`.
Sentences and explanations are newly written for the app. Spelling choices can
include real homophones, such as 調整 / 調製, where the sentence selects the
appropriate meaning.

Reading questions and options are in Japanese. The passages use connected
argument, contrast, and practical conditions rather than isolated vocabulary.
Each reading set has two questions sharing the same complete passage, with four
distinct options and one selected answer. The comprehension keys for Reading
1–6, before choice shuffling, are `[2,3]`, `[1,4]`, `[2,4]`, `[4,2]`, `[1,3]`,
and `[3,1]`. Reading 5 presents two labelled opinions within one passage to
practise comparing agreement and priorities.

Every original question includes an English explanation. Comprehension feedback
also quotes supporting Japanese text verbatim from the passage and offers a
“Read passage again” disclosure. Explanations/evidence are not rendered during
the active questions. Reading sets use a long-form layout and a single-column
results list; word-level practice retains its larger kanji-choice presentation.

## Progress and review

- Complete the whole selected set: six or two questions, respectively.
- Full restarts preserve authored question order and shuffle choices.
- Saved snapshots include passages, evidence, explanations, and chosen answers.
- Review restores the source practice category and set as the restart target.
- Coverage and queues focus on the selected set; the all-exercise toggle includes
  other named sets. The two-consecutive-correct rule still works per question ID.
- Cancelling does not save a partial result. Retries have their own score.

## Implementation and checks

`backend/internal/quiz/data/original-n2.json` is the authored source, embedded at
startup with the other catalogs. Pools have `category: "kanji"` or
`"comprehension"` and `original: true`. The exercise list supports
`GET /quiz/exercises?level=N2&category=comprehension` (or `kanji`) and includes
category, origin, size, and task-count metadata.

Comprehension snapshots use `task: "comprehension"`, a `passage` with `title` and
`text`, a question in `prompt`, `choices`/`answer`, and `explanation`/`evidence`.
They do not use word-target context or word examples; the existing API's word
example object is empty for this task. Validation requires evidence to occur in
the passage. New fields are omitted from old word snapshots when unused.

Named practice continues to use the existing stored `sentence` mode, so these
small sets fit the current schema and need no new database migration. Category
separation is explicit in the exercise list and UI.

From `backend/`, run `go test ./...` and
`node --test scripts/original-n2.test.mjs`; from `frontend/`, run `npm test`.
Checks cover N2 target membership, keys, complete passages/evidence, input
validation, actual set lengths, immutable feedback snapshots, grading/retries,
and category filtering. Browser checks cover the pilot and all six added sets
at 320px/1440px, feedback timing, saved category restoration, independent queues, clearing,
cancellation, and old Exercise 4 compatibility.
The latest expansion also checks all 18 targets in Kanji 6–8 in the browser,
including six-question saves, explanations, and exercise-specific coverage.
