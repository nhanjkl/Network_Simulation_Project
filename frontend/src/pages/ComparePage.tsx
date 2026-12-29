// F5: so sánh phương án.
import { useEffect, useState } from 'react'
import { getConfig, getResult, listRuns } from '../api/client'
import ConstraintBadge from '../components/ConstraintBadge'
import MetricChart from '../components/MetricChart'
import NumberField from '../components/NumberField'
import { LOAD_LABEL } from '../lib/config'
import { yearlyCost } from '../lib/cost'
import { errorText, num, vnd } from '../lib/format'
import type { Config, Result, RunSummary } from '../types'

interface Item {
  id: string
  name: string
  config: Config
  result: Result
}

const MAX = 6
/** Các phần phải giống nhau thì so sánh mới công bằng */
const conditions = (c: Config) => JSON.stringify([c.traffic.load, c.traffic.wifi_users, c.traffic.profiles, c.wired.desktops, c.sim.duration_s, c.sim.warmup_s])

export default function ComparePage() {
  const [runs, setRuns] = useState<RunSummary[]>([])
  const [picked, setPicked] = useState<string[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [error, setError] = useState('')
  const [maxDelay, setMaxDelay] = useState(100)
  const [maxLoss, setMaxLoss] = useState(5)
  const [maxCost, setMaxCost] = useState(20)

  useEffect(() => {
    listRuns()
      .then((all) => setRuns(all.filter((r) => r.state === 'done')))
      .catch((e) => setError(errorText(e)))
  }, [])

  useEffect(() => {
    let active = true
    Promise.all(
      picked.map(async (id) => {
        const [config, result] = await Promise.all([getConfig(id), getResult(id)])
        return { id, config, result, name: `${config.option} · ${config.traffic.load} · ${id.slice(0, 4)}` }
      }),
    )
      .then((x) => {
        if (!active) return
        setItems(x)
        setError('')
      })
      .catch((e) => active && setError(errorText(e)))
    return () => {
      active = false
    }
  }, [picked])

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const shown = items.filter((i) => picked.includes(i.id))
  const costLimit = maxCost * 1_000_000

  const rows: [string, (i: Item) => string][] = [
    ['Số AP', (i) => String(i.config.aps.length)],
    ['Internet', (i) => `${i.config.bottleneck.bandwidth_mbps} Mbps`],
    ['Mức tải', (i) => LOAD_LABEL[i.config.traffic.load]],
    ['Throughput', (i) => num(i.result.summary.total_throughput_mbps, 'Mbps')],
    ['Delay', (i) => num(i.result.summary.mean_delay_ms, 'ms')],
    ['Jitter', (i) => num(i.result.summary.mean_jitter_ms, 'ms')],
    ['Mất gói', (i) => num(i.result.summary.loss_pct, '%')],
    ['Chi phí 12 tháng (giả định)', (i) => vnd(yearlyCost(i.config))],
  ]
  const chart = (get: (r: Result) => number | null) => shown.map((i) => ({ name: i.name, value: get(i.result) }))

  return (
    <div className="stack">
      <div className="card">
        <h2>So sánh phương án</h2>
        <p className="muted">Chọn từ 2 đến {MAX} lần chạy đã hoàn tất.</p>
        {error && <div className="alert error">{error}</div>}
        {runs.length === 0 && !error && <p className="muted">Chưa có lần chạy nào hoàn tất.</p>}
        <div className="checks">
          {runs.map((r) => (
            <label key={r.run_id}>
              <input type="checkbox" checked={picked.includes(r.run_id)} disabled={!picked.includes(r.run_id) && picked.length >= MAX} onChange={() => toggle(r.run_id)} />
              {r.scenario_name} <span className="muted small">{r.run_id.slice(0, 8)}</span>
            </label>
          ))}
        </div>
      </div>

      {shown.length >= 2 && (
        <>
          {new Set(shown.map((i) => conditions(i.config))).size > 1 && (
            <div className="alert warn">Các lần chạy khác nhau về tải, số máy hoặc thời gian, nên chênh lệch không chỉ do phương án mạng.</div>
          )}
          {shown.some((i) => i.result.simulator === 'fake') && <div className="alert warn">Có số liệu giả (fake), không dùng cho báo cáo.</div>}
          <div className="card">
            <h3>Ràng buộc của bạn</h3>
            <div className="grid">
              <NumberField label="Delay tối đa (ms)" min={0} max={10000} step="any" value={maxDelay} onChange={setMaxDelay} />
              <NumberField label="Mất gói tối đa (%)" min={0} max={100} step="any" value={maxLoss} onChange={setMaxLoss} />
              <NumberField label="Ngân sách 12 tháng (triệu ₫)" min={0} max={1000} step="any" value={maxCost} onChange={setMaxCost} />
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Chỉ số</th>
                    {shown.map((i) => (
                      <th key={i.id}>{i.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, get]) => (
                    <tr key={label}>
                      <th>{label}</th>
                      {shown.map((i) => (
                        <td key={i.id}>{get(i)}</td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th>Delay đạt?</th>
                    {shown.map((i) => (
                      <td key={i.id}>
                        <ConstraintBadge value={i.result.summary.mean_delay_ms} max={maxDelay} />
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th>Mất gói đạt?</th>
                    {shown.map((i) => (
                      <td key={i.id}>
                        <ConstraintBadge value={i.result.summary.loss_pct} max={maxLoss} />
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th>Ngân sách đạt?</th>
                    {shown.map((i) => (
                      <td key={i.id}>
                        <ConstraintBadge value={yearlyCost(i.config)} max={costLimit} />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="charts">
            <MetricChart title="Throughput" unit="Mbps" data={chart((r) => r.summary.total_throughput_mbps)} />
            <MetricChart title="Delay" unit="ms" data={chart((r) => r.summary.mean_delay_ms)} />
            <MetricChart title="Mất gói" unit="%" data={chart((r) => r.summary.loss_pct)} />
          </div>
        </>
      )}
    </div>
  )
}
