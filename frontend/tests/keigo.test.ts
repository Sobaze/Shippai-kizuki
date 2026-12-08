import assert from 'node:assert/strict'
import test from 'node:test'
import { keigoSets, type KeigoQuestion } from '../src/features/keigo/scenarios.ts'
import { recordQuizAnswer, shuffled } from '../src/features/quiz/quiz.ts'
import type { QuizState } from '../src/features/quiz/types.ts'

test('four keigo sets supply ten distinct scenarios with four alternatives and one keyed response each', () => {
  assert.equal(keigoSets.length, 4)
  const all = keigoSets.flatMap(set => {
    assert.equal(set.questions.length, 10)
    return set.questions
  })
  assert.equal(new Set(all.map(question => question.id)).size, 40)
  assert.equal(new Set(all.map(question => question.prompt)).size, 40)
  for (const question of all) {
    assert.equal(question.choices.length, 4)
    assert.equal(new Set(question.choices).size, 4)
    assert.equal(question.choices.filter(choice => choice === question.answer).length, 1)
    assert.ok(question.choices.every(choice => choice.trim()))
    assert.ok(question.explanation.trim())
  }
})

test('keigo progression grades shuffled choices and supports a missed-scenario retry', () => {
  const questions = keigoSets[0].questions.map(question => ({ ...question, choices: shuffled(question.choices, () => 0) }))
  const first = questions[0]
  let state: QuizState<KeigoQuestion> = { status: 'playing', questions, answers: [] }
  assert.equal(recordQuizAnswer(state, { questionId: first.id, selectedAnswer: 'invalid' }), state)
  for (const question of questions) {
    const selectedAnswer = question === first ? question.choices.find(choice => choice !== question.answer)! : question.answer
    state = recordQuizAnswer(state, { questionId: question.id, selectedAnswer })
  }
  assert.equal(state.status, 'results')
  if (state.status !== 'results') return
  assert.equal(state.result.correctCount, 9)
  const missed = state.result.items.filter(item => !item.correct).map(item => item.question)
  assert.deepEqual(missed, [first])
  const retry = recordQuizAnswer({ status: 'playing', questions: missed, answers: [] }, { questionId: first.id, selectedAnswer: first.answer })
  assert.equal(retry.status === 'results' && retry.result.correctCount, 1)
})
