import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { parseArgs, record, handleFailure } from './lib.mjs'
import { backendTarget, testAccount, requireOk } from './backend-acceptance.mjs'

try {
  parseArgs()
  const preview = await backendTarget({ env: 'preview' })
  const production = await backendTarget({ env: 'production' })
  assert.notEqual(preview.url, production.url, '环境应有不同的 Backend URL')
  assert.notEqual(preview.key, production.key, '环境应有不同的 publishable key')
  const email = `lab-isolation-${randomUUID().slice(0, 8)}@example.invalid`
  const password = `Lab!${randomUUID()}a9`
  const owner = await testAccount(preview, 'isolation', { email, password })
  let id
  try {
    id = requireOk(await owner.client.from('prompts').insert({ title: '预览环境隔离验收', content: '这条数据只应存在于 Preview。' }).select('id').single(), '创建预览验收记录').id
    const other = createClient(production.url, production.key)
    const signIn = await other.auth.signIn.email({ email, password })
    assert.ok(signIn.error, 'Preview 新建用户不应能直接登录 Production')
    const ownProduction = await testAccount(production, 'production-isolation', { email, password })
    try { assert.deepEqual(requireOk(await ownProduction.client.from('prompts').select('id').eq('id', id), '查询预览验收 ID'), []) }
    finally { await ownProduction.client.auth.signOut() }
    console.log(`通过：独立 URL/key、用户未复制、收藏未复制。记录：${record('environment-isolation', { passed: true, previewUrl: preview.url, productionUrl: production.url, testEmail: email, checks: ['独立后端连接', 'Preview 用户没有复制', 'Preview 收藏没有复制'] })}`)
  } finally {
    if (id) await owner.client.from('prompts').delete().eq('id', id)
    await owner.client.auth.signOut()
  }
} catch (error) { record('environment-isolation-last-failure', { passed: false, error: error.message }); handleFailure(error) }
