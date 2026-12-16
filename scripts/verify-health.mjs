import assert from 'node:assert/strict'
import { parseArgs, record, handleFailure } from './lib.mjs'

let usedDefaultUrl = false

try {
  const args = parseArgs()
  usedDefaultUrl = !args.url
  if (usedDefaultUrl) console.log('未传 --url，检查本地默认地址 http://localhost:3000。云端验收请传 --url <env get 返回的 Url>。')
  const appUrl = args.url || 'http://localhost:3000'
  const expected = args.expect || 'healthy'
  if (!['healthy', 'unhealthy'].includes(expected)) throw new Error('--expect 使用 healthy 或 unhealthy。')
  const endpoint = new URL('/api/health', appUrl)
  endpoint.searchParams.set('probe', Date.now().toString())
  const response = await fetch(endpoint, { headers: { 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(20000) })
  const payload = await response.json()
  assert.equal(response.status, expected === 'healthy' ? 200 : 500, 'HTTP 状态与预期不同')
  assert.equal(payload.status, expected, '健康状态与预期不同')
  assert.ok(payload.version && payload.requestId && payload.timestamp, '健康结果缺少版本或请求标识')
  if (args.version) assert.equal(payload.version, args.version, '当前服务版本与预期不同')
  console.log(`通过：HTTP ${response.status}，${payload.version}，${payload.status}`)
  console.log(`记录：${record(`health-${args.label || 'local'}`, { passed: true, appUrl, httpStatus: response.status, ...payload })}`)
} catch (error) {
  if (usedDefaultUrl) console.error('提示：未传 --url，检查的是 http://localhost:3000（仅本地开发）；云端请使用 npm run verify:health -- --url <环境 URL> --label preview --version <release.version>。')
  record('health-last-failure', { passed: false, error: error.message, ...(usedDefaultUrl ? { hint: '未传 --url，已使用默认的 http://localhost:3000。' } : {}) })
  handleFailure(error)
}
