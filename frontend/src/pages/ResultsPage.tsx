// F4: kết quả. Hỏi trạng thái mỗi 2 giây cho đến khi xong hoặc lỗi.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, getResult, getRun } from '../api/client'
import MetricChart from '../components/MetricChart'
import ResultTable from '../components/ResultTable'
import TopologyView from '../components/TopologyView'
import { LOAD_LABEL } from '../lib/config'
import { errorText, num } from '../lib/format'
import type { Result, RunStatus } from '../types'

export default function ResultsPage() {
  const { id = '' } = useParams()
  return <RunReport key={id} id={id} />
}

function RunReport({ id }: { id: string }) {
  const [status, setStatus] = useState<RunStatus | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let timer = 0
    async function tick() {
      try {
        const s = await getRun(id)
        if (!active) return
        setStatus(s)
        setError('')
        if (s.state === 'error') return
        if (s.state === 'done') {
          const r = await getResult(id)
          if (active) setResult(r)
          return
        }
      } catch (e) {
        if (!active) return
        setError(errorText(e))
        if (e instanceof ApiError && e.status === 404) return // không có lần chạy này
      }
      timer = window.setTimeout(tick, 2000)
    }
    tick()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [id])

  if (!result)
    return (
      <div className="card">
        <h2>Lần chạy {id.slice(0, 8)}</h2>
        {error && <div className="alert error">{error}</div>}
        {status?.state === 'error' && <div className="alert error">Mô phỏng thất bại: {status.error ?? 'không rõ nguyên nhân'}</div>}
        {status && status.state !== 'error' && (
          <p>
            <span className={`badge ${status.state}`}>{status.state}</span> Trang tự cập nhật khi mô phỏng xong.
          </p>
        )}
        {!status && !error && <p className="muted">Đang tải…</p>}
        <Link to="/runs">← Danh sách lần chạy</Link>
      </div>
    )

  const s = result.summary
  const info = result.run_info
  const profiles = Object.entries(result.by_profile)
  const chart = (key: 'throughput_mbps' | 'mean_delay_ms' | 'loss_pct') => profiles.map(([name, p]) => ({ name, value: p[key] }))
  const stats = [
    ['Tổng throughput', num(s.total_throughput_mbps, 'Mbps')],
    ['Delay trung bình', num(s.mean_delay_ms, 'ms')],
    ['Jitter trung bình', num(s.mean_jitter_ms, 'ms')],
    ['Mất gói', num(s.loss_pct, '%')],
    ['PDR', num(s.pdr_pct, '%')],
    ['Số luồng', String(s.flows)],
  ]
  return (
    <div className="stack">
      <div className="card">
        <h2>Kết quả lần chạy {id.slice(0, 8)}</h2>
        <p className="muted">
          Phương án {info.option} · {LOAD_LABEL[info.load]} · {info.duration_s} s · seed {info.seed}, run {info.run} · {result.simulator}
        </p>
        {result.simulator === 'fake' && <div className="alert warn">Đây là số liệu giả để thử giao diện, không phải kết quả ns-3.</div>}
      </div>
      <div className="stats">
        {stats.map(([label, value]) => (
          <div className="card stat" key={label}>
            <span className="muted small">{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <div className="charts">
        <MetricChart title="Throughput" unit="Mbps" data={chart('throughput_mbps')} />
        <MetricChart title="Delay" unit="ms" data={chart('mean_delay_ms')} />
        <MetricChart title="Mất gói" unit="%" data={chart('loss_pct')} />
      </div>
      <div className="card">
        <h3>Sơ đồ mạng</h3>
        <TopologyView nodes={result.topology.nodes} links={result.topology.links} />
      </div>
      <div className="card">
        <h3>Chi tiết từng luồng</h3>
        <ResultTable flows={result.flows} />
      </div>
    </div>
  )
}
