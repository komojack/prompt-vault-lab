import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../', import.meta.url))

export function prepareEnvironment() {
  const onlineFile = path.join(root, '.tools/online.json')
  if (existsSync(onlineFile)) {
    const online = readJson(onlineFile)
    if (!process.env.AWS_PROFILE || process.env.AWS_PROFILE === online.env?.AWS_PROFILE) {
      for (const name of ['AWS_PROFILE', 'AWS_REGION', 'AWS_DEFAULT_REGION', 'AWS_CONFIG_FILE', 'AWS_SHARED_CREDENTIALS_FILE', 'AWS_LOGIN_CACHE_DIRECTORY']) {
        if (online.env?.[name] && !process.env[name]) process.env[name] = online.env[name]
      }
    }
  }
  const temporary = path.join(root, '.task_tmp')
  mkdirSync(temporary, { recursive: true })
  process.env.TEMP = temporary
  process.env.TMP = temporary
  process.env.NEXT_TELEMETRY_DISABLED = '1'
  process.env.AWS_AMPLIFY_TELEMETRY = '0'
  process.env.AWS_PAGER = ''
  if (process.platform === 'win32' && process.env.PAGER === 'cat') process.env.PAGER = 'more'
  process.env.npm_config_cache ??= path.join(temporary, 'npm-cache')
  return { ...process.env }
}

export function readJson(filename) {
  return JSON.parse(readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''))
}

export function tooling() {
  const filename = path.join(root, '.tools/state.json')
  return existsSync(filename) ? readJson(filename) : {}
}

export function awsBinary() {
  const configured = process.env.AWS_CLI_BIN || tooling().aws
  if (configured && existsSync(configured)) return configured
  const check = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', ['aws'], { encoding: 'utf8' })
  const found = check.status === 0 ? check.stdout.trim().split(/\r?\n/)[0] : ''
  if (found) return found
  throw new Error('未找到 Amazon CLI。先运行 .\\scripts\\Prepare-Lab.ps1 -InstallAwsCli -SkipAppInstall，或设置 AWS_CLI_BIN。')
}

export function strandsBinary() {
  const configured = process.env.STRANDS_CLI_BIN || tooling().strands
  const fallback = path.join(root, '.tools/strands/node_modules/@strands-agents/cli/bin/strands.js')
  const filename = configured || fallback
  if (existsSync(filename)) return filename
  throw new Error('未找到 Strands CLI。先运行 .\\scripts\\Prepare-Lab.ps1 -InstallStrands -SkipAppInstall。')
}

export function npmCommand(args) {
  const filename = process.env.npm_execpath || path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
  if (!existsSync(filename)) throw new Error('未找到 npm CLI，请通过 npm run 执行此操作。')
  return [process.execPath, [filename, ...args]]
}

export function run(command, args, options = {}) {
  const { capture = false, cwd = root, env = {}, timeout = 0 } = options
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd, env: { ...prepareEnvironment(), ...env }, shell: false,
      stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit', windowsHide: true,
    })
    let stdout = '', stderr = ''
    if (capture) { child.stdout.on('data', (chunk) => { stdout += chunk }); child.stderr.on('data', (chunk) => { stderr += chunk }) }
    const timer = timeout ? setTimeout(() => { child.kill(); reject(new Error('命令超过等待时限。')) }, timeout) : undefined
    child.on('error', (error) => { clearTimeout(timer); reject(error) })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code !== 0) reject(new Error(capture ? (stderr.trim() || stdout.trim() || `命令失败：${code}`) : `命令失败：${code}`))
      else resolve(stdout)
    })
  })
}

export function parseArgs(argv = process.argv.slice(2)) {
  const result = {}
  for (let i = 0; i < argv.length; i++) {
    const part = argv[i]
    if (!part.startsWith('--')) throw new Error(`不支持的参数：${part}。请检查选项名是否拼错，或 npm run 后面是否少了 --。`)
    const key = part.slice(2)
    result[key] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true
  }
  return result
}

export function record(name, value) {
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) throw new Error('记录名称不正确。')
  const filename = path.join(root, 'reports', `${name}.json`)
  mkdirSync(path.dirname(filename), { recursive: true })
  writeFileSync(filename, JSON.stringify({ recordedAt: new Date().toISOString(), ...value }, null, 2) + '\n')
  return filename
}

export function handleFailure(error) {
  console.error(error.message)
  process.exitCode = 1
}
