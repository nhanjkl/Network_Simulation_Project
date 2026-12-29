// Backend GIẢ để thử giao diện khi backend thật chưa xong. Số liệu không có ý nghĩa đo đạc.
// Chạy: npm run mock   (cổng 8000, dữ liệu mất khi tắt)
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'

const POS = { P1: [2, 2], P2: [18, 2], P3: [10, 5], P4: [2, 8], P5: [18, 8] }
const runs = new Map()
const round = (v) => Math.round(v * 100) / 100
const avg = (list, key) => {
  const v = list.map((f) => f[key]).filter((x) => x != null)
  return v.length ? round(v.reduce((a, b) => a + b, 0) / v.length) : null
}

function fakeResult(id, c) {
  let seed = c.sim.seed * 1000 + c.sim.run
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const nodes = c.aps.map((a, i) => ({ id: a.id, type: 'ap', x: POS[a.position][0], y: POS[a.position][1], ip: `10.1.1.${i + 1}` }))
  const links = c.aps.map((a) => ({ from: a.id, to: 'switch', kind: 'wired', mbps: c.wired.lan_mbps }))
  const clients = []
  for (let i = 1; i <= c.traffic.wifi_users; i++) {
    const x = round(rand() * 20)
    const y = round(rand() * 10)
    const ap = c.aps.map((a) => [a.id, Math.hypot(POS[a.position][0] - x, POS[a.position][1] - y)]).sort((a, b) => a[1] - b[1])[0][0]
    const n = { id: `sta${i}`, type: 'sta', x, y, ip: `10.1.1.${i + 9}`, ap }
    nodes.push(n)
    links.push({ from: n.id, to: ap, kind: 'wifi' })
    clients.push(n)
  }
  for (let i = 1; i <= c.wired.desktops; i++) {
    const n = { id: `desk${i}`, type: 'desk', ip: `10.1.2.${i + 9}` }
    nodes.push(n)
    links.push({ from: n.id, to: 'switch', kind: 'wired', mbps: c.wired.lan_mbps })
    clients.push(n)
  }
  nodes.push({ id: 'switch', type: 'switch' }, { id: 'router', type: 'router', ip: '10.2.1.2' }, { id: 'server', type: 'server', ip: '10.2.1.1' })
  links.push({ from: 'switch', to: 'router', kind: 'wired', mbps: c.wired.lan_mbps }, { from: 'router', to: 'server', kind: 'bottleneck', mbps: c.bottleneck.bandwidth_mbps })

  const total = c.traffic.profiles.reduce((s, p) => s + p.sessions, 0)
  const pressure = (total * 2) / c.bottleneck.bandwidth_mbps + 0.3 / c.aps.length
  let k = 0
  const flows = c.traffic.profiles.flatMap((p) =>
    Array.from({ length: p.sessions }, () => {
      const client = clients[k++]
      const tx = 500 + Math.floor(rand() * 3000)
      const loss = Math.min(1, pressure * rand() * 0.06)
      const rx = Math.round(tx * (1 - loss))
      const rate = (p.type === 'web' ? 0.33 : Math.min(4, c.bottleneck.bandwidth_mbps / total)) * (0.8 + rand() * 0.4)
      return {
        flow_id: k, src: client.ip, dst: '10.2.1.1', protocol: 'TCP', profile: p.type, node: client.id,
        tx_packets: tx, rx_packets: rx, tx_bytes: tx * 1000, rx_bytes: rx * 1000,
        throughput_mbps: round(rate), mean_delay_ms: round(c.bottleneck.delay_ms + pressure * 30 * (0.7 + rand())),
        mean_jitter_ms: round(1 + pressure * 3 * rand()), loss_pct: round(((tx - rx) / tx) * 100),
      }
    }),
  )
  const sum = (list, key) => list.reduce((s, f) => s + f[key], 0)
  const loss = flows.length ? round(((sum(flows, 'tx_packets') - sum(flows, 'rx_packets')) / sum(flows, 'tx_packets')) * 100) : null
  const profile = (type) => {
    const f = flows.filter((x) => x.profile === type)
    return { flows: f.length, throughput_mbps: round(sum(f, 'throughput_mbps')), mean_delay_ms: avg(f, 'mean_delay_ms'), loss_pct: avg(f, 'loss_pct') }
  }
  return {
    schema_version: '1.0',
    simulator: 'fake',
    run_info: { run_id: id, option: c.option, load: c.traffic.load, seed: c.sim.seed, run: c.sim.run, duration_s: c.sim.duration_s, wall_time_s: 4 },
    topology: { nodes, links },
    summary: {
      flows: flows.length, total_throughput_mbps: round(sum(flows, 'throughput_mbps')), mean_delay_ms: avg(flows, 'mean_delay_ms'),
      mean_jitter_ms: avg(flows, 'mean_jitter_ms'), loss_pct: loss, pdr_pct: loss == null ? null : round(100 - loss),
    },
    by_profile: { web: profile('web'), file: profile('file') },
    flows,
  }
}

const state = (r) => {
  const age = Date.now() - r.start
  return age < 1000 ? 'queued' : age < 4000 ? 'running' : 'done'
}

createServer((req, res) => {
  const send = (code, body) => {
    res.writeHead(code, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': req.headers.origin?.startsWith('http://localhost:') ? req.headers.origin : 'http://localhost:5173',
      'Access-Control-Allow-Headers': 'Content-Type',
    })
    res.end(body === undefined ? '' : JSON.stringify(body))
  }
  if (req.method === 'OPTIONS') return send(204)
  const [, id, sub] = req.url.match(/^\/api\/runs(?:\/([^/]+))?(?:\/(result|config))?$/) ?? []
  if (!req.url.startsWith('/api/runs')) return send(404, { detail: 'Not found' })

  if (req.method === 'POST' && !id) {
    let raw = ''
    req.on('data', (d) => {
      raw += d
      if (raw.length > 100_000) req.destroy()
    })
    req.on('end', () => {
      try {
        const config = JSON.parse(raw)
        const runId = randomUUID()
        fakeResult(runId, config) // cấu hình sai cấu trúc sẽ ném lỗi ở đây
        runs.set(runId, { config, start: Date.now() })
        send(201, { run_id: runId })
      } catch {
        send(400, { detail: 'Cấu hình không đọc được' })
      }
    })
    return
  }
  if (!id)
    return send(200, [...runs].map(([run_id, r]) => ({
      run_id, scenario_name: r.config.scenario_name, option: r.config.option, load: r.config.traffic.load,
      state: state(r), created_at: new Date(r.start).toISOString(),
    })))
  const r = runs.get(id)
  if (!r) return send(404, { detail: 'Không có lần chạy này' })
  if (sub === 'config') return send(200, r.config)
  if (sub === 'result') return state(r) === 'done' ? send(200, fakeResult(id, r.config)) : send(404, { detail: 'Chưa có kết quả' })
  send(200, {
    run_id: id, state: state(r), error: null, created_at: new Date(r.start).toISOString(),
    finished_at: state(r) === 'done' ? new Date(r.start + 4000).toISOString() : null,
  })
}).listen(8000, '127.0.0.1', () => console.log('Backend GIẢ: http://localhost:8000'))
