import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { root, readJson, parseArgs, awsBinary, prepareEnvironment, run, record, handleFailure } from './lib.mjs'

const action = process.argv[2]
try {
  const args = parseArgs(process.argv.slice(3))
  if (action === 'login') {
    const profile = args.profile || 'prompt-vault-lab'
    const region = args.region || 'us-west-2'
    if (!/^[a-zA-Z0-9_.-]+$/.test(profile)) throw new Error('profile 名称只使用字母、数字、点、下划线或连字符。')
    if (!/^[a-z]{2}(?:-[a-z]+)+-\d+$/.test(region)) throw new Error('请指定有效的 Amazon 区域名。')
    const configRoot = path.join(root, '.secrets/aws')
    const cacheRoot = path.join(root, '.secrets/aws-login')
    mkdirSync(configRoot, { recursive: true })
    mkdirSync(cacheRoot, { recursive: true })
    mkdirSync(path.join(root, '.tools'), { recursive: true })
    const env = {
      AWS_PROFILE: profile,
      AWS_REGION: region,
      AWS_DEFAULT_REGION: region,
      AWS_CONFIG_FILE: path.join(configRoot, 'config'),
      AWS_SHARED_CREDENTIALS_FILE: path.join(configRoot, 'credentials'),
      AWS_LOGIN_CACHE_DIRECTORY: cacheRoot,
    }
    Object.assign(process.env, env)
    const onlineFile = path.join(root, '.tools/online.json')
    const previous = existsSync(onlineFile) ? readJson(onlineFile) : {}
    writeFileSync(onlineFile, JSON.stringify({ ...previous, env }, null, 2) + '\n')
    const aws = awsBinary()
    await run(aws, ['configure', 'set', 'region', region, '--profile', profile])
    console.log(`登录 profile=${profile}，区域=${region}。请在打开的浏览器中完成 Amazon Console 登录与 CLI 授权。`)
    await run(aws, ['login', '--profile', profile, '--region', region])
    console.log('Amazon CLI 登录完成。运行 npm run online:status 核对账户与 Amplify 权限。')
  } else if (action === 'status') {
    prepareEnvironment()
    const aws = awsBinary()
    const identity = JSON.parse(await run(aws, ['sts', 'get-caller-identity', '--output', 'json'], { capture: true, timeout: 30000 }))
    const apps = JSON.parse(await run(aws, ['amplifygen3', 'app', 'list', '--output', 'json'], { capture: true, timeout: 30000 }))
    console.log(`Amazon 登录有效：账户 ${identity.Account}，profile ${process.env.AWS_PROFILE || 'default'}，区域 ${process.env.AWS_REGION || 'profile 默认值'}。`)
    console.log('Amplify 应用列表读取成功。')
    console.log(`记录：${record('online-status', { passed: true, account: identity.Account, arn: identity.Arn, profile: process.env.AWS_PROFILE || 'default', region: process.env.AWS_REGION || null, apps })}`)
  } else throw new Error('用法：npm run online:login，或 npm run online:status。')
} catch (error) { handleFailure(error) }
