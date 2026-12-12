import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { root, parseArgs, awsBinary, run, record, handleFailure } from './lib.mjs'

try {
  const args = parseArgs()
  const app = args.app
  const env = args.env || 'preview'
  const region = args.region || process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION
  if (!app || !region) throw new Error('指定 --app <实际应用名> 和 --region <应用区域>；--env 默认 preview。')
  const aws = awsBinary()
  const listing = JSON.parse(await run(aws, ['cloudwatch', 'list-metrics', '--namespace', 'AWS/AmplifyGen3', '--metric-name', 'Web5xxErrors', '--region', region, '--output', 'json'], { capture: true }))
  const series = (listing.Metrics || []).filter((metric) => metric.Dimensions.some((item) => item.Name === 'AppName' && item.Value === app) && metric.Dimensions.some((item) => item.Name === 'EnvironmentName' && item.Value === env))
  if (!series.length) {
    console.log(`当前没有匹配的 5xx series。记录：${record(`metrics-${env}`, { app, env, region, series: [], note: '没有 series 或数据点不等于错误数为 0。检查区域、维度和数据交付时间。' })}`)
  } else {
    const queries = series.map((metric, index) => ({ Id: `errors${index}`, MetricStat: { Metric: { Namespace: 'AWS/AmplifyGen3', MetricName: 'Web5xxErrors', Dimensions: metric.Dimensions }, Period: 60, Stat: 'Sum' } }))
    const queryFile = path.join(root, '.task_tmp/metric-queries.json')
    writeFileSync(queryFile, JSON.stringify(queries))
    const end = new Date()
    const start = new Date(end.getTime() - 30 * 60000)
    const result = JSON.parse(await run(aws, ['cloudwatch', 'get-metric-data', '--region', region, '--metric-data-queries', `file://${queryFile.replaceAll('\\', '/')}`, '--start-time', start.toISOString(), '--end-time', end.toISOString(), '--scan-by', 'TimestampAscending', '--output', 'json'], { capture: true }))
    console.log(`Web5xxErrors 的实际维度和 30 分钟数据已记录：${record(`metrics-${env}`, { app, env, region, series: series.map((metric) => metric.Dimensions), result })}`)
    console.log('按 CloudWatch 返回的数据点判断，允许日志与指标交付延迟；不要把空结果记为 0。')
  }
} catch (error) { handleFailure(error) }
