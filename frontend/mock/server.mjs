// Backend GIẢ để thử frontend khi backend thật chưa có.
// Làm đúng API mục 4.4 file tổng quan. Số liệu KHÔNG phải từ ns-3.
// Chạy: npm run mock   (cổng 8000)
import http from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'

const PORT = 8000

const QUEUED_MS = 2000  // thời gian "chờ"
const RUNNING_MS = 6000 // thời gian "đang chạy"

// Kịch bản mẫu: đọc thẳng thư mục scenarios/ mỗi lần gọi, như backend thật sẽ làm
const SCENARIOS = new URL('../../scenarios/', import.meta.url)
const readScenario = (path) => JSON.parse(readFileSync(new URL(path, SCENARIOS), 'utf8'))
const namesIn = (dir) => readdirSync(new URL(dir, SCENARIOS)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort()
const VARIANTS = 'office-basic/variants/'
const LOADS = 'office-basic/loads/'

/** run_id -> { run_id, config, created, finished_at } */
const runs = new Map()
let counter = 0

function newId() {
  counter += 1
  return Math.random().toString(16).slice(2, 8) + counter.toString(16).padStart(2, '0')
}

function stateOf(run) {
  const age = Date.now() - run.created
  if (age < QUEUED_MS) return 'queued'
  if (age < QUEUED_MS + RUNNING_MS) return 'running'
  return run.config.scenario_name?.includes('FAIL_SIM') ? 'error' : 'done'
}

function statusOf(run) {
  const state = stateOf(run)
  const finished = state === 'done' || state === 'error'
  return {
    run_id: run.run_id,
    state,
    error: state === 'error' ? 'office-sim thoát với mã 3: lỗi khi mô phỏng (FAIL_SIM, lỗi giả để thử)' : null,
    created_at: new Date(run.created).toISOString(),
    finished_at: finished ? new Date(run.created + QUEUED_MS + RUNNING_MS).toISOString() : null,
  }
}

function summaryOf(run) {
  return {
    run_id: run.run_id,
    scenario_name: run.config.scenario_name ?? '(không tên)',
    option: run.config.option ?? '?',
    load: run.config.traffic?.load ?? 'low',
    state: stateOf(run),
    created_at: new Date(run.created).toISOString(),
  }
}

// Vị trí AP (layout.json)
const POS = { P1: [2, 2], P2: [18, 2], P3: [10, 5], P4: [2, 8], P5: [18, 8] }

/** Số ngẫu nhiên lặp lại được theo seed/run (để cùng seed ra cùng kết quả) */
function rng(seed) {
  let s = seed >>> 0 || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

/** Kết quả GIẢ nhưng có hình dạng giống ns-3: topology theo config, số liệu thay đổi theo AP/băng thông/tải */
function resultOf(run) {
  const c = run.config
  const rand = rng((c.sim?.seed ?? 1) * 1000 + (c.sim?.run ?? 1))
  const aps = (c.aps ?? []).map((a, i) => ({ id: a.id ?? `ap${i + 1}`, x: POS[a.position]?.[0] ?? 2, y: POS[a.position]?.[1] ?? 2 }))
  const users = c.traffic?.wifi_users ?? 26
  const desks = c.wired?.desktops ?? 0
  const bw = c.bottleneck?.bandwidth_mbps ?? 50
  const web = c.traffic?.profiles?.find((p) => p.type === 'web')?.sessions ?? 0
  const file = c.traffic?.profiles?.find((p) => p.type === 'file')?.sessions ?? 0

  // Máy Wi-Fi rải ngẫu nhiên, nối AP gần nhất
  const nodes = aps.map((a, i) => ({ id: a.id, type: 'ap', x: a.x, y: a.y, ip: `10.1.1.${i + 1}` }))
  const stas = []
  for (let i = 0; i < users; i++) {
    const x = +(0.6 + rand() * 18.8).toFixed(1)
    const y = +(0.6 + rand() * 8.8).toFixed(1)
    const near = aps.reduce((b, a) => (Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b), aps[0])
    stas.push({ id: `sta${i + 1}`, type: 'sta', x, y, ip: `10.1.1.${10 + i}`, ap: near.id, dist: Math.hypot(near.x - x, near.y - y) })
  }
  stas.forEach(({ dist, ...n }) => nodes.push(n))
  for (let i = 0; i < desks; i++) nodes.push({ id: `desk${i + 1}`, type: 'desk', ip: `10.1.2.${10 + i}` })
  nodes.push({ id: 'switch', type: 'switch' }, { id: 'router', type: 'router', ip: '10.2.1.2' }, { id: 'server', type: 'server', ip: '10.2.1.1' })
  const links = [
    ...aps.map((a) => ({ from: a.id, to: 'switch', kind: 'wired', mbps: c.wired?.lan_mbps ?? 1000 })),
    ...stas.map((s) => ({ from: s.id, to: s.ap, kind: 'wifi' })),
    { from: 'switch', to: 'router', kind: 'wired', mbps: c.wired?.lan_mbps ?? 1000 },
    { from: 'router', to: 'server', kind: 'bottleneck', mbps: bw },
  ]

  // Mô hình rất thô: đường Internet là nút thắt; ít AP thì Wi-Fi tranh chấp nhiều hơn
  const demand = web * 0.45 + file * 6
  const util = demand / bw
  const share = Math.min(1, (bw * 0.955) / demand)
  const contention = (users / Math.max(1, aps.length)) * 0.35
  const queueDelay = util > 1 ? 18 + 12 * Math.min(util - 1, 2) : 4 * util
  const baseDelay = (c.bottleneck?.delay_ms ?? 10) * 2 + 4 + contention + queueDelay
  const lossBase = util > 1 ? 1.5 + 2.5 * Math.min(util - 1, 2) : 0.2

  const clients = [...stas.map((s) => s.id), ...Array.from({ length: desks }, (_, i) => `desk${i + 1}`)]
  const ipOf = Object.fromEntries(nodes.map((n) => [n.id, n.ip]))
  const flows = []
  let fid = 1
  const mk = (profile, i) => {
    const node = clients[i % clients.length]
    const wired = node.startsWith('desk')
    const j = 0.85 + rand() * 0.3
    const tput = (profile === 'file' ? 6 : 0.45) * share * j
    const delay = (baseDelay + (profile === 'file' ? 12 : 0) - (wired ? contention : 0)) * (0.9 + rand() * 0.2)
    const loss = Math.max(0, lossBase * (profile === 'file' ? 1.6 : 0.4) * (0.7 + rand() * 0.6))
    const tx = profile === 'file' ? 14000 : 900
    const rx = Math.round(tx * (1 - loss / 100))
    flows.push({
      flow_id: fid++, src: ipOf[node], dst: '10.2.1.1', protocol: 'TCP', profile, node,
      tx_packets: tx, rx_packets: rx, tx_bytes: tx * 1448, rx_bytes: rx * 1448,
      throughput_mbps: +tput.toFixed(3), mean_delay_ms: +delay.toFixed(1),
      mean_jitter_ms: +(delay * 0.1).toFixed(1), loss_pct: +loss.toFixed(2),
    })
  }
  for (let i = 0; i < web; i++) mk('web', i)
  for (let i = 0; i < file; i++) mk('file', web + i)

  const agg = (fs) => {
    const tx = fs.reduce((s, f) => s + f.tx_packets, 0)
    const rx = fs.reduce((s, f) => s + f.rx_packets, 0)
    return {
      flows: fs.length,
      throughput_mbps: +fs.reduce((s, f) => s + f.throughput_mbps, 0).toFixed(2),
      mean_delay_ms: rx ? +(fs.reduce((s, f) => s + f.mean_delay_ms * f.rx_packets, 0) / rx).toFixed(1) : null,
      loss_pct: tx ? +(((tx - rx) / tx) * 100).toFixed(2) : null,
    }
  }
  const all = agg(flows)
  return {
    schema_version: '1.0',
    simulator: 'fake',
    run_info: {
      run_id: run.run_id, option: c.option ?? 'A', load: c.traffic?.load ?? 'low',
      seed: c.sim?.seed ?? 1, run: c.sim?.run ?? 1, duration_s: c.sim?.duration_s ?? 30, wall_time_s: 8,
    },
    topology: { nodes, links },
    summary: {
      flows: all.flows, total_throughput_mbps: all.throughput_mbps, mean_delay_ms: all.mean_delay_ms,
      mean_jitter_ms: all.mean_delay_ms === null ? null : +(all.mean_delay_ms * 0.1).toFixed(1),
      loss_pct: all.loss_pct, pdr_pct: all.loss_pct === null ? null : +(100 - all.loss_pct).toFixed(2),
    },
    by_profile: { web: agg(flows.filter((f) => f.profile === 'web')), file: agg(flows.filter((f) => f.profile === 'file')) },
    flows,
    raw_files: [],
  }
}

/** Kiểm tra vài giới hạn chính (mục 4.1), trả lỗi dạng FastAPI */
function validate(c) {
  const errs = []
  const add = (loc, msg) => errs.push({ loc: ['body', ...loc], msg, type: 'value_error' })
  if (!c || typeof c !== 'object') return [{ loc: ['body'], msg: 'Body phải là JSON object', type: 'type_error' }]
  if (!c.scenario_name) add(['scenario_name'], 'Thiếu tên kịch bản')
  else if ([...c.scenario_name].length > 60) add(['scenario_name'], 'Tên kịch bản tối đa 60 ký tự')
  c.traffic?.profiles?.forEach((p, i) => {
    if (!Number.isInteger(p.sessions) || p.sessions < 0 || p.sessions > 40) add(['traffic', 'profiles', i, 'sessions'], `Số phiên ${p.type} phải từ 0 đến 40`)
  })
  if (!Array.isArray(c.aps) || c.aps.length < 1 || c.aps.length > 4) add(['aps'], 'Số AP phải từ 1 đến 4')
  const u = c.traffic?.wifi_users
  if (typeof u !== 'number' || u < 1 || u > 40) add(['traffic', 'wifi_users'], 'Số người dùng Wi-Fi phải từ 1 đến 40')
  if (!['low', 'high'].includes(c.traffic?.load)) add(['traffic', 'load'], 'Mức tải phải là "low" hoặc "high"')
  return errs
}

function send(res, code, body) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  })
  res.end(JSON.stringify(body))
}

