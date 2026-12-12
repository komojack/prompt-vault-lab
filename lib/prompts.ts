import { backend } from './backend'
import release from '@/lab/release.json'

export type Prompt = {
  id: string
  title: string
  content: string
  created_at: string
  is_favorite?: boolean
}

export type PromptDraft = Pick<Prompt, 'title' | 'content'>

const columns = release.features.favorites
  ? 'id,title,content,created_at,is_favorite'
  : 'id,title,content,created_at'

function fail(error: { message?: string; code?: string } | null) {
  if (error) throw new Error(error.message || '请求没有完成，请稍后重试。')
}

export async function listPrompts(): Promise<Prompt[]> {
  const { data, error } = await backend().from('prompts').select(columns).order('created_at', { ascending: false })
  fail(error)
  return (data ?? []) as unknown as Prompt[]
}

export async function savePrompt(draft: PromptDraft, id?: string) {
  const values = { title: draft.title.trim(), content: draft.content.trim() }
  if (!values.title || !values.content) throw new Error('请填写标题和提示词正文。')
  if (values.title.length > 120 || values.content.length > 12000) throw new Error('内容超过允许的长度。')
  const query = id
    ? backend().from('prompts').update(values).eq('id', id)
    : backend().from('prompts').insert(values)
  const { data, error } = await query.select('id')
  fail(error)
  if (!data?.length) throw new Error('记录已不存在或无法修改，请刷新后重试。')
}

export async function deletePrompt(id: string) {
  const { data, error } = await backend().from('prompts').delete().eq('id', id).select('id')
  fail(error)
  if (!data?.length) throw new Error('记录已不存在或无法删除，请刷新后重试。')
}

export async function toggleFavorite(prompt: Prompt) {
  if (!release.features.favorites) throw new Error('当前版本尚未启用常用标记。')
  const { data, error } = await backend().from('prompts')
    .update({ is_favorite: !prompt.is_favorite }).eq('id', prompt.id).select('id')
  fail(error)
  if (!data?.length) throw new Error('记录已不存在或无法修改，请刷新后重试。')
}
