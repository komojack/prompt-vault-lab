'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { backend, isBackendConfigured } from '@/lib/backend'
import { deletePrompt, listPrompts, savePrompt, toggleFavorite, type Prompt, type PromptDraft } from '@/lib/prompts'
import release from '@/lab/release.json'
import { Icon } from './icons'

type User = { id: string; email?: string; name?: string }
type Notice = { text: string; error: boolean } | null

function Brand() {
  return <a className="brand" href="/" aria-label="提示词收藏夹首页"><span className="brand-mark"><Icon name="bookmark" size={19} /></span><span>提示词收藏夹</span></a>
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : '请求没有完成，请稍后重试。'
}

function ConnectionSetup() {
  return <div className="setup-page"><header className="site-header"><Brand /></header><main className="setup-card"><span className="eyebrow">开始之前</span><h1>连接你的收藏空间</h1><p>本地数据库和登录服务准备好后，就可以保存属于自己的提示词了。</p><div className="setup-step"><span>01</span><div><h2>准备本地后端</h2><p>安装项目依赖，并启动 Docker 或 Finch。</p></div></div><div className="setup-step"><span>02</span><div><h2>启动完整应用</h2><code>npm run local</code><p>命令会连接本地数据库、登录服务和页面。</p></div></div><div className="setup-step"><span>03</span><div><h2>打开命令返回的地址</h2><p>创建一个账户，保存第一条提示词。</p></div></div><a className="text-link" href="https://docs.aws.amazon.com/amplify/latest/userguide/backend-local.html" target="_blank" rel="noreferrer">查看本地启动说明 <Icon name="arrow" size={16} /></a></main><footer className="simple-footer">本地配置尚未提供后端连接信息。</footer></div>
}

