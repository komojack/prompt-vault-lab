import { awsBinary, run, handleFailure } from './lib.mjs'

const args = process.argv.slice(2)
if (!args.length) {
  console.log('用法：npm run aws -- <Amazon CLI 参数>。例如：npm run aws -- sts get-caller-identity')
} else {
  const commandArgs = args[0] === 'local' ? ['amplifygen3', ...args] : args
  try { await run(awsBinary(), commandArgs) } catch (error) { handleFailure(error) }
}
