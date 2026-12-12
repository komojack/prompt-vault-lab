import release from '@/lab/release.json'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  const status = release.healthFault ? 500 : 200
  const payload = {
    status: release.healthFault ? 'unhealthy' : 'healthy',
    version: release.version,
    requestId: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
  }
  console.log(JSON.stringify({ event: 'lab.health', httpStatus: status, ...payload }))
  return Response.json(payload, { status, headers: { 'Cache-Control': 'no-store, max-age=0' } })
}
