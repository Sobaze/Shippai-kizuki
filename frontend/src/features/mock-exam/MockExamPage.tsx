import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getExam, getExamPapers, getExamHistory, getExamResult, saveExam } from './api'
import { advance, DRAFT_KEY, entries, formatTime, restoreExam, startExam, submission, updateExam } from './exam'
import type { ExamForm, ExamQuestion, ExamResult, ExamRun, ExamSummary, ExamPaperSummary } from './exam'
import '../quiz/quiz.css'
import './mock-exam.css'

export function MockExamPage() {
  const [form, setForm] = useState<ExamForm | null>(null)
  const [papers, setPapers] = useState<ExamPaperSummary[]>([])
  const [paperId, setPaperId] = useState<string>(() => {
    try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null')?.formId ?? 'n2-1' } catch { return 'n2-1' }
  })
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [run, setRun] = useState<ExamRun | null>(null)
  const [review, setReview] = useState<ExamResult | null>(null)
  const [timed, setTimed] = useState(true)
  const [history, setHistory] = useState<ExamSummary[]>([])
  const [historyError, setHistoryError] = useState('')
  const [reviewing, setReviewing] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    getExamPapers(controller.signal).then(items => {
      if (controller.signal.aborted) return null
      setPapers(items)
      return getExam(paperId, controller.signal)
    }).then(f => {
      if (!f || controller.signal.aborted) return
      setForm(f)
      try {
        const raw = sessionStorage.getItem(DRAFT_KEY)
        if (raw) setRun(restoreExam(f, raw, Date.now()))
      } catch (e) { setError(`${e instanceof Error ? e.message : 'Could not restore your draft.'} You can discard the draft below.`) }
    }).catch(e => { if (!controller.signal.aborted) setError(e.message) })
    return () => controller.abort()
  }, [reload, paperId])

  useEffect(() => {
    if (run || review) return
    const controller = new AbortController()
    getExamHistory(controller.signal).then(setHistory).catch(e => { if (!controller.signal.aborted) setHistoryError(e.message) })
    return () => controller.abort()
  }, [run, review, reload])

  function setup() {
    try { sessionStorage.removeItem(DRAFT_KEY) } catch { /* An explicit new start also replaces the in-memory draft. */ }
    if (!papers.some(p => p.id === paperId)) setPaperId('n2-1')
    setRun(null); setReview(null); setError(''); setHistoryError(''); setReload(n => n + 1)
  }

  async function openReview(id: string) {
    setReviewing(true); setHistoryError('')
    try { setReview(await getExamResult(id)) } catch (e) { setHistoryError(e instanceof Error ? e.message : 'Could not load result.') } finally { setReviewing(false) }
  }

  return <>
    <header className="quiz-page-header"><p className="eyebrow">A full written rehearsal</p><h1>N2 mock exam</h1><p>文字・語彙、文法、読解 · Original paper · No listening</p><Link to="/quiz">← Short practice quizzes</Link></header>
    {error && <div className="quiz-card"><p className="quiz-error" role="alert">{error}</p><button className="quiz-secondary" onClick={setup}>{form ? 'Discard draft and return to setup' : 'Retry loading exam'}</button></div>}
    {review ? <ExamResults result={review} onSetup={setup} /> : form && run ? <ExamSession key={run.id} form={form} initial={run} onSetup={setup} /> : form && !error ? <>
      <section className="quiz-card quiz-intro" aria-labelledby="mock-intro">
        <p className="quiz-level">Estimated N2 · {form.title}</p><h2 id="mock-intro">The complete written paper</h2>
        <div className="quiz-exercise-select"><label htmlFor="mock-paper">Choose a mock paper</label><select id="mock-paper" value={paperId} onChange={e => { setForm(null); setError(''); setPaperId(e.target.value) }}>{papers.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select><p className="quiz-note">Each paper has fresh questions and passages, with the same format and pacing. Saved history identifies the paper you took.</p></div>
        <p>75 original questions: 32 vocabulary, 22 grammar, and 21 reading. Move freely between questions, leave answers blank, change them, and flag items to revisit. Answers and explanations appear only after submission.</p>
        <fieldset className="quiz-mode-fieldset"><legend>Choose your pace</legend><div className="quiz-modes quiz-practice-types">
          <label className={`quiz-mode-option${timed ? ' is-selected' : ''}`}><input type="radio" name="mock-pace" checked={timed} onChange={() => setTimed(true)} /><span><strong>Timed · 105 minutes</strong><small>One shared countdown; automatic submission at zero.</small></span></label>
          <label className={`quiz-mode-option${!timed ? ' is-selected' : ''}`}><input type="radio" name="mock-pace" checked={!timed} onChange={() => setTimed(false)} /><span><strong>Untimed</strong><small>No deadline; total and question times are still recorded.</small></span></label>
        </div></fieldset>
        <p>Suggested pacing: <strong>18 min vocabulary · 22 min grammar · 65 min reading</strong>. These are study guidelines, not official per-question limits. This paper uses fixed guidance so attempts are comparable.</p>
        <p className="quiz-note">The official N2 written section shares 105 minutes across vocabulary, grammar, and reading. This original paper follows the item types, but raw practice scores are not official scaled JLPT scores or pass predictions. Question counts can vary on the real test.</p>
        <p className="quiz-note">Refresh recovery works in this browser tab. Time continues while you are away, including on a hidden tab or another page. That time is counted against the question left open. Reading time is included in question time; shared passages often make the first question slower.</p>
        <details><summary>Paper structure and pacing guide</summary><ol className="mock-structure">{form.sections.map(s => <li key={s.id}><strong>{s.title}</strong> · {s.questions.length} questions · {formatTime(s.budgetSeconds * 1000)} total (about {formatTime(s.budgetSeconds * 1000 / s.questions.length)} per question, including reading)</li>)}</ol></details>
        <button className="quiz-primary" onClick={() => setRun(startExam(form, timed, Date.now(), crypto.randomUUID()))}>Start {timed ? '105-minute' : 'untimed'} mock exam</button>
      </section>
      <section className="quiz-card quiz-history"><h2>Mock exam history</h2><p className="quiz-note">Latest 20 attempts · Separate from short-practice coverage and Anki scores.</p>
        {historyError && <p className="quiz-error" role="alert">{historyError} <button className="quiz-secondary" onClick={() => { setHistoryError(''); setReload(n => n + 1) }}>Retry history</button></p>}
        {!historyError && history.length === 0 && <p>No saved mock exams yet.</p>}
        <ul className="mock-history">{history.map(h => <li key={h.id}><span>{h.title} · {new Date(h.completedAt).toLocaleString()} · {h.timed ? 'Timed' : 'Untimed'} · {h.correctCount}/75 · {formatTime(h.elapsedMs)}</span><button disabled={reviewing} className="quiz-secondary" onClick={() => openReview(h.id)}>Review saved exam</button></li>)}</ul>
      </section>
    </> : !form && !error ? <p role="status">Loading mock paper…</p> : null}
    <p className="quiz-sources">Format reference: <a href="https://www.jlpt.jp/e/guideline/testsections.html" target="_blank" rel="noreferrer">official JLPT sections, times, and item types</a>. All questions here are newly authored JLPT-inspired practice.</p>
  </>
}

