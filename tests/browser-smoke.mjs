import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright'
import { root, prepareEnvironment, record, handleFailure } from '../scripts/lib.mjs'

const appUrl = 'http://127.0.0.1:3210'
const backendUrl = 'http://127.0.0.1:8911'
const originalRelease = readFileSync(path.join(root, 'lab/release.json'), 'utf8')
const release = JSON.parse(originalRelease)
const screenshotRoot = path.join(root, '.task_tmp/screens')
mkdirSync(screenshotRoot, { recursive: true })
const checks = []
let server, browser, changedRelease = false

async function waitFor(predicate, timeout = 35000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    try { if (await predicate()) return } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error('等待页面或健康状态超时。')
}

try {
  const next = path.join(root, 'node_modules/next/dist/bin/next')
  server = spawn(process.execPath, [next, 'dev', '--hostname', '127.0.0.1', '--port', '3210'], {
    cwd: root, windowsHide: true,
    env: { ...prepareEnvironment(), AMPLIFY_BACKEND_URL: backendUrl, AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'hpk_v1.local' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let serverOutput = ''
  server.stdout.on('data', (chunk) => { serverOutput += chunk })
  server.stderr.on('data', (chunk) => { serverOutput += chunk })
  server.on('error', (error) => { serverOutput += error.message })
  await waitFor(async () => (await fetch(appUrl)).ok)
  const candidates = [process.env.PLAYWRIGHT_EXECUTABLE_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    chromium.executablePath()].filter(Boolean)
  const executablePath = candidates.find((candidate) => existsSync(candidate))
  if (!executablePath) throw new Error('没有浏览器可用于回归。设置 PLAYWRIGHT_EXECUTABLE_PATH，或将 Playwright 浏览器下载到磁盘缓存。')
  browser = await chromium.launch({ executablePath, headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  let signedIn = false, failWrite = false
  let user = { id: 'fixture-user-a', email: 'learner@example.invalid', name: '学员 A', emailVerified: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
  const rows = []
  const jwt = [Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'), Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 900 })).toString('base64url'), 'fixture-signature'].join('.')
  const session = () => ({ user, session: { id: 'fixture-session-id', userId: user.id, token: 'fixture-session', expiresAt: new Date(Date.now() + 86400000).toISOString(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } })

  await page.route(`${backendUrl}/**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const headers = {
      'Access-Control-Allow-Origin': appUrl,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': request.headers()['access-control-request-headers'] || '*',
      'Access-Control-Expose-Headers': 'Content-Range,Preference-Applied',
    }
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    assert.equal(request.headers().apikey, 'hpk_v1.local')
    if (url.pathname === '/auth/sign-in/email') {
      return route.fulfill({ status: 401, json: { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid credentials' }, headers })
    }
    if (url.pathname === '/auth/sign-up/email') {
      user = { ...user, ...request.postDataJSON() }
      delete user.password
      signedIn = true
      return route.fulfill({ json: { token: 'fixture-session', user }, headers: { ...headers, 'Set-Cookie': 'amplifygen3.session_token=fixture-session; Path=/auth; HttpOnly; SameSite=Lax' } })
    }
    if (url.pathname === '/auth/get-session') return route.fulfill({ json: signedIn ? session() : null, headers })
    if (url.pathname === '/auth/token') return route.fulfill({ json: { token: jwt }, headers })
    if (url.pathname === '/auth/sign-out') {
      signedIn = false
      return route.fulfill({ json: { success: true }, headers: { ...headers, 'Set-Cookie': 'amplifygen3.session_token=; Path=/auth; Max-Age=0' } })
    }
    if (url.pathname === '/rest/prompts') {
      assert.equal(request.headers().authorization, `Bearer ${jwt}`)
      if (failWrite && method === 'POST') {
        failWrite = false
        return route.fulfill({ status: 500, json: { code: 'FIXTURE_ERROR', message: '本次保存测试失败，请重试。' }, headers })
      }
      const id = url.searchParams.get('id')?.replace(/^eq\./, '')
      let result = rows.filter((row) => !id || row.id === id)
      if (method === 'POST') {
        const values = request.postDataJSON()
        assert.ok(!Object.hasOwn(values, 'user_id'), '页面不应伪造所属用户')
        const row = { id: randomUUID(), user_id: user.id, ...values, created_at: new Date().toISOString(), is_favorite: false }
        rows.unshift(row)
        result = [row]
      } else if (method === 'PATCH') for (const row of result) Object.assign(row, request.postDataJSON())
      else if (method === 'DELETE') {
        for (const row of result) rows.splice(rows.indexOf(row), 1)
      }
      const fields = url.searchParams.get('select')?.split(',')
      const selected = fields && !fields.includes('*') ? result.map((row) => Object.fromEntries(fields.map((field) => [field, row[field]]))) : result
      return route.fulfill({ json: selected, headers })
    }
    throw new Error(`没有定义的模拟接口：${method} ${url.pathname}`)
  })

  await page.goto(appUrl)
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor()
  await page.screenshot({ path: path.join(screenshotRoot, 'login.png'), fullPage: true })
  await page.getByLabel('邮箱', { exact: true }).fill('learner@example.invalid')
  await page.getByLabel('密码', { exact: true }).fill('Password!234')
  await page.getByRole('button', { name: '登录收藏夹', exact: true }).click()
  await page.getByRole('alert').filter({ hasText: '检查邮箱和密码' }).waitFor()
  checks.push('登录失败可见且可以继续操作')
  await page.getByRole('button', { name: '创建一个', exact: true }).click()
  await page.getByLabel('称呼', { exact: true }).fill('学员 A')
  await page.getByRole('button', { name: '创建账户', exact: true }).click()
  await page.getByRole('heading', { name: '让好方法，随时可用。' }).waitFor()
  checks.push('注册成功进入收藏夹')
  await page.getByRole('button', { name: '新建收藏', exact: true }).click()
  await page.getByLabel('标题', { exact: true }).fill('会议纪要整理')
  await page.getByLabel('提示词正文', { exact: true }).fill('整理结论、待办事项，以及需要确认的问题。')
  failWrite = true
  await page.getByRole('button', { name: '保存提示词', exact: true }).click()
  await page.getByRole('alert').filter({ hasText: '本次保存测试失败' }).waitFor()
  assert.equal(rows.length, 0)
  await page.getByRole('button', { name: '保存提示词', exact: true }).click()
  await page.getByRole('heading', { name: '会议纪要整理', exact: true }).waitFor()
  assert.equal(rows.length, 1)
  checks.push('保存失败保留表单，重试后只新增一条')
  await page.reload()
  await page.getByRole('heading', { name: '会议纪要整理', exact: true }).waitFor()
  checks.push('刷新页面后通过 SDK 重新读取收藏')
  await page.getByLabel('搜索收藏').fill('不存在的内容')
  await page.getByRole('heading', { name: '没有找到匹配的收藏' }).waitFor()
  await page.getByLabel('清空搜索').click()
  await page.getByLabel('编辑：会议纪要整理', { exact: true }).click()
  await page.getByLabel('标题', { exact: true }).fill('会议纪要整理（更新）')
  await page.getByRole('button', { name: '保存提示词', exact: true }).click()
  await page.getByRole('heading', { name: '会议纪要整理（更新）', exact: true }).waitFor()
  checks.push('搜索、清空和编辑')
  await page.screenshot({ path: path.join(screenshotRoot, 'collection-desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), '手机视图不应横向溢出')
  await page.screenshot({ path: path.join(screenshotRoot, 'collection-mobile.png'), fullPage: true })
  checks.push('桌面与手机布局')
  await page.getByLabel('删除：会议纪要整理（更新）', { exact: true }).click()
  await page.getByRole('button', { name: '保留', exact: true }).click()
  assert.equal(rows.length, 1)
  await page.getByLabel('删除：会议纪要整理（更新）', { exact: true }).click()
  await page.getByRole('button', { name: '删除收藏', exact: true }).click()
  await page.getByRole('heading', { name: '收藏你的第一条提示词' }).waitFor()
  assert.equal(rows.length, 0)
  checks.push('删除确认、取消和实际删除')
  await page.getByLabel('退出登录', { exact: true }).click()
  await page.getByRole('heading', { name: '欢迎回来' }).waitFor()
  checks.push('退出后清除收藏界面')

  const health = async () => {
    const response = await fetch(new URL(`/api/health?probe=${Date.now()}`, appUrl))
    return { status: response.status, body: await response.json() }
  }
  const healthy = await health()
  assert.equal(healthy.status, 200)
  assert.equal(healthy.body.status, 'healthy')
  writeFileSync(path.join(root, 'lab/release.json'), JSON.stringify({ ...release, version: 'test-health-fault', healthFault: true }, null, 2) + '\n')
  changedRelease = true
  await waitFor(async () => (await health()).status === 500)
  const unhealthy = await health()
  assert.equal(unhealthy.body.version, 'test-health-fault')
  writeFileSync(path.join(root, 'lab/release.json'), originalRelease)
  changedRelease = false
  await waitFor(async () => (await health()).status === 200)
  assert.equal((await health()).body.version, release.version)
  checks.push('真实 Next.js 健康接口 200 → 500 → 200，版本标记正确')
  assert.deepEqual(errors, [], '页面不应出现未处理脚本错误')
  writeFileSync(path.join(root, '.task_tmp/browser-server.log'), serverOutput)
  console.log(`浏览器回归通过：${checks.length} 项。记录：${record('browser-workflow', { passed: true, checks, scope: '浏览器使用真实客户端 SDK + 模拟 HTTP 响应；健康接口使用真实 Next.js 服务。此结果不代表 Managed Auth/JWT 或云端 Backend 验收。' })}`)
} catch (error) {
  record('browser-workflow', { passed: false, checks, error: error.message, scope: 'SDK 模拟接口的浏览器回归。' })
  handleFailure(error)
} finally {
  if (changedRelease) writeFileSync(path.join(root, 'lab/release.json'), originalRelease)
  if (browser) await browser.close()
  if (server?.pid) {
    if (process.platform === 'win32') spawnSync('taskkill.exe', ['/PID', String(server.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
    else server.kill('SIGTERM')
  }
}
