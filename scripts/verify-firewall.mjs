import assert from 'node:assert/strict'
import { parseArgs, record, handleFailure } from './lib.mjs'

try {
  const args = parseArgs()
  if (!args.url || new URL(args.url).protocol !== 'https:') throw new Error('提供真实部署地址：--url <HTTPS Web URL>。')
  const baseline = new URL('/api/health', args.url)
  const healthy = await fetch(baseline, { signal: AbortSignal.timeout(20000) })
  assert.equal(healthy.status, 200, '先确认稳定版本和正常访问，再测试防火墙。')
  const probe = new URL('/api/health', args.url)
  probe.searchParams.set('lab_firewall', 'a'.repeat(2300))
  const response = await fetch(probe, { signal: AbortSignal.timeout(20000) })
  assert.equal(response.status, 403, '预期默认 CommonRuleSet 对超过 2048 字节的查询串返回 403。需结合日志定位实际响应来源。')
  const result = { appUrl: args.url, httpCheckPassed: true, normalStatus: healthy.status, probeStatus: response.status, expectedRule: 'SizeRestrictions_QUERYSTRING', cloudFrontRequestId: response.headers.get('x-amz-cf-id'), logDecisionVerified: false, next: '读取 firewall 日志，按请求时间与 CloudFront request id 核对 BLOCK 和规则；HTTP 403 本身不代替规则日志。' }
  console.log(`受控查询串请求返回 403。记录：${record(`firewall-${args.label || 'preview'}`, result)}`)
  console.log(result.next)
} catch (error) { record('firewall-last-failure', { httpCheckPassed: false, error: error.message }); handleFailure(error) }