function ExamSession({ form, initial, onSetup }: { form: ExamForm; initial: ExamRun; onSetup: () => void }) {
  const [run, setRun] = useState(initial)
  const [storageError, setStorageError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const all = entries(form)
  const { section, question } = all[run.active]
  const answered = run.responses.filter(r => r.selectedAnswer !== '').length
  const elapsed = run.lastAt - run.startedAt
  const ended = run.completedAt !== undefined

  useEffect(() => {
    if (ended) return
    const tick = () => setRun(r => advance(r, form, Date.now()))
    const timer = window.setInterval(tick, 500)
    window.addEventListener('focus', tick)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); window.removeEventListener('focus', tick); document.removeEventListener('visibilitychange', tick) }
  }, [form, ended])

  useEffect(() => {
    Promise.resolve().then(() => sessionStorage.setItem(DRAFT_KEY, JSON.stringify(run))).catch(() => setStorageError('Browser storage is unavailable. Keep this page open until your completed exam is saved; refresh recovery is unavailable.'))
  }, [run])

  useEffect(() => { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: 'start' }) }, [run.active, ended])

  function act(action: Parameters<typeof updateExam>[3]) { setRun(r => updateExam(r, form, Date.now(), action)) }

  if (ended) return <>
    <CompletedExam run={run} onSetup={onSetup} />
    {storageError && <p className="quiz-error" role="alert">{storageError}</p>}
  </>

  return <>
    <section className="mock-clock quiz-card" aria-label="Exam progress"><strong role="timer" aria-label={run.timed ? 'Time remaining' : 'Time elapsed'}>{formatTime(run.timed ? form.limitSeconds * 1000 - elapsed : elapsed)} <small>{run.timed ? 'remaining' : 'elapsed'}</small></strong><span>{answered}/{all.length} answered · {run.flagged.filter(Boolean).length} flagged</span><button className="quiz-secondary" onClick={() => setConfirm(c => !c)}>Review & submit</button></section>
    {storageError && <p className="quiz-error" role="alert">{storageError}</p>}
    {confirm && <section className="quiz-card mock-submit" aria-labelledby="mock-submit-heading"><h2 id="mock-submit-heading">Submit your paper?</h2><p>{all.length - answered} unanswered · {run.flagged.filter(Boolean).length} flagged. Unanswered items count as incorrect. Submission ends the paper and reveals answers. The clock is still running.</p><div className="mock-actions"><button className="quiz-primary" onClick={() => act({ type: 'finish' })}>Submit exam now</button><button className="quiz-secondary" onClick={() => setConfirm(false)}>Keep working</button><button className="quiz-cancel" onClick={onSetup}>Discard unfinished exam without saving</button></div></section>}
    <details className="quiz-card mock-navigator"><summary>Question navigator · answered ✓ · flagged ⚑</summary>{form.sections.map(s => <div key={s.id}><h3>{s.title}</h3><div className="mock-question-grid">{all.map((entry, i) => entry.section.id === s.id && <button key={entry.question.id} aria-label={`Question ${i + 1}${run.responses[i].selectedAnswer ? ', answered' : ', unanswered'}${run.flagged[i] ? ', flagged' : ''}`} aria-current={i === run.active ? 'step' : undefined} className={`quiz-secondary${run.responses[i].selectedAnswer ? ' mock-answered' : ''}`} onClick={() => { act({ type: 'navigate', index: i }); setConfirm(false) }}>{i + 1}{run.responses[i].selectedAnswer ? ' ✓' : ''}{run.flagged[i] ? ' ⚑' : ''}</button>)}</div></div>)}</details>
    <section className="quiz-card quiz-question paper-surface mock-question" aria-labelledby="mock-question-heading">
      <p className="quiz-note">{form.title} · {section.title} · Question {run.active + 1} of {all.length}</p>
      <p className="mock-instructions" lang="ja">{section.instructions}</p>
      <p className="quiz-note">Study guide: {formatTime(section.budgetSeconds * 1000)} for this group; about {formatTime(section.budgetSeconds * 1000 / section.questions.length)} per question including passage reading. On this question: {formatTime(run.responses[run.active].spentMs)}.</p>
      {question.passage && <article className="quiz-reading-passage"><h3 lang="ja">{question.passage.title}</h3><ExamPassageText question={question} /></article>}
      <h2 className="mock-prompt" id="mock-question-heading" ref={heading} tabIndex={-1} lang="ja">{question.prompt}</h2>
      <fieldset className="quiz-choice-fieldset"><legend>Select one answer</legend><div className="quiz-choices">{question.choices.map((choice, i) => <label className={`quiz-choice${run.responses[run.active].selectedAnswer === choice ? ' is-selected' : ''}`} key={`${question.id}-${choice}`}><input type="radio" name="mock-answer" value={choice} checked={run.responses[run.active].selectedAnswer === choice} onChange={() => act({ type: 'answer', answer: choice })} /><span lang="ja">{i + 1}. {choice}</span></label>)}</div></fieldset>
      <div className="mock-actions"><button className="quiz-secondary" onClick={() => act({ type: 'answer', answer: '' })} disabled={!run.responses[run.active].selectedAnswer}>Clear answer</button><button className="quiz-secondary" aria-pressed={run.flagged[run.active]} onClick={() => act({ type: 'flag' })}>{run.flagged[run.active] ? '⚑ Unflag' : 'Flag for review'}</button></div>
      <div className="mock-actions"><button className="quiz-secondary" disabled={run.active === 0} onClick={() => act({ type: 'navigate', index: run.active - 1 })}>← Previous</button>{run.active < all.length - 1 ? <button className="quiz-primary" onClick={() => act({ type: 'navigate', index: run.active + 1 })}>Next / skip →</button> : <button className="quiz-primary" onClick={() => setConfirm(true)}>Review & submit</button>}</div>
    </section>
  </>
}

