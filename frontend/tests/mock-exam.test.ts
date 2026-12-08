import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { advance, entries, restoreExam, startExam, submission, updateExam } from '../src/features/mock-exam/exam.ts'
import type { ExamForm } from '../src/features/mock-exam/exam.ts'

const form: ExamForm = JSON.parse(readFileSync(new URL('../../backend/internal/mockexam/n2-1.json', import.meta.url), 'utf8'))
const start = 1_800_000_000_000

const forms: ExamForm[] = [1, 2, 3].map(number => JSON.parse(readFileSync(new URL(`../../backend/internal/mockexam/n2-${number}.json`, import.meta.url), 'utf8')))

test('paper has 75 unique questions, 14 item groups, and a shared 105-minute budget', () => {
  assert.equal(entries(form).length, 75)
  assert.equal(new Set(entries(form).map(e => e.question.id)).size, 75)
  assert.equal(form.sections.length, 14)
  for (const [area, count, seconds] of [['vocabulary', 32, 1080], ['grammar', 22, 1320], ['reading', 21, 3900]] as const) {
    const sections = form.sections.filter(s => s.area === area)
    assert.equal(sections.reduce((n, s) => n + s.questions.length, 0), count)
    assert.equal(sections.reduce((n, s) => n + s.budgetSeconds, 0), seconds)
  }
})

test('revisits accumulate question time, blank answers can be skipped, and flags do not change responses', () => {
  let run = startExam(form, true, start, 'timing')
  run = updateExam(run, form, start + 10000, { type: 'answer', answer: form.sections[0].questions[0].choices[0] })
  run = updateExam(run, form, start + 15000, { type: 'navigate', index: 1 })
  run = updateExam(run, form, start + 20000, { type: 'flag' })
  run = updateExam(run, form, start + 35000, { type: 'navigate', index: 0 })
  run = updateExam(run, form, start + 40000, { type: 'answer', answer: '' })
  run = updateExam(run, form, start + 45000, { type: 'finish' })
  assert.equal(run.responses[0].spentMs, 25000)
  assert.equal(run.responses[1].spentMs, 20000)
  assert.equal(run.responses[0].selectedAnswer, '')
  assert.equal(run.responses[1].selectedAnswer, '')
  assert.equal(run.flagged[1], true)
  assert.equal(submission(run).completedAt - run.startedAt, run.responses.reduce((n, r) => n + r.spentMs, 0))
})

test('hidden tabs, delayed callbacks, and reload recovery cap time exactly and reject post-deadline edits', () => {
  let run = startExam(form, true, start, 'timeout')
  run = updateExam(run, form, start + 1000, { type: 'navigate', index: 3 })
  const expired = restoreExam(form, JSON.stringify(run), start + 8_000_000)
  assert.equal(expired.reason, 'timeout')
  assert.equal(expired.completedAt, start + 6_300_000)
  assert.equal(expired.responses[3].spentMs, 6_299_000)
  assert.equal(expired.responses.reduce((n, r) => n + r.spentMs, 0), 6_300_000)
  assert.deepEqual(updateExam(expired, form, start + 9_000_000, { type: 'answer', answer: form.sections[0].questions[3].choices[0] }), expired)
  assert.deepEqual(restoreExam(form, JSON.stringify(expired), start + 10_000_000), expired)
})

test('untimed runs keep measuring beyond 105 minutes, and reload time belongs to the open question', () => {
  const run = startExam(form, false, start, 'untimed')
  const restored = restoreExam(form, JSON.stringify(run), start + 7_200_000)
  assert.equal(restored.completedAt, undefined)
  assert.equal(restored.responses[0].spentMs, 7_200_000)
  assert.equal(updateExam(restored, form, start + 7_201_000, { type: 'finish' }).reason, 'submitted')
})

test('invalid drafts, choices, and navigation cannot corrupt an attempt; backward clock movement is clamped', () => {
  const run = startExam(form, true, start, 'validation')
  assert.throws(() => submission(run))
  assert.throws(() => restoreExam(form, JSON.stringify({ ...run, active: 75 }), start))
  assert.throws(() => restoreExam(form, JSON.stringify({ ...run, lastAt: start + 1000 }), start + 1000))
  assert.throws(() => restoreExam(form, JSON.stringify({ ...run, version: 'old' }), start))
  assert.deepEqual(updateExam(run, form, start, { type: 'navigate', index: -1 }), run)
  assert.deepEqual(updateExam(run, form, start, { type: 'answer', answer: 'not a choice' }), run)
  assert.deepEqual(advance(run, form, start - 100), run)
})

test('each paper preserves its identity, responses, and timing through completion and reload', () => {
  for (const paper of forms) {
    assert.equal(entries(paper).length, 75)
    let run = startExam(paper, true, start, `attempt-${paper.id}`)
    const answer = entries(paper)[0].question.choices[0]
    run = updateExam(run, paper, start + 1000, { type: 'answer', answer })
    run = restoreExam(paper, JSON.stringify(run), start + 2000)
    assert.equal(run.responses[0].selectedAnswer, answer)
    assert.throws(() => restoreExam(forms.find(f => f.id !== paper.id)!, JSON.stringify(run), start + 2000))
    const ended = advance(run, paper, start + 7_000_000)
    assert.equal(submission(ended).formId, paper.id)
    assert.equal(submission(ended).completedAt - start, 6_300_000)
    assert.equal(ended.responses.reduce((sum, r) => sum + r.spentMs, 0), 6_300_000)
  }
  assert.equal(new Set(forms.flatMap(f => entries(f).map(e => e.question.id))).size, 225)
})

test('new composition keys match complete authored sentence orders', () => {
  const orders = [
    [['使われている専門用語の', '中には', '初めて読む人には分からない', 'ものが'], ['配る', '前に', '枚数を', '確認して'], ['限られているからこそ', '費用をかけずに', 'できる', '工夫'], ['意見を', '参考にして', 'サービスの改善に', '取り組んで'], ['分からない点を', '抱え込まずに', '周りの人に', '相談した']],
    [['必要な道具が', 'そろっているかを', '確かめた', 'うえで'], ['人によって', '必要な情報が', '異なるため', '案内を分けること'], ['ときにすぐ', '相談できる', '相手を', '見つけておくことが'], ['分かったことを', 'もとに', '今後の対応を', '決める'], ['導入する', '前に', '小規模な実験を', 'してみたいと']],
  ]
  forms.slice(1).forEach((paper, i) => {
    paper.sections.find(s => s.id === 'composition')!.questions.forEach((q, j) => {
      const order = orders[i][j]
      assert.deepEqual([...q.choices].sort(), [...order].sort())
      assert.equal(q.answer, order[2])
      const sentence = q.prompt.replace('__ __ ★ __', order.join('')).replaceAll(' ', '').replace(/。$/, '')
      assert.ok(q.explanation!.includes(sentence), `${q.id}: explanation should show the completed sentence`)
    })
  })
})
