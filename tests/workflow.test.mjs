import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { root, readJson } from '../scripts/lib.mjs'
import { setStage } from '../scripts/lab-stage.mjs'

test('教学阶段保留迁移历史，且拒绝覆盖已有 SQL', () => {
  const project = mkdtempSync(path.join(root, '.task_tmp/stages-'))
  mkdirSync(path.join(project, 'lab/updates'), { recursive: true })
  mkdirSync(path.join(project, 'migrations'))
  writeFileSync(path.join(project, 'lab/release.json'), JSON.stringify({ version: 'v1-baseline', features: { favorites: false }, healthFault: false }))
  const filename = '20261208000002_add_favorite.sql'
  const sql = readFileSync(path.join(root, 'lab/updates', filename), 'utf8')
  writeFileSync(path.join(project, 'lab/updates', filename), sql)
  assert.throws(() => setStage('fault', project), /先完成/)
  assert.equal(setStage('favorites', project).version, 'v2-favorites')
  assert.equal(setStage('favorites', project).version, 'v2-favorites')
  assert.equal(setStage('fault', project).healthFault, true)
  assert.equal(setStage('recover', project).healthFault, false)
  assert.equal(setStage('compatibility', project).features.favorites, false)
  assert.equal(readFileSync(path.join(project, 'migrations', filename), 'utf8'), sql)
  assert.equal(readJson(path.join(project, 'lab/release.json')).version, 'v1-compatible')
  writeFileSync(path.join(project, 'migrations', filename), sql + '\n-- changed\n')
  assert.throws(() => setStage('favorites', project), /不会覆盖/)
})
