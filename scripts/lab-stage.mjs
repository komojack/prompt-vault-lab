import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { root, readJson, handleFailure } from './lib.mjs'

const migration = '20261208000002_add_favorite.sql'

export function setStage(stage, project = root) {
  const filename = path.join(project, 'lab/release.json')
  const current = readJson(filename)
  const target = path.join(project, 'migrations', migration)
  if (stage === 'favorites') {
    const expected = readFileSync(path.join(project, 'lab/updates', migration), 'utf8')
    if (existsSync(target) && readFileSync(target, 'utf8') !== expected) throw new Error('已有迁移文件与模板不同，请检查；脚本不会覆盖可能已执行的 SQL。')
    if (!existsSync(target)) writeFileSync(target, expected)
    current.version = 'v2-favorites'
    current.features.favorites = true
    current.healthFault = false
  } else if (stage === 'fault') {
    if (!existsSync(target)) throw new Error('先完成 lab:favorites 和稳定版本发布，再进入故障演练。')
    current.version = 'v3-health-fault'
    current.healthFault = true
  } else if (stage === 'recover') {
    current.version = existsSync(target) ? 'v2-favorites' : 'v1-baseline'
    current.features.favorites = existsSync(target)
    current.healthFault = false
  } else if (stage === 'compatibility') {
    if (!existsSync(target)) throw new Error('兼容性检查需要先增加常用字段迁移。')
    current.version = 'v1-compatible'
    current.features.favorites = false
    current.healthFault = false
  } else throw new Error('阶段可选：favorites、fault、recover、compatibility。')
  writeFileSync(filename, JSON.stringify(current, null, 2) + '\n')
  return current
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const current = setStage(process.argv[2])
    console.log(`当前版本：${current.version}；常用功能：${current.features.favorites}；健康故障：${current.healthFault}。`)
    console.log('阶段只修改本地代码和新增迁移。部署、应用回滚与数据库验证按对应任务执行。')
  } catch (error) { handleFailure(error) }
}
