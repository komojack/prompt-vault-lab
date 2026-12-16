import assert from 'node:assert/strict'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { root, readJson, awsBinary, run } from './lib.mjs'

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.error('backend-acceptance.mjs 是库模块，不能直接执行。请运行：npm run verify:backend -- --env preview（npm run 后要有 --）。')
  process.exit(1)
}

export async function backendTarget(args) {
  if (args.local) {
    const filename = path.join(root, 'amplify.local.json')
    if (!existsSync(filename)) throw new Error('先启动 npm run local，生成本地 Backend 的连接信息。')
    const url = readJson(filename).local?.endpoint
    if (!url) throw new Error('amplify.local.json 中没有 local.endpoint，请确认本地 Backend 已启动。')
    return { url, key: 'hpk_v1.local', label: 'local' }
  }
  if (args.env) {
    if (!['preview', 'production'].includes(args.env)) throw new Error('--env 使用 preview 或 production。')
    const raw = await run(awsBinary(), ['amplifygen3', 'backend', 'info', '--env', args.env, '--output', 'json'], { capture: true })
    const info = JSON.parse(raw)
    if (!info.BackendUrl || !info.PublishableKey) throw new Error('backend info 未返回 BackendUrl 和 PublishableKey。')
    return { url: info.BackendUrl, key: info.PublishableKey, label: args.env }
  }
  if (args.url && (args.key || process.env.LAB_BACKEND_KEY)) return { url: args.url, key: args.key || process.env.LAB_BACKEND_KEY, label: args.label || 'custom' }
  throw new Error('指定 --local、--env preview，或 --url <Backend URL> 并设置 LAB_BACKEND_KEY。')
}

export function requireOk(result, operation) {
  if (result.error) throw new Error(`${operation}失败：${result.error.code || '请求错误'}。`)
  return result.data
}

export async function testAccount(target, suffix, credentials) {
  const client = createClient(target.url, target.key)
  const email = credentials?.email || `lab-${suffix}-${randomUUID().slice(0, 8)}@example.invalid`
  const password = credentials?.password || `Lab!${randomUUID()}a9`
  requireOk(await client.auth.signUp.email({ email, password, name: `Lab ${suffix}` }), '创建验收用户')
  requireOk(await client.auth.signOut(), '退出验收用户')
  requireOk(await client.auth.signIn.email({ email, password }), '重新登录验收用户')
  const session = requireOk(await client.auth.getSession(), '读取登录状态').session
  if (!session?.user?.id) throw new Error('登录后未得到用户 ID。')
  return { client, email, password, userId: session.user.id }
}

export async function verifyBackend(target, favorites = false) {
  const checks = []
  const createdRows = []
  const accounts = []
  const cleanup = []
  let result
  let a, b
  try {
    a = await testAccount(target, 'a'); accounts.push(a.email)
    b = await testAccount(target, 'b'); accounts.push(b.email)
    checks.push({ name: '注册、退出、重新登录与会话', passed: true })
    const created = requireOk(await a.client.from('prompts').insert({ title: '验收 A', content: '原始验收正文' }).select('id,user_id').single(), 'A 保存收藏')
    const id = created.id
    createdRows.push({ client: a.client, id })
    assert.equal(created.user_id, a.userId, '所属用户应由登录身份确定')
    const bRow = requireOk(await b.client.from('prompts').insert({ title: '验收 B', content: 'B 的正文' }).select('id').single(), 'B 保存收藏')
    createdRows.push({ client: b.client, id: bRow.id })
    const reread = requireOk(await a.client.from('prompts').select('id,title,content,created_at').eq('id', id).single(), 'A 再次读取收藏')
    assert.equal(reread.content, '原始验收正文')
    checks.push({ name: '保存后再次读取', passed: true })
    assert.deepEqual(requireOk(await b.client.from('prompts').select('id,content').eq('id', id), 'B 越权读取'), [])
    assert.deepEqual(requireOk(await b.client.from('prompts').update({ content: '越权修改' }).eq('id', id).select('id'), 'B 越权修改'), [])
    assert.deepEqual(requireOk(await b.client.from('prompts').delete().eq('id', id).select('id'), 'B 越权删除'), [])
    assert.equal(requireOk(await a.client.from('prompts').select('content').eq('id', id).single(), '确认 A 原文').content, '原始验收正文')
    checks.push({ name: 'B 读取为空、修改删除影响 0 行', passed: true })
    const forged = await b.client.from('prompts').insert({ user_id: a.userId, title: '伪造所属用户', content: '验收数据' }).select('id')
    if (forged.data?.length) createdRows.push(...forged.data.map((row) => ({ client: a.client, id: row.id })))
    assert.ok(forged.error, '伪造所属用户应被拒绝')
    const transfer = await b.client.from('prompts').update({ user_id: a.userId }).eq('id', bRow.id).select('id')
    if (transfer.data?.length) createdRows.push({ client: a.client, id: bRow.id })
    assert.ok(transfer.error, 'B 不能把自己的行转给 A')
    checks.push({ name: '伪造所属用户和转移所属用户被拒绝', passed: true, actualInsertStatus: forged.status })
    const anonymous = createClient(target.url, target.key)
    assert.ok((await anonymous.from('prompts').select('id').eq('id', id)).error, '未登录读取应被拒绝')
    checks.push({ name: '未登录者无表权限', passed: true })
    requireOk(await a.client.from('prompts').update({ title: '验收 A 已编辑' }).eq('id', id).select('id'), 'A 编辑收藏')
    assert.equal(requireOk(await a.client.from('prompts').select('title').eq('id', id).single(), '读取编辑结果').title, '验收 A 已编辑')
    checks.push({ name: '所有者可以编辑', passed: true })
    if (favorites) {
      requireOk(await a.client.from('prompts').update({ is_favorite: true }).eq('id', id).select('id'), '标记常用')
      assert.equal(requireOk(await a.client.from('prompts').select('is_favorite').eq('id', id).single(), '读取常用标记').is_favorite, true)
      assert.deepEqual(requireOk(await b.client.from('prompts').update({ is_favorite: false }).eq('id', id).select('id'), 'B 越权更改标记'), [])
      assert.equal(requireOk(await a.client.from('prompts').select('id,title,content,created_at').eq('id', id).single(), '旧版字段查询').content, '原始验收正文')
      checks.push({ name: '常用字段、权限和旧版查询兼容', passed: true })
    }
    const removed = requireOk(await b.client.from('prompts').delete().eq('id', bRow.id).select('id'), 'B 删除自己的收藏')
    assert.equal(removed.length, 1)
    checks.push({ name: '所有者可以删除', passed: true })
    result = { target: target.label, backendUrl: target.url, passed: true, checks, testAccounts: accounts, scope: '真实 Backend 的 SDK 注册/登录、数据持久化、A/B 权限和 CRUD。' }
    return result
  } catch (error) {
    error.evidence = { target: target.label, backendUrl: target.url, checks, testAccounts: accounts, cleanup }
    throw error
  } finally {
    for (const item of createdRows) {
      try {
        const removed = await item.client.from('prompts').delete().eq('id', item.id)
        cleanup.push({ id: item.id, passed: !removed.error })
      } catch { cleanup.push({ id: item.id, passed: false }) }
    }
    for (const account of [a, b]) if (account) { try { await account.client.auth.signOut() } catch {} }
    if (result) result.cleanup = { passed: cleanup.every((item) => item.passed), rows: cleanup }
  }
}
