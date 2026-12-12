import assert from 'node:assert/strict'
import { parseArgs, record, handleFailure } from './lib.mjs'

try {
  const args = parseArgs()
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
} catch (error) { record('health-last-failure', { passed: false, error: error.message }); handleFailure(error) }
