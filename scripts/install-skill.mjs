import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { root, awsBinary, run, readJson, handleFailure } from './lib.mjs'

try {
  const aws = awsBinary()
  const base = ['agent-toolkit']
  const globals = ['--region', 'us-east-1', '--no-sign-request']
  const version = process.env.AMPLIFY_SKILL_VERSION || 'v3'
  const metadata = JSON.parse(await run(aws, [...base, 'get-skill-metadata', '--skill-name', 'aws-amplify', '--skill-version', version, '--output', 'json', ...globals], { capture: true, timeout: 45000 }))
  if (metadata.name !== 'aws-amplify' || !metadata.skillVersion || !Array.isArray(metadata.files)) throw new Error('官方 Skill 元数据格式不正确。')
  const destination = path.join(root, '.agent/skills/aws-amplify')
  mkdirSync(destination, { recursive: true })
  const previousFile = path.join(destination, '.aws-skill-metadata')
  const previous = existsSync(previousFile) ? readJson(previousFile).version : null
  const files = metadata.files.map((item) => item.path)
  for (const filename of files) {
    if (typeof filename !== 'string' || path.isAbsolute(filename) || filename.split(/[\\/]/).includes('..')) throw new Error('Skill 文件路径超出目录。')
  }
  if (!files.includes('SKILL.md')) throw new Error('官方 Skill 没有 SKILL.md。')
  let next = 0, done = 0
  const errors = []
  console.log(`下载官方 aws-amplify ${metadata.skillVersion}，${files.length} 个文件，目标：${destination}`)
  async function worker() {
    while (next < files.length) {
      const filename = files[next++]
      const target = path.join(destination, filename)
      if (previous === metadata.skillVersion && existsSync(target)) { done++; continue }
      try {
        const content = await run(aws, [...base, 'get-skill-file', '--skill-name', 'aws-amplify', '--skill-version', metadata.skillVersion, '--file-path', filename, ...globals], { capture: true, timeout: 60000 })
        if (!content.trim()) throw new Error('文件为空')
        mkdirSync(path.dirname(target), { recursive: true })
        writeFileSync(target, content)
        done++
        if (done % 12 === 0 || done === files.length) console.log(`已准备 ${done}/${files.length} 个文件。`)
      } catch (error) { errors.push(`${filename}: ${error.message}`) }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  if (errors.length) throw new Error(`Skill 下载未完成：${errors.join('; ')}`)
  writeFileSync(previousFile, JSON.stringify({ version: metadata.skillVersion }) + '\n')
  writeFileSync(path.join(destination, 'SOURCE.json'), JSON.stringify({ publisher: 'AWS Agent Toolkit', skill: metadata.name, version: metadata.skillVersion, downloadedAt: new Date().toISOString(), files, method: '官方 get-skill-metadata / get-skill-file API，文件内容未改写。' }, null, 2) + '\n')
  console.log('官方 Skill 已准备，可以运行 npm run agent -- --setup 配置模型，或运行 agent:preview。')
} catch (error) { handleFailure(error) }