// Vài lần chạy có sẵn để trang danh sách không trống
function seed(config, agoMs) {
  const id = newId()
  runs.set(id, { run_id: id, config, created: Date.now() - agoMs })
}
const base = JSON.parse(readFileSync(new URL('./config_a.json', import.meta.url), 'utf8'))
const threeAps = [...base.aps, { id: 'ap3', position: 'P3', channel: 48 }]
const lowTraffic = { load: 'low', wifi_users: 26, profiles: [{ type: 'web', sessions: 15 }, { type: 'file', sessions: 3 }] }
seed({ ...base, scenario_name: 'Phuong an A - tai thap', traffic: lowTraffic }, 900000)
seed({ ...base, scenario_name: 'Phuong an A - tai cao' }, 800000)
seed({ ...base, scenario_name: 'Phuong an B - tai cao', option: 'B', aps: threeAps }, 600000)
seed({ ...base, scenario_name: 'Phuong an C - tai cao', option: 'C', aps: threeAps, bottleneck: { ...base.bottleneck, bandwidth_mbps: 100 } }, 400000)
seed({ ...base, scenario_name: 'Thu loi FAIL_SIM', option: 'C' }, 120000)

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`)
    const parts = url.pathname.split('/').filter(Boolean) // ['api','runs',id,'result']
    if (req.method === 'OPTIONS') return send(res, 204, {})

    if (req.method === 'POST' && url.pathname === '/api/runs') {
      let raw = ''
      req.on('data', (c) => (raw += c))
      req.on('end', () => {
        let config
        try { config = JSON.parse(raw) } catch { return send(res, 422, { detail: [{ loc: ['body'], msg: 'JSON không hợp lệ', type: 'json_invalid' }] }) }
        const errs = validate(config)
        if (errs.length) return send(res, 422, { detail: errs })
        const id = newId()
        runs.set(id, { run_id: id, config, created: Date.now() })
        send(res, 200, { run_id: id })
      })
      return
    }

    if (req.method !== 'GET') return send(res, 405, { detail: 'Method not allowed' })
    if (url.pathname === '/api/meta/positions')
      return send(res, 200, { P1: [2, 2], P2: [18, 2], P3: [10, 5], P4: [2, 8], P5: [18, 8] })
    if (url.pathname === '/api/meta/profiles') return send(res, 200, readScenario('traffic-profiles.json'))
    if (url.pathname === '/api/scenarios')
      return send(res, 200, {
        variants: namesIn(VARIANTS).map((name) => ({ name, option: readScenario(`${VARIANTS}${name}.json`).option })),
        loads: namesIn(LOADS).map((name) => readScenario(`${LOADS}${name}.json`).traffic),
      })
    if (parts[0] === 'api' && parts[1] === 'scenarios' && parts.length === 3) {
      if (!namesIn(VARIANTS).includes(parts[2])) return send(res, 404, { detail: 'Không tìm thấy kịch bản' })
      return send(res, 200, readScenario(`${VARIANTS}${parts[2]}.json`))
    }
    if (url.pathname === '/api/runs')
      return send(res, 200, [...runs.values()].sort((a, b) => b.created - a.created).map(summaryOf))

    if (parts[0] === 'api' && parts[1] === 'runs' && parts[2]) {
      const run = runs.get(parts[2])
      if (!run) return send(res, 404, { detail: 'Không tìm thấy lần chạy' })
      if (!parts[3]) return send(res, 200, statusOf(run))
      if (parts[3] === 'config') return send(res, 200, run.config)
      if (parts[3] === 'result') {
        if (stateOf(run) !== 'done') return send(res, 404, { detail: 'Lần chạy chưa xong' })
        return send(res, 200, resultOf(run))
      }
    }
    send(res, 404, { detail: 'Không có đường dẫn này' })
  })
  .listen(PORT, () => console.log(`Backend GIẢ chạy ở http://localhost:${PORT} (Ctrl+C để tắt)`))
