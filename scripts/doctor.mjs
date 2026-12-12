import { existsSync } from 'node:fs'
import path from 'node:path'
import { root, run, awsBinary, strandsBinary, record, handleFailure, parseArgs } from './lib.mjs'

const checks = []
function add(name, status, detail) { checks.push({ name, status, detail }); console.log(`${status === 'passed' ? '通过' : '待准备'}：${name} — ${detail}`) }
try {
  const args = parseArgs()
  const [major, minor] = process.versions.node.split('.').map(Number)
  add('Node.js', major > 22 || (major === 22 && minor >= 12) ? 'passed' : 'missing', process.versions.node)
  add('应用依赖', existsSync(path.join(root, 'node_modules/next/package.json')) ? 'passed' : 'missing', 'npm ci')
  add('初始 SQL', existsSync(path.join(root, 'migrations/20261208000001_create_prompts.sql')) ? 'passed' : 'missing', 'prompts + GRANT + RLS')
  try {
    const aws = awsBinary()
    const version = await run(aws, ['--version'], { capture: true })
    const help = await run(aws, ['amplifygen3', 'local', 'run', '--help'], { capture: true, timeout: 20000 })
    if (!help.includes('run')) throw new Error('Amazon CLI 没有 amplifygen3 local run。')
    add('Amazon CLI / Amplify Gen 3', 'passed', version.trim())
  } catch (error) { add('Amazon CLI / Amplify Gen 3', 'missing', error.message) }
  try { add('Strands CLI', 'passed', (await run(process.execPath, [strandsBinary(), '--version'], { capture: true })).trim()) }
  catch (error) { add('Strands CLI', 'missing', error.message) }
  add('官方 Amplify Skill', existsSync(path.join(root, '.agent/skills/aws-amplify/SKILL.md')) ? 'passed' : 'missing', 'npm run skill:install')
  let runtime = null
  for (const candidate of ['docker', 'finch']) {
    try { await run(candidate, ['info'], { capture: true, timeout: 15000 }); runtime = candidate; break } catch {}
  }
  add('本地容器运行时', runtime ? 'passed' : 'missing', runtime || '启动 Docker 或 Finch 后运行 npm run local')
  add('本地 Backend 初始化', existsSync(path.join(root, 'amplify.local.json')) ? 'passed' : 'missing', 'aws amplifygen3 local init --type fullstack --skip-install')
  if (args.cloud) {
    try {
      const identity = JSON.parse(await run(awsBinary(), ['sts', 'get-caller-identity', '--output', 'json'], { capture: true, timeout: 20000 }))
      add('Amazon 登录', 'passed', `账户 ${identity.Account}`)
    } catch { add('Amazon 登录', 'missing', '由用户完成 Amazon 登录后重试。') }
  } else add('Amazon 登录与模型访问', 'manual', '用户准备账户和 Strands 模型配置；本次未执行模型或云端调用。')
  console.log(`环境记录：${record('environment', { checks })}`)
  if (args.require === 'backend' && !runtime) process.exitCode = 1
  if (checks.some((item) => item.status === 'missing' && ['Node.js', '应用依赖', '初始 SQL'].includes(item.name))) process.exitCode = 1
} catch (error) { handleFailure(error) }