function ExamPassageText({ question }: { question: ExamQuestion }) {
  const text = question.passage?.text ?? ''
  const target = question.underline
  const start = target ? text.indexOf(target) : -1
  return <p className="quiz-passage-text" lang="ja">{target && start >= 0
    ? <>{text.slice(0, start)}<u className="mock-passage-underline">{target}</u>{text.slice(start + target.length)}</>
    : text}</p>
}

function CompletedExam({ run, onSetup }: { run: ExamRun; onSetup: () => void }) {
  const [input] = useState(() => submission(run))
  const [state, setState] = useState<{ status: 'saving' } | { status: 'saved'; result: ExamResult } | { status: 'error'; message: string }>({ status: 'saving' })
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    saveExam(input, controller.signal).then(result => { if (!controller.signal.aborted) setState({ status: 'saved', result }) }).catch(e => { if (!controller.signal.aborted) setState({ status: 'error', message: e.message }) })
    return () => controller.abort()
  }, [input, retry])
  return <>
    {state.status === 'saving' && <p role="status">Saving and grading your exam…</p>}
    {state.status === 'error' && <section className="quiz-card"><p className="quiz-error" role="alert">{state.message} Your completed answers and timings are retained in this tab. Retry with the same attempt ID.</p><button className="quiz-primary" onClick={() => { setState({ status: 'saving' }); setRetry(n => n + 1) }}>Retry saving exam</button></section>}
    {state.status === 'saved' && <><p className="quiz-save-success">Exam saved.</p><ExamResults result={state.result} onSetup={onSetup} /></>}
  </>
}

