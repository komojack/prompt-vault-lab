import { parseArgs, record, handleFailure } from './lib.mjs'
import { backendTarget, verifyBackend } from './backend-acceptance.mjs'

try {
  const args = parseArgs()
  const target = await backendTarget(args)
  const result = await verifyBackend(target, Boolean(args.favorites))
  const filename = record(`backend-${target.label}`, result)
  for (const check of result.checks) console.log(`通过：${check.name}`)
  console.log(`验收记录：${filename}。测试收藏清理：${result.cleanup.passed ? '成功' : '有未完成项，请查看记录'}；验收账户保留在该分支。`)
} catch (error) {
  if (error.message.startsWith('不支持的参数：')) console.error('提示：请使用完整命令 npm run verify:backend -- --env preview（npm run 后要有 --）。')
  record('backend-last-failure', { passed: false, error: error.message, ...error.evidence })
  handleFailure(error)
}