function PromptEditor({ prompt, onSave, onClose }: { prompt: Prompt | null; onSave: (draft: PromptDraft) => Promise<void>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState(prompt?.title ?? '')
  const [content, setContent] = useState(prompt?.content ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { dialog.current?.showModal() }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError('')
    try { await onSave({ title, content }) } catch (err) { setError(messageOf(err)); setPending(false) }
  }

  return <dialog ref={dialog} className="editor-dialog" aria-labelledby="editor-title" onCancel={(event) => { if (pending) event.preventDefault(); else onClose() }}><form onSubmit={submit}><div className="dialog-heading"><div><span className="eyebrow">你的工作方法</span><h2 id="editor-title">{prompt ? '编辑提示词' : '收藏新提示词'}</h2></div><button type="button" className="icon-button" aria-label="关闭编辑" disabled={pending} onClick={onClose}><Icon name="close" /></button></div><label className="field-label" htmlFor="prompt-title">标题</label><input id="prompt-title" className="text-input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="给它起一个容易找到的名字" required maxLength={120} autoFocus disabled={pending} /><label className="field-label" htmlFor="prompt-content">提示词正文</label><textarea id="prompt-content" className="text-input content-input" value={content} onChange={(event) => setContent(event.target.value)} placeholder="例如：请把下面的会议记录整理为结论、待办事项和需要确认的问题……" required maxLength={12000} disabled={pending} /><div className="field-note">{content.length.toLocaleString()} / 12,000 字符</div>{error && <p className="form-error" role="alert">{error}</p>}<div className="dialog-actions"><button type="button" className="button secondary" disabled={pending} onClick={onClose}>取消</button><button type="submit" className="button primary" disabled={pending}>{pending ? '正在保存…' : '保存提示词'}</button></div></form></dialog>
}

function DeleteConfirmation({ prompt, pending, onDelete, onClose }: { prompt: Prompt; pending: boolean; onDelete: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="delete-dialog" aria-labelledby="delete-title" onCancel={(event) => { if (pending) event.preventDefault(); else onClose() }}><h2 id="delete-title">删除这条收藏？</h2><p>“{prompt.title}”将从你的收藏夹中移除。</p><div className="dialog-actions"><button className="button secondary" disabled={pending} onClick={onClose}>保留</button><button className="button danger" disabled={pending} onClick={onDelete}>{pending ? '正在删除…' : '删除收藏'}</button></div></dialog>
}

function SignIn({ onAuthenticated }: { onAuthenticated: () => Promise<void> }) {
  const [register, setRegister] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const values = new FormData(event.currentTarget)
    const email = String(values.get('email')).trim()
    const password = String(values.get('password'))
    setPending(true)
    setError('')
    try {
      const result = register
        ? await backend().auth.signUp.email({ email, password, name: String(values.get('name')).trim() || email.split('@')[0] })
        : await backend().auth.signIn.email({ email, password })
      if (result.error) throw new Error(register ? '注册没有完成，请检查邮箱是否已使用以及密码长度。' : '登录没有完成，请检查邮箱和密码。')
      await onAuthenticated()
    } catch (err) { setError(messageOf(err)) } finally { setPending(false) }
  }

  return <div className="auth-page"><section className="auth-story"><Brand /><div className="story-content"><span className="eyebrow">灵感，随时可用</span><h1>好用的提示词，<br />值得留在手边。</h1><p>把反复验证的工作方法收进自己的收藏夹。<br />需要的时候，轻松找到，再用一次。</p><div className="story-example"><div className="example-top"><span className="mini-bookmark"><Icon name="bookmark" size={18} /></span><span>会议纪要整理</span><span className="example-tag">写作</span></div><p>请将会议记录整理为三个部分：<br />关键结论、待办事项、需要进一步确认的问题。</p><div className="example-bottom"><span>一条提示词，一次更顺手的工作。</span><Icon name="check" size={15} /></div></div><div className="story-decoration" aria-hidden="true"><span /><span /><span /></div></div><div className="privacy-note"><Icon name="lock" size={16} /><span>你的收藏，仅对自己可见</span></div></section><section className="auth-form-panel"><form className="auth-form" onSubmit={submit}><span className="eyebrow">个人收藏空间</span><h2>{register ? '创建你的账户' : '欢迎回来'}</h2><p className="auth-subtitle">{register ? '从第一条好用的提示词开始。' : '登录后，接着整理你的灵感。'}</p>{register && <><label className="field-label" htmlFor="auth-name">称呼</label><input className="text-input" id="auth-name" name="name" autoComplete="name" placeholder="怎么称呼你" required maxLength={80} disabled={pending} /></>}<label className="field-label" htmlFor="auth-email">邮箱</label><input className="text-input" id="auth-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required disabled={pending} /><label className="field-label" htmlFor="auth-password">密码</label><input className="text-input" id="auth-password" name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? '至少 8 个字符' : '输入你的密码'} required minLength={8} maxLength={128} disabled={pending} />{error && <p className="form-error" role="alert">{error}</p>}<button type="submit" className="button primary auth-submit" disabled={pending}>{pending ? '请稍候…' : register ? '创建账户' : '登录收藏夹'}{!pending && <Icon name="arrow" size={18} />}</button><p className="auth-switch">{register ? '已经有账户？' : '还没有账户？'}<button type="button" disabled={pending} onClick={() => { setRegister(!register); setError('') }}>{register ? '去登录' : '创建一个'}</button></p><div className="auth-divider" /><p className="auth-footnote"><Icon name="lock" size={14} />登录后，你可以安全地保存和管理自己的收藏。</p></form><footer className="auth-version">提示词收藏夹 <span>{release.version}</span></footer></section></div>
}

export function PromptVault() {
  const [user, setUser] = useState<User | null>(null)
  const [initializing, setInitializing] = useState(true)
  const [prompts, setPrompts] = useState<Prompt[]>([])
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [editor, setEditor] = useState<{ prompt: Prompt | null } | null>(null)
  const [toDelete, setToDelete] = useState<Prompt | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [pendingFavorite, setPendingFavorite] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const requestVersion = useRef(0)
  const userId = useRef<string | null>(null)

  function identify(next: User | null) {
    requestVersion.current++
    userId.current = next?.id ?? null
    setUser(next)
    setPrompts([])
    setQuery('')
    setFavoritesOnly(false)
  }

  async function reload() {
    const owner = userId.current
    if (!owner) return
    const version = ++requestVersion.current
    setLoading(true)
    try {
      const rows = await listPrompts()
      if (version === requestVersion.current && owner === userId.current) setPrompts(rows)
    } catch (err) {
      if (version === requestVersion.current) setNotice({ text: messageOf(err), error: true })
    } finally {
      if (version === requestVersion.current) setLoading(false)
    }
  }

  async function authenticated() {
    const { data, error } = await backend().auth.getSession()
    if (error) throw new Error('暂时无法确认登录状态，请重试。')
    const next = data.session?.user
    if (!next) throw new Error('登录状态尚未建立，请重新登录。')
    identify(next)
    await reload()
  }

  useEffect(() => {
    if (!isBackendConfigured()) { setInitializing(false); return }
    let active = true
    backend().auth.getSession().then(async ({ data, error }) => {
      if (!active) return
      if (error) setNotice({ text: '暂时无法连接收藏空间，请稍后重试。', error: true })
      const next = data.session?.user ?? null
      identify(next)
      if (next) await reload()
    }).catch(() => { if (active) setNotice({ text: '暂时无法连接收藏空间，请稍后重试。', error: true }) }).finally(() => { if (active) setInitializing(false) })
    return () => { active = false; requestVersion.current++ }
  }, [])

  useEffect(() => {
    if (!notice || notice.error) return
    const timeout = setTimeout(() => setNotice(null), 4500)
    return () => clearTimeout(timeout)
  }, [notice])

  async function signOut() {
    try {
      const { error } = await backend().auth.signOut()
      if (error) throw new Error('退出没有完成，请重试。')
      identify(null)
      setEditor(null)
      setToDelete(null)
      setLoading(false)
      setNotice(null)
    } catch (err) { setNotice({ text: messageOf(err), error: true }) }
  }

  async function onSave(draft: PromptDraft) {
    await savePrompt(draft, editor?.prompt?.id)
    setEditor(null)
    setNotice({ text: '提示词已保存。', error: false })
    await reload()
  }

  async function remove() {
    if (!toDelete || deleting) return
    setDeleting(true)
    try { await deletePrompt(toDelete.id); setToDelete(null); setNotice({ text: '收藏已删除。', error: false }); await reload() }
    catch (err) { setNotice({ text: messageOf(err), error: true }) }
    finally { setDeleting(false) }
  }

  async function favorite(prompt: Prompt) {
    if (pendingFavorite) return
    setPendingFavorite(prompt.id)
    try { await toggleFavorite(prompt); await reload() }
    catch (err) { setNotice({ text: messageOf(err), error: true }) }
    finally { setPendingFavorite(null) }
  }

  async function copy(prompt: Prompt) {
    try { await navigator.clipboard.writeText(prompt.content); setCopiedId(prompt.id); setNotice({ text: '正文已复制。', error: false }) }
    catch { setNotice({ text: '复制没有完成，请选择正文后手动复制。', error: true }) }
  }

  if (!isBackendConfigured()) return <ConnectionSetup />
  if (initializing) return <div className="loading-screen"><Brand /><span className="spinner" /><p>正在打开你的收藏空间…</p></div>

  const normalizedQuery = query.trim().toLocaleLowerCase()
  const visible = prompts.filter((prompt) => (!favoritesOnly || prompt.is_favorite) && (!normalizedQuery || `${prompt.title} ${prompt.content}`.toLocaleLowerCase().includes(normalizedQuery)))
  const favoriteCount = prompts.filter((prompt) => prompt.is_favorite).length

  return <>{!user ? <SignIn onAuthenticated={authenticated} /> : <div className="vault-page"><header className="site-header"><Brand /><div className="account"><span className="avatar">{(user.name || user.email || 'U').slice(0, 1).toUpperCase()}</span><span className="account-email">{user.email}</span><button className="icon-button" title="退出登录" aria-label="退出登录" onClick={signOut}><Icon name="logout" /></button></div></header><main className="vault-main"><section className="vault-intro"><div><span className="eyebrow">你的灵感资料库</span><h1>让好方法，随时可用。</h1><p>保存、整理、再次使用。每一条收藏，都属于你。</p></div><div className="collection-count"><span>{prompts.length}</span><div>条提示词<br /><small>在你的收藏夹里</small></div></div></section><div className="vault-tools"><div className="collection-tabs"><button className={!favoritesOnly ? 'active' : ''} onClick={() => setFavoritesOnly(false)}>全部收藏 <span>{prompts.length}</span></button>{release.features.favorites && <button className={favoritesOnly ? 'active' : ''} onClick={() => setFavoritesOnly(true)}><Icon name="star" size={16} />常用 <span>{favoriteCount}</span></button>}</div><div className="toolbar"><label className="search-field"><Icon name="search" size={18} /><input aria-label="搜索收藏" placeholder="搜索标题或正文" value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button className="icon-button" aria-label="清空搜索" onClick={() => setQuery('')}><Icon name="close" size={16} /></button>}</label><button className="icon-button refresh-button" title="刷新收藏" aria-label="刷新收藏" disabled={loading} onClick={reload}><Icon name="refresh" size={18} /></button><button className="button primary" onClick={() => setEditor({ prompt: null })}><Icon name="plus" size={18} />新建收藏</button></div></div>{loading && <div className="loading-inline" role="status"><span className="spinner" />正在读取收藏…</div>}{!loading && visible.length === 0 ? <section className="empty-state"><span className="empty-icon"><Icon name={query ? 'search' : 'bookmark'} size={28} /></span><h2>{query ? '没有找到匹配的收藏' : favoritesOnly ? '把最常用的提示词留在这里' : '收藏你的第一条提示词'}</h2><p>{query ? '换一个关键词，试试标题或正文中的其他内容。' : favoritesOnly ? '点击收藏卡片上的星标，就能在这里快速找到它。' : '将你反复使用的工作方法保存下来，下次直接拿来用。'}</p>{!query && !favoritesOnly && <button className="button secondary" onClick={() => setEditor({ prompt: null })}><Icon name="plus" size={17} />添加一条收藏</button>}</section> : <section className="prompt-grid" aria-label="提示词列表">{visible.map((prompt) => <article className="prompt-card" key={prompt.id}><div className="prompt-top"><span className="prompt-symbol"><Icon name="bookmark" size={17} /></span>{release.features.favorites && <button className={`icon-button favorite-button ${prompt.is_favorite ? 'selected' : ''}`} aria-label={`${prompt.is_favorite ? '取消常用' : '标记常用'}：${prompt.title}`} aria-pressed={Boolean(prompt.is_favorite)} disabled={Boolean(pendingFavorite)} onClick={() => favorite(prompt)}><Icon name="star" size={18} filled={Boolean(prompt.is_favorite)} /></button>}</div><h2>{prompt.title}</h2><p className="prompt-content">{prompt.content}</p><div className="prompt-footer"><time dateTime={prompt.created_at}>{new Date(prompt.created_at).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}</time><div className="prompt-actions"><button className="icon-button" title="复制正文" aria-label={`复制：${prompt.title}`} onClick={() => copy(prompt)}><Icon name={copiedId === prompt.id ? 'check' : 'copy'} size={16} /></button><button className="icon-button" title="编辑" aria-label={`编辑：${prompt.title}`} onClick={() => setEditor({ prompt })}><Icon name="edit" size={16} /></button><button className="icon-button delete-button" title="删除" aria-label={`删除：${prompt.title}`} onClick={() => setToDelete(prompt)}><Icon name="trash" size={16} /></button></div></div></article>)}</section>}<div className="vault-footer"><span><Icon name="lock" size={13} />你的收藏，仅对自己可见</span><span>{release.version}</span></div></main></div>}{notice && <div className={`notice ${notice.error ? 'error' : ''}`} role={notice.error ? 'alert' : 'status'}><span>{notice.text}</span><button className="icon-button" aria-label="关闭消息" onClick={() => setNotice(null)}><Icon name="close" size={16} /></button></div>}{editor && <PromptEditor prompt={editor.prompt} onClose={() => setEditor(null)} onSave={onSave} />}{toDelete && <DeleteConfirmation prompt={toDelete} pending={deleting} onClose={() => setToDelete(null)} onDelete={remove} />}</>
}
