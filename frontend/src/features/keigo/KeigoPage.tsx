import { useEffect, useRef, useState } from 'react'
import { recordQuizAnswer, shuffled } from '../quiz/quiz'
import type { QuizAnswer, QuizResult, QuizState } from '../quiz/types'
import { keigoSets } from './scenarios'
import type { KeigoQuestion } from './scenarios'
import { KeigoLessons } from './KeigoLessons'
import '../quiz/quiz.css'
import './keigo.css'

export function KeigoPage() {
  const [selectedId, setSelectedId] = useState(keigoSets[0].id)
  const [run, setRun] = useState<QuizState<KeigoQuestion>>({ status: 'ready' })
  const heading = useRef<HTMLHeadingElement>(null)
  const set = keigoSets.find(item => item.id === selectedId) ?? keigoSets[0]

  function start(questions: KeigoQuestion[]) {
    setRun({
      status: 'playing',
      questions: questions.map(question => ({ ...question, choices: shuffled(question.choices) })),
      answers: [],
    })
  }

  function backToSets() {
    setRun({ status: 'ready' })
    requestAnimationFrame(() => heading.current?.focus())
  }

  return (
    <>
      <header className="quiz-page-header">
        <p className="eyebrow"><span lang="ja">敬語</span> · Japanese honorific language</p>
        <h1>Learn keigo</h1>
        <p>Choose natural Japanese for the person, the relationship, and the situation.</p>
        {run.status === 'ready' && <a href="#keigo-practice">Jump to scenario quizzes ↓</a>}
      </header>
      {run.status === 'ready' && <>
        <KeigoLessons />
        <section className="quiz-card keigo-practice" aria-labelledby="keigo-practice">
          <h2 id="keigo-practice" ref={heading} tabIndex={-1}>Practice with scenarios</h2>
          <p>Choose the best response for the context and register described. Several options may be useful Japanese in a different situation. Explanations appear after the last scenario.</p>
          <fieldset className="quiz-mode-fieldset">
            <legend>Choose a set</legend>
            <div className="quiz-modes quiz-practice-types">
              {keigoSets.map(item => (
                <label key={item.id} className={`quiz-mode-option${selectedId === item.id ? ' is-selected' : ''}`}>
                  <input type="radio" name="keigo-set" checked={selectedId === item.id} onChange={() => setSelectedId(item.id)} />
                  <span><strong>{item.title}</strong><small>{item.description}</small></span>
                </label>
              ))}
            </div>
          </fieldset>
          <button type="button" className="quiz-primary" onClick={() => start(set.questions)}>Start {set.title}</button>
          <p className="quiz-note">10 scenarios per set · Untimed · Results available for this session</p>
        </section>
      </>}
      {run.status === 'playing' && (
        <ScenarioQuestion
          key={run.questions[run.answers.length].id}
          question={run.questions[run.answers.length]}
          position={run.answers.length + 1}
          total={run.questions.length}
          onAnswer={answer => setRun(current => recordQuizAnswer(current, answer))}
          onCancel={backToSets}
        />
      )}
      {run.status === 'results' && (
        <ScenarioResults
          title={set.title}
          result={run.result}
          onRestart={() => start(set.questions)}
          onRetry={() => start(run.result.items.filter(item => !item.correct).map(item => item.question))}
          onBack={backToSets}
        />
      )}
    </>
  )
}

function ScenarioQuestion({ question, position, total, onAnswer, onCancel }: {
  question: KeigoQuestion
  position: number
  total: number
  onAnswer: (answer: QuizAnswer) => void
  onCancel: () => void
}) {
  const [choice, setChoice] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])

  return (
    <section className="quiz-card quiz-question paper-surface keigo-question" aria-labelledby="keigo-question">
      <div className="quiz-progress-header">
        <p>Scenario {position} of {total}</p>
        <button type="button" className="quiz-cancel" onClick={onCancel}>Leave practice</button>
      </div>
      <progress className="quiz-progress" value={position - 1} max={total} aria-label="Answered scenarios" />
      <h2 id="keigo-question" ref={heading} tabIndex={-1}>What would you say?</h2>
      <p>{question.prompt}</p>
      <form onSubmit={event => {
        event.preventDefault()
        if (choice) onAnswer({ questionId: question.id, selectedAnswer: choice })
      }}>
        <fieldset className="quiz-choice-fieldset">
          <legend>Select one response</legend>
          <div className="quiz-choices">
            {question.choices.map(option => (
              <label className={`quiz-choice${choice === option ? ' is-selected' : ''}`} key={option}>
                <input type="radio" name="keigo-answer" value={option} checked={choice === option} onChange={() => setChoice(option)} />
                <span lang="ja">{option}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="quiz-question-actions">
          <button className="quiz-primary" disabled={!choice} type="submit">{position === total ? 'See results' : 'Next scenario →'}</button>
        </div>
      </form>
    </section>
  )
}

function ScenarioResults({ title, result, onRestart, onRetry, onBack }: {
  title: string
  result: QuizResult<KeigoQuestion>
  onRestart: () => void
  onRetry: () => void
  onBack: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])

  return (
    <section className="quiz-card keigo-results" aria-labelledby="keigo-results">
      <h2 id="keigo-results" ref={heading} tabIndex={-1}>{title}: {result.correctCount} / {result.total} correct</h2>
      <div className="quiz-result-actions">
        <button type="button" className="quiz-primary" onClick={onBack}>Back to lessons and sets</button>
        <button type="button" className="quiz-secondary" onClick={onRestart}>Restart full set</button>
        {result.correctCount < result.total && <button type="button" className="quiz-secondary" onClick={onRetry}>Retry missed scenarios</button>}
      </div>
      <ol className="keigo-feedback">
        {result.items.map(({ question, correct, selectedAnswer }, index) => (
          <li key={question.id} className="paper-surface">
            <h3>{index + 1}. {correct ? 'Correct' : 'Review this scenario'}</h3>
            <p>{question.prompt}</p>
            {!correct && <p>Your choice: <span lang="ja">{selectedAnswer}</span></p>}
            <p>Best response: <strong lang="ja">{question.answer}</strong></p>
            <p>{question.explanation}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
