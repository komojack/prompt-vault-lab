import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { root, readJson, strandsBinary, awsBinary, run, handleFailure } from './lib.mjs'

const taskNames = ['preview', 'verify', 'production', 'update', 'rollback', 'cleanup']
const argv = process.argv.slice(2)
const task = argv[0] && !argv[0].startsWith('-') ? argv.shift() : null
const planOnly = argv.includes('--plan')
try {
  if (task && !taskNames.includes(task)) throw new Error(`任务可选：${taskNames.join('、')}。`)
  const prompt = task ? readFileSync(path.join(root, '.agent/tasks', `${task}.md`), 'utf8') : null
  if (planOnly) {
    if (!prompt) throw new Error('--plan 需要指定任务。')
    console.log(prompt)
  } else {
    const passthrough = argv.filter((value) => value !== '--plan')
    const helpOnly = passthrough.some((value) => ['--help', '-h', '--version', '-V'].includes(value))
    const cli = strandsBinary()
    if (helpOnly) await run(process.execPath, [cli, ...passthrough])
    else {
      const skills = path.join(root, '.agent/skills')
      if (!existsSync(path.join(skills, 'aws-amplify/SKILL.md'))) throw new Error('先运行 npm run skill:install，取得官方 Amplify Skill。')
      const aws = awsBinary()
      const onlineFile = path.join(root, '.tools/online.json')
      const online = existsSync(onlineFile) ? readJson(onlineFile) : {}
      const recommendedModel = process.env.STRANDS_MODEL || online.strandsModel
      const args = [cli,
        '--skills', skills,
        '--builtin-tools', 'shell,read,write,edit',
        '--memory', 'off',
        '--set', `session=${JSON.stringify({ dir: path.join(root, '.agent/sessions') })}`,
        '--instructions', `遵循项目 AGENTS.md 和官方 Amplify Skill。每项云端结果必须有实际回执，验收失败先报告并定位。当前项目根目录的绝对路径是 ${root.replaceAll('\\', '/')}。读取项目文件时，把相对路径拼接到该根目录并使用绝对路径；技能参考文件从技能目录解析。运行环境是 Amazon Linux 2023 和 Bash，不使用 PowerShell、Windows 盘符或 Prepare-Lab.ps1。依赖已经安装，不要执行 npm install。AWS 凭证来自 EC2 实例角色，不执行 aws login，不设置 AWS_PROFILE，不写静态访问密钥。Amplify 与 Bedrock 区域取 AWS_REGION。部署前先完成 npm run check。只用 npm run aws -- amplifygen3（不要 aws amplify）。不要运行 npm run local、npm run dev、node scripts/aws.mjs local run 或 --local 验收。一次一条命令，不要 cd、&&、npx、npm install。部署 shell timeout 600；超时先 deployment get/list 不重复部署。不要执行 npm run agent:preview 等会启动新 Strands 会话的命令。验证通过前不要修改 docs/VALIDATION.md，记录必须使用本次回执的真实值。`,
        ...(recommendedModel && !passthrough.some((value) => value === '--model' || value.startsWith('--model=')) ? ['--model', recommendedModel] : []),
        ...(online.strandsEffort && !passthrough.some((value) => value === '--effort' || value.startsWith('--effort=')) ? ['--effort', online.strandsEffort] : []),
        ...passthrough,
      ]
      if (prompt) args.push('--prompt', prompt)
      await run(process.execPath, args, { env: { PATH: `${path.dirname(aws)}${path.delimiter}${process.env.PATH || ''}`, STRANDS_CLI_TELEMETRY: 'off' } })
    }
  }
} catch (error) { handleFailure(error) }