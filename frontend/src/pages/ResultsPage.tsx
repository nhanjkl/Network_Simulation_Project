// F4: kết quả một lần chạy.
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError, createRun, getConfig, getResult } from '../api/client'
import type { Config, Result } from '../types'
import ConstraintBadge from '../components/ConstraintBadge'
import MetricChart from '../components/MetricChart'
import TopologyView from '../components/TopologyView'
import ResultTable from '../components/ResultTable'
import { DEFAULT_THRESHOLDS, constraintsOf, forLoad, passes, pdrOf } from '../lib/thresholds'
import { costOf } from '../lib/office'
import { LOAD_LABEL, formatNum, formatVnd } from '../lib/format'

export default function ResultsPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [result, setResult] = useState<Result | null>(null)
  const [config, setConfig] = useState<Config | null>(null)
  const [error, setError] = useState<{ status: number; message: string } | null>(null)
  const [rerunning, setRerunning] = useState(false)

  useEffect(() => {
    let alive = true
    setResult(null)
    setError(null)
    Promise.all([getResult(id), getConfig(id).catch(() => null)])
      .then(([r, c]) => {
        if (!alive) return
        setResult(r)
        setConfig(c)
      })
      .catch((e) => {
        if (!alive) return
        setError(e instanceof ApiError ? { status: e.status, message: e.message } : { status: 0, message: String(e) })
      })
    return () => {
      alive = false
    }
  }, [id])

  if (error) {
    return (
      <div className="card empty-state">
        <h1 className="page-title">{error.status === 404 ? 'Chưa có kết quả' : 'Không tải được kết quả'}</h1>
        <p className="muted">
          {error.status === 404 ? 'Lần chạy này chưa xong hoặc không tồn tại. Xem trạng thái ở trang Lần chạy.' : error.message}
        </p>
        <Link className="btn btn-primary" to="/runs">Về danh sách lần chạy</Link>
      </div>
    )
  }
  if (!result) return <div className="card empty-state"><p className="muted">Đang tải kết quả…</p></div>

  const { run_info: info, summary, by_profile: byProfile } = result
  const cost = config ? costOf(config) : null
  const values: Record<string, number | null> = {
    throughput: summary.total_throughput_mbps,
    // Ràng buộc chỉ xét lưu lượng web
    delay: byProfile.web.mean_delay_ms,
    pdr: pdrOf(byProfile.web),
    cost: cost === null ? null : cost / 1_000_000,
  }
  const thresholds = forLoad(DEFAULT_THRESHOLDS, info.load)
  const verdicts = constraintsOf(thresholds).map((t) => ({ t, ok: passes(t, values[t.key]) }))
  const passed = verdicts.filter((v) => v.ok).length
  const failedNames = verdicts.filter((v) => v.ok !== true).map((v) => v.t.label)
  const isFake = result.simulator === 'fake'
  const sessions = (type: 'web' | 'file') => config?.traffic.profiles.find((p) => p.type === type)?.sessions

  const download = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `result-${info.run_id || id}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const rerun = async () => {
    if (!config) return
    setRerunning(true)
    try {
      await createRun(config)
      navigate('/runs')
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e))
      setRerunning(false)
    }
  }

  return (
    <div className="results-layout">
      <aside className="results-aside">
        <section className="run-hero">
          <div className="run-hero-id">Lần chạy {info.run_id || id}</div>
          <h1 className="run-hero-title">
            Phương án {info.option} · {LOAD_LABEL[info.load]}
          </h1>
          <div className="run-hero-sub">
            Seed {info.seed} · Run {info.run} · {info.duration_s} s mô phỏng
          </div>
          <div className={`run-hero-source ${isFake ? 'is-fake' : ''}`}>
            {isFake ? 'Số liệu giả (chưa phải ns-3)' : `Kết quả từ ${result.simulator} · chạy mất ${formatNum(info.wall_time_s, 1)} s`}
          </div>
          {verdicts.length > 0 ? <div className="verdict">
            <div className={`verdict-ring ${passed === verdicts.length ? 'is-good' : ''}`}>
              {passed}/{verdicts.length}
            </div>
            <div>
              <div className="verdict-title">Đạt {passed} trên {verdicts.length} ràng buộc</div>
              <div className="verdict-sub">
                {failedNames.length ? `Chưa đạt: ${failedNames.join(', ')}` : 'Đáp ứng mọi yêu cầu đã đặt'}
              </div>
            </div>
          </div> : <div className="run-hero-sub">Tải thấp chỉ để tham khảo, không xét đạt / chưa đạt</div>}
        </section>

        <section className="card">
          <h2 className="section-title">Cấu hình đã chạy</h2>
          {config ? (
            <dl className="kv">
              <dt>Access point</dt>
              <dd>{config.aps.length} ({config.aps.map((a) => a.position).join(', ')})</dd>
              <dt>Internet</dt>
              <dd>{config.bottleneck.bandwidth_mbps} Mbps · {config.bottleneck.delay_ms} ms</dd>
              <dt>Người dùng Wi-Fi</dt>
              <dd>{config.traffic.wifi_users}</dd>
              <dt>Máy bàn</dt>
              <dd>{config.wired.desktops}</dd>
              <dt>Phiên web / file</dt>
              <dd>{sessions('web') ?? 0} / {sessions('file') ?? 0}</dd>
              <dt>Chi phí 12 tháng*</dt>
              <dd>{formatVnd(cost)}</dd>
            </dl>
          ) : (
            <p className="muted">Không lấy được cấu hình của lần chạy này.</p>
          )}
          <p className="fine-print">* Giá giả định, chỉ để so sánh</p>
        </section>

        <div className="aside-actions">
          <Link className="btn btn-primary btn-block" to={`/compare?load=${info.load}`}>So sánh với các phương án khác</Link>
          <div className="btn-row">
            <button className="btn btn-ghost" onClick={rerun} disabled={!config || rerunning}>{rerunning ? 'Đang gửi…' : 'Chạy lại'}</button>
            <button className="btn btn-ghost" onClick={download}>Tải JSON</button>
          </div>
        </div>
      </aside>

      <div className="results-main">
        <div className="grid-2">
          {thresholds.map((t) => (
            <ConstraintBadge
              key={t.key}
              threshold={t}
              value={values[t.key]}
              note={t.key === 'cost' ? 'Dùng để chọn cái rẻ nhất trong các phương án đạt · giá giả định' : undefined}
            />
          ))}
        </div>
        <TopologyView topology={result.topology} config={config} />
        <MetricChart web={byProfile.web} file={byProfile.file} webSessions={sessions('web')} fileSessions={sessions('file')} />
        <ResultTable flows={result.flows} />
      </div>
    </div>
  )
}
