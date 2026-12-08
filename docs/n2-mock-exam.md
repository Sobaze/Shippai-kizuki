# N2 written mock exam

Open **N2 mock** in the navigation, or follow the link from **Quiz**.
Choose **Paper 1, 2, or 3**. Each contains **75 newly authored questions** covering
the complete written side: 32 vocabulary, 22 grammar, and 21 reading. There are
225 questions in total. Listening is omitted.

The two additional papers retain the same format and timing but introduce fresh
questions and 24 distinct passages (including their text-grammar passages):

- **Paper 2:** seed exchange; practical notices; handover instructions, plain
  language, and scaling recipes; electronic-receipt viewpoints; preserving and
  updating records; shared-workroom booking conditions.
- **Paper 3:** mapping local sounds; deliveries, interviews, and reusable cups;
  trail maintenance, tactile exhibits, and bakery reservations; volunteer
  scheduling viewpoints; recommendation systems and personal choice; museum
  group-booking conditions.

Paper 1 keeps its original content and stable question IDs. Each paper has its
own answer key; history and results display the saved paper title.

## Format and pacing

The [official JLPT format](https://www.jlpt.jp/e/guideline/testsections.html)
assigns **105 minutes jointly** to N2 vocabulary, grammar, and reading. There
are no separate official reading or per-question deadlines. The item types
follow that reference; this paper's question counts and pacing are authored
study choices, not a guarantee of the question counts on a future examination.

| Group | Questions | Suggested group time |
| --- | ---: | ---: |
| Kanji reading | 5 | 2 min |
| Orthography | 5 | 2 min |
| Word formation | 5 | 2 min 30 sec |
| Words in context | 7 | 3 min 30 sec |
| Paraphrases | 5 | 3 min 30 sec |
| Usage | 5 | 4 min 30 sec |
| Grammar forms | 12 | 8 min |
| Sentence composition | 5 | 5 min |
| Text grammar | 5 | 9 min |
| Short reading passages | 5 | 10 min |
| Mid-size reading passages | 9 | 27 min |
| Integrated comprehension | 2 | 8 min |
| Thematic comprehension | 3 | 12 min |
| Information retrieval | 2 | 8 min |

The suggested split is **18 minutes vocabulary + 22 grammar + 65 reading**.
The UI also shows the group's budget divided by its question count as an
average question target. It is a guideline, not an individual cutoff. Reading
the passage is included: the first question for a shared passage will often
take longer than later questions. Review group times as well as individual times.

Questions and choices stay in paper order, including sentence-composition
fragments. The paper is fixed rather than generated anew on every attempt.
Difficulty is estimated N2 and can be refined after use. Raw accuracy is shown;
the app does not convert it to official scaled scores or predict pass/fail.
The notices describe fictional services.

### Underlined passage references

When a reading question asks about a specific expression, statement, or action,
the prompt can refer to **下線部** and the passage underlines that excerpt for
the current question. Whole-passage, comparison, and information-search items
can remain unmarked.

For future papers, set the question's optional `underline` field to the exact
excerpt as it appears in the passage. It must occur once; use a slightly longer
excerpt if the same phrase recurs. Choose the words the question refers to
(for example, the action whose reason is being asked), rather than marking
the line that explains the answer. Keep `evidence` separate for post-exam review.
The passage text itself stays plain text, and saved results retain the marking
from their original snapshot.

## Taking the paper

- **Timed:** one 105-minute countdown for the entire paper. At expiry the paper
  automatically submits, with unanswered items counted as incorrect.
- **Untimed:** no countdown deadline; total and individual times are still measured.
- Navigate forward/back, skip questions, change or clear answers, and flag items.
  The question navigator marks answered, unanswered, flagged, and current items.
- **Review & submit** shows remaining unanswered/flagged counts. It offers final
  submission, continuing the paper, or discarding the unfinished attempt without
  saving. The timer continues while this panel is open.
- Correct answers and English explanations appear after submission. Reading
  feedback includes verbatim evidence and a disclosure to reread the passage.
- Results show raw scores and time totals for each area and group, plus time
  per question. Review filters show incorrect/unanswered items or items above
  the average study target.

## Timing and recovery

`Date.now()` wall-clock timestamps define the deadline; interval callbacks only
refresh the display. Every answer, navigation, and finish action first settles
the clock, so late clicks cannot change an expired paper. A delayed callback or
restored tab caps recorded time at exactly the deadline. Repeated visits add to
the same question's time; all question times sum to the total elapsed time.

The draft lives in **sessionStorage in the current browser tab** and survives
refresh or navigation away and back. The clock does not pause while away.
Time away is attributed to the question left open, including passage reading
and deliberation in the navigator/submission panel. This is elapsed time, not
an eye-tracking measure of active concentration. Closing the tab can lose its
unfinished draft. A storage error is displayed if recovery is unavailable.

Completed drafts remain in the tab until returning to setup. If saving fails,
retry or reload to resubmit the same immutable attempt ID and timestamps.
The latest 20 saved exams are available from setup; reopening history uses the
stored full paper snapshot and does not create another attempt.

## Implementation

- `backend/internal/mockexam/n2-1.json`, `n2-2.json`, `n2-3.json`: original content,
  shared passages, answer keys, explanations, and study budgets. Restart Go
  after changing embedded content.
- `backend/internal/mockexam/exam.go`: catalog checks, public paper without
  answer keys/feedback, authoritative grading, and timing validation.
- `backend/internal/mockexam/routes.go`: paper/history/save endpoints.
- `frontend/src/features/mock-exam/exam.ts`: pure clock, navigation, recovery,
  and submission logic; `MockExamPage.tsx`: setup, session, review, and results.
- SQLite `mock_exam_attempts` stores immutable submissions and result snapshots.
  Its creation is additive; mock results do not update short-practice coverage,
  mistake queues, or Anki-derived scores.

Endpoints (browser requests add the Vite `/api` prefix):

```text
GET  /mock-exams
GET  /mock-exams/{formID}       # n2-1, n2-2, n2-3
POST /mock-exams/attempts
GET  /mock-exams/attempts
GET  /mock-exams/attempts/{id}
```

The server validates the full ordered response list, optional blank answers,
allowed choices, nonnegative integer times, timing sums, form version, and
deadline/completion reason. Identical saves return the original result; changed
contents under the same ID return 409. The saved paper includes the original
passages and feedback so history is independent of later content edits.
The paper list exposes metadata only. Loading a paper omits its answers,
explanations, and evidence. Submissions select the matching server-side paper;
responses from another paper are rejected. Existing Paper 1 drafts restore as
before; a Paper 2/3 draft reloads its own paper rather than defaulting to Paper 1.

Checks: `go test ./...`, `go vet ./...`, and frontend `npm test`, `npm run build`,
`npm run lint`. Browser verification covers all 75 items at 320px, shared
passages, flags/revisits, refresh, expiry, failed-save recovery, untimed practice
beyond 105 minutes, review filters, history, and desktop layout.
Expansion checks cover all 150 new questions, choosing/switching papers,
Paper 2/3 draft recovery, timed/untimed saves, paper-specific result titles,
and reopening historical snapshots. Content checks require 225 globally unique
IDs, 36 distinct passages across all papers, complete sentence-composition
answers, and evidence that occurs verbatim in reading passages.
