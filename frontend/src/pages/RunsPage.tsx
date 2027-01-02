// F3: chạy và theo dõi mô phỏng.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { createRun, getConfig, getRun, listRuns } from '../api/client'
import type { Load, RunSummary } from '../types'
import { LOADS, OPTIONS, loadSamples, sampleConfig } from '../lib/scenarios'
import { buildCell } from '../components/runs/shared'
import ReadinessCard from '../components/runs/ReadinessCard'
import ExperimentMatrix from '../components/runs/ExperimentMatrix'
import ActivityPanels from '../components/runs/ActivityPanels'
import RunTable from '../components/runs/RunTable'

const POLL_MS = 2000
const TARGET_KEY = 'netsim.runsPerCell'
const TARGET_CHOICES = [3, 5, 10]

function loadTarget(): number {
  try {
    const v = Number(localStorage.getItem(TARGET_KEY))
    return TARGET_CHOICES.includes(v) ? v : 3
  } catch {
    return 3
  }
}

export default function RunsPage() {
  const [params, setParams] = useSearchParams()
  const tableView = params.get('view') === 'table'

  const [runs, setRuns] = useState<RunSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [apiError, setApiError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [finishedAt, setFinishedAt] = useState<Record<string, string | null>>({})
  const [target, setTarget] = useState(loadTarget)
  const [busyLoad, setBusyLoad] = useState<Load | null>(null)
  const [rerunning, setRerunning] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const known = useRef<Set<string>>(new Set()) // lần chạy đã lấy chi tiết (lỗi, giờ xong)

  const load = useCallback(async () => {
    try {
      const list = await listRuns()
      list.sort((a, b) => b.created_at.localeCompare(a.created_at))
      setRuns(list)
      setApiError(null)
      // GET /api/runs không có thông báo lỗi và giờ xong: hỏi riêng các lần chạy vừa kết thúc
      const need = list.filter((r) => (r.state === 'done' || r.state === 'error') && !known.current.has(r.run_id)).slice(0, 20)
      if (need.length) {
        need.forEach((r) => known.current.add(r.run_id))
        const details = await Promise.all(need.map((r) => getRun(r.run_id).catch(() => null)))
        setErrors((old) => ({ ...old, ...Object.fromEntries(details.filter((d) => d?.error).map((d) => [d!.run_id, d!.error!])) }))
        setFinishedAt((old) => ({ ...old, ...Object.fromEntries(details.filter(Boolean).map((d) => [d!.run_id, d!.finished_at])) }))
      }
    } catch (e) {
      setApiError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const active = runs.some((r) => r.state === 'queued' || r.state === 'running')
  useEffect(() => {
    if (!active) return
    const t = setInterval(load, POLL_MS)
    return () => clearInterval(t)
  }, [active, load])

  const changeTarget = (n: number) => {
    setTarget(n)
    try {
      localStorage.setItem(TARGET_KEY, String(n))
    } catch {
      /* không lưu được thì thôi */
    }
  }

  const rows = OPTIONS.map((o) => ({ option: o, low: buildCell(runs, o, 'low'), high: buildCell(runs, o, 'high') }))

  /** Tạo các lần chạy còn thiếu của một mức tải (không tính lần lỗi) */
  const runMissing = async (ld: Load) => {
    const plan = rows.map((r) => {
      const c = r[ld === 'low' ? 'low' : 'high']
      const alive = c.runs.length - c.error
      return { option: r.option, count: Math.max(0, target - alive), start: c.runs.length }
    }).filter((p) => p.count > 0)
    const total = plan.reduce((s, p) => s + p.count, 0)
    if (!total) {
      setNotice('Không còn lần chạy nào cần tạo: các lần chạy còn lại đang chờ hoặc đang chạy.')
      return
    }
    const desc = plan.map((p) => `${p.option}: ${p.count}`).join(', ')
    if (!window.confirm(`Tạo ${total} lần chạy ${ld === 'low' ? 'tải thấp' : 'tải cao'} (${desc})?`)) return
    setBusyLoad(ld)
    try {
      const samples = await loadSamples()
      for (const p of plan) {
        for (let i = 1; i <= p.count; i++) await createRun(sampleConfig(samples, p.option, ld, p.start + i))
      }
      setNotice(`Đã tạo ${total} lần chạy. Trang sẽ tự cập nhật khi chúng chạy xong.`)
      await load()
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e))
    } finally {
      setBusyLoad(null)
    }
  }

  const rerun = async (id: string) => {
    setRerunning(id)
    try {
      await createRun(await getConfig(id))
      await load()
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e))
    } finally {
      setRerunning(null)
    }
  }

  const showMatrix = () => {
    setParams({}, { replace: true })
  }

  return (
    <div className="runs-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">{tableView ? 'Tất cả lần chạy' : 'Tiến độ thí nghiệm'}</h1>
          <p className="page-sub">
            {tableView
              ? 'Bấm vào lần chạy đã xong để xem kết quả.'
              : `3 phương án × 2 mức tải × ${target} lần chạy = ${6 * target} lần chạy. Bấm vào một ô để xem từng lần chạy.`}
          </p>
        </div>
        <div className="page-actions">
          {active && <span className="live-pill"><i />Tự cập nhật mỗi 2 giây</span>}
          {tableView ? (
            <button className="btn btn-ghost" onClick={showMatrix}>← Về tiến độ thí nghiệm</button>
          ) : (
            <label className="target-select">
              Số lần chạy mỗi ô
              <select value={target} onChange={(e) => changeTarget(Number(e.target.value))}>
                {TARGET_CHOICES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          )}
          <Link className="btn btn-primary" to="/scenario">+ Tạo lần chạy mới</Link>
        </div>
      </div>

      {apiError && <div className="alert alert-error"><strong>Không tải được danh sách.</strong> {apiError}</div>}
      {notice && (
        <div className="alert alert-info">
          {notice} <button className="link-btn" onClick={() => setNotice(null)}>Đóng</button>
        </div>
      )}

      {loading ? (
        <div className="card"><p className="muted">Đang tải…</p></div>
      ) : tableView ? (
        <RunTable runs={runs} errors={errors} />
      ) : (
        <>
          <div className="ready-row">
            {LOADS.map((ld) => (
              <ReadinessCard
                key={ld}
                load={ld}
                cells={rows.map((r) => (ld === 'low' ? r.low : r.high))}
                target={target}
                busy={busyLoad === ld}
                onRunMissing={() => runMissing(ld)}
              />
            ))}
          </div>
          <ExperimentMatrix rows={rows} target={target} />
          <ActivityPanels runs={runs} errors={errors} finishedAt={finishedAt} onRerun={rerun} rerunning={rerunning} />
        </>
      )}
    </div>
  )
}
