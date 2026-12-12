import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

test('真实 PostgreSQL 引擎：用户隔离、越权写入、兼容迁移与旧版查询', async (t) => {
  const db = new PGlite()
  const checks = []
  const as = async (id, query, params = []) => {
    await db.exec('reset role')
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
    await db.exec('set role authenticated')
    return db.query(query, params)
  }
  try {
    await db.exec(`
      create role authenticated;
      create role anon;
      create schema auth;
      create table auth."user" (id text primary key);
      insert into auth."user" values ('user-a'), ('user-b');
      create function auth.uid() returns text language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '') $$;
      grant usage on schema auth, public to authenticated, anon;
      grant execute on function auth.uid() to authenticated, anon;
    `)
    await db.exec(readFileSync(new URL('../migrations/20261208000001_create_prompts.sql', import.meta.url), 'utf8'))
    const insertA = await as('user-a', "insert into public.prompts(title, content) values ('A 的收藏', 'A 原始正文') returning id, user_id")
    const id = insertA.rows[0].id
    assert.equal(insertA.rows[0].user_id, 'user-a')
    const insertB = await as('user-b', "insert into public.prompts(title, content) values ('B 的收藏', 'B 原始正文') returning id")
    const bId = insertB.rows[0].id
    checks.push('owner_default')

    await t.test('B 不能取得 A 的行，且只看见自己的行', async () => {
      assert.deepEqual((await as('user-b', 'select id from public.prompts where id = $1', [id])).rows, [])
      assert.deepEqual((await as('user-b', 'select id from public.prompts')).rows, [{ id: bId }])
    })
    await t.test('B 修改或删除 A 的行影响 0 行', async () => {
      assert.equal((await as('user-b', "update public.prompts set content = '越权修改' where id = $1", [id])).affectedRows, 0)
      assert.equal((await as('user-b', 'delete from public.prompts where id = $1', [id])).affectedRows, 0)
      assert.equal((await as('user-a', 'select content from public.prompts where id = $1', [id])).rows[0].content, 'A 原始正文')
    })
    await t.test('B 不能伪造 A 的所属用户，也不能把自己的行转给 A', async () => {
      await assert.rejects(as('user-b', "insert into public.prompts(user_id,title,content) values ('user-a','伪造','正文')"), (error) => error.code === '42501')
      await assert.rejects(as('user-b', "update public.prompts set user_id = 'user-a' where id = $1", [bId]), (error) => error.code === '42501')
    })
    await t.test('未登录角色没有表访问权限', async () => {
      await db.exec('reset role; set role anon')
      await assert.rejects(db.query('select id from public.prompts'), (error) => error.code === '42501')
    })
    await t.test('增加常用字段保留数据，旧版查询和插入仍然有效', async () => {
      await db.exec('reset role')
      await db.exec(readFileSync(new URL('../lab/updates/20261208000002_add_favorite.sql', import.meta.url), 'utf8'))
      const row = (await as('user-a', 'select content,is_favorite from public.prompts where id = $1', [id])).rows[0]
      assert.equal(row.content, 'A 原始正文')
      assert.equal(row.is_favorite, false)
      assert.equal((await as('user-a', "update public.prompts set is_favorite = true where id = $1", [id])).affectedRows, 1)
      assert.equal((await as('user-a', 'select id,title,content,created_at from public.prompts where id = $1', [id])).rows[0].content, 'A 原始正文')
      assert.equal((await as('user-a', "insert into public.prompts(title,content) values ('旧版新增','仍可保存') returning is_favorite")).rows[0].is_favorite, false)
    })
    await t.test('升级后 RLS 仍保护常用标记', async () => {
      assert.equal((await as('user-b', 'update public.prompts set is_favorite = false where id = $1', [id])).affectedRows, 0)
      assert.equal((await as('user-a', 'select is_favorite from public.prompts where id = $1', [id])).rows[0].is_favorite, true)
    })
    await t.test('字段长度约束在数据库中执行', async () => {
      await assert.rejects(as('user-a', "insert into public.prompts(title,content) values ('', '正文')"), (error) => error.code === '23514')
    })
    console.log('SQL 验证使用 PGlite 的真实 PostgreSQL 引擎；测试身份函数不替代 Managed Auth/JWT 验证。')
  } finally { await db.close() }
})