function ExamResults({ result, onSetup }: { result: ExamResult; onSetup: () => void }) {
  const { form, submission: run } = result
  const all = entries(form)
  const elapsed = run.completedAt - run.startedAt
  const [filter, setFilter] = useState<'all' | 'missed' | 'slow'>('all')
  return <section className="quiz-card mock-results" aria-labelledby="mock-result-heading">
    <p className="quiz-level">{form.title} · {run.timed ? 'Timed' : 'Untimed'} · {run.reason === 'timeout' ? 'Time limit reached — auto-submitted' : 'Submitted'}</p><h2 id="mock-result-heading">Mock exam results · {result.correctCount} / {all.length}</h2>
    <p>{new Date(run.completedAt).toLocaleString()} · Total time <strong>{formatTime(elapsed)}</strong> · {run.responses.filter(r => !r.selectedAnswer).length} unanswered</p>
    <p className="quiz-note">Raw practice accuracy; not a JLPT scaled score or pass prediction. Time includes passage reading and time away from the page, attributed to the question left open.</p>
    <dl className="quiz-intro-facts">{(['vocabulary', 'grammar', 'reading'] as const).map(area => {
      const rows = all.map((entry, i) => ({ ...entry, response: run.responses[i] })).filter(row => row.section.area === area)
      return <div key={area}><dt>{area[0].toUpperCase() + area.slice(1)}</dt><dd>{rows.filter(row => row.question.answer === row.response.selectedAnswer).length} / {rows.length} · {formatTime(rows.reduce((sum, row) => sum + row.response.spentMs, 0))}</dd></div>
    })}</dl>
    <h3>Group pacing</h3><div className="quiz-history-scroll"><table><thead><tr><th>Group</th><th>Score</th><th>Time spent</th><th>Study target</th></tr></thead><tbody>{form.sections.map(s => {
      const rows = all.map((e, i) => ({ ...e, response: run.responses[i] })).filter(e => e.section.id === s.id)
      return <tr key={s.id}><td>{s.title}</td><td>{rows.filter(r => r.question.answer === r.response.selectedAnswer).length}/{rows.length}</td><td>{formatTime(rows.reduce((sum, r) => sum + r.response.spentMs, 0))}</td><td>{formatTime(s.budgetSeconds * 1000)}</td></tr>
    })}</tbody></table></div>
    <div className="mock-actions"><button className="quiz-primary" onClick={onSetup}>Back to exam setup</button><label>Review questions <select value={filter} onChange={e => setFilter(e.target.value as typeof filter)}><option value="all">All questions</option><option value="missed">Incorrect / unanswered</option><option value="slow">Above average study target</option></select></label></div>
    <p className="quiz-note">The per-question target is the group's budget divided by its question count, not a hard limit. Compare whole passage groups too: first questions include more reading time.</p>
    <ol className="mock-feedback">{all.map(({ section, question }, i) => {
      const response = run.responses[i]
      const correct = response.selectedAnswer === question.answer
      const target = section.budgetSeconds * 1000 / section.questions.length
      if ((filter === 'missed' && correct) || (filter === 'slow' && response.spentMs <= target)) return null
      return <li className="paper-surface" key={question.id} value={i + 1}>
        <h3>{i + 1}. {correct ? 'Correct' : response.selectedAnswer ? 'Incorrect' : 'Unanswered'} · {formatTime(response.spentMs)} <small>(guide {formatTime(target)})</small></h3><p className="mock-review-prompt" lang="ja">{question.prompt}</p>
        <p>Your answer: <span lang="ja">{response.selectedAnswer || '—'}</span><br />Correct answer: <strong lang="ja">{question.answer}</strong></p>
        <p className="mock-explanation">{question.explanation}</p>{question.evidence && <blockquote lang="ja">{question.evidence}</blockquote>}
        {question.passage && <details><summary>Read passage again</summary><h4 lang="ja">{question.passage.title}</h4><ExamPassageText question={question} /></details>}
      </li>
    })}</ol>
  </section>
}
