import path from 'node:path'
import { root, readJson, npmCommand, run, record, handleFailure } from './lib.mjs'

const checks = []
try {
  for (const task of ['typecheck', 'test', 'build:amplify']) {
    console.log(`运行 ${task}`)
    const [command, args] = npmCommand(['run', task])
    await run(command, args)
    checks.push({ task, passed: true })
  }
  console.log(`检查通过。记录：${record('local-checks', { passed: true, version: readJson(path.join(root, 'lab/release.json')).version, checks, scope: '类型、SQL 权限与阶段行为、Amplify 构建输出；真实 Auth/Data API 与云端部署另行验收。' })}`)
} catch (error) {
  record('local-checks', { checks, passed: false, error: error.message })
  handleFailure(error)
}
