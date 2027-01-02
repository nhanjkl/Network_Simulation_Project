// F5: so sánh phương án A / B / C ở cùng một mức tải.
// Lấy tất cả lần chạy đã xong -> gom theo phương án -> trung bình ± độ lệch chuẩn -> xét ngưỡng.
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { Config, Load, Result, RunSummary } from '../types'
import { getConfig, getResult, listRuns } from '../api/client'
import type { Threshold } from '../lib/thresholds'
import { DEFAULT_THRESHOLDS, forLoad } from '../lib/thresholds'
import type { OptionAgg } from '../lib/compare'
import { aggregate, checks, findInsight, recommend } from '../lib/compare'
import { LOADS, OPTIONS, OPTION_INFO } from '../lib/scenarios'
import { LOAD_LABEL } from '../lib/format'
import ThresholdPanel from '../components/compare/ThresholdPanel'
import CompareTable from '../components/compare/CompareTable'
import CompareCharts from '../components/compare/CompareCharts'

// v2: bộ ngưỡng theo D3; không đọc số cũ (45 ms...) còn lưu trong trình duyệt
const THR_KEY = 'netsim.thresholds.v2'
const TARGET_KEY = 'netsim.runsPerCell'
const BASE_OPTIONS: readonly string[] = OPTIONS

function loadThresholds(): Threshold[] {
  try {
    const saved = JSON.parse(localStorage.getItem(THR_KEY) ?? '{}') as Record<string, number>
    return DEFAULT_THRESHOLDS.map((t) => (t.value !== null && typeof saved[t.key] === 'number' ? { ...t, value: saved[t.key] } : t))
  } catch {
    return DEFAULT_THRESHOLDS
  }
}

function loadTarget(): number {
  try {
    const n = Number(localStorage.getItem(TARGET_KEY))
    return n > 0 ? n : 3
  } catch {
    return 3
  }
}

function toCsv(aggs: OptionAgg[], ts: Threshold[], load: Load): string {
  const head = ['muc_tai', 'phuong_an', 'ten', 'so_lan_chay']
  for (const t of ts) head.push(`${t.key}_tb`, `${t.key}_sd`, `${t.key}_dat`)
  const rows = aggs.map((a) => {
    const ok = checks(a, ts)
    const cells: (string | number)[] = [load, a.option, OPTION_INFO[a.option]?.name ?? '', a.runs]
    for (const t of ts) {
      const s = a.metrics[t.key]
      cells.push(s ? s.mean.toFixed(3) : '', s ? s.sd.toFixed(3) : '', ok[t.key] === null ? '' : ok[t.key] ? 'dat' : 'chua_dat')
    }
    return cells.join(',')
  })
  return [head.join(','), ...rows].join('\n')
}

export default function ComparePage() {
  const [params, setParams] = useSearchParams()
  const load: Load = params.get('load') === 'low' ? 'low' : 'high'

  const [runs, setRuns] = useState<RunSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [thresholds, setThresholds] = useState<Threshold[]>(loadThresholds)
  const [target] = useState(loadTarget)
  // Bộ nhớ tạm: đổi qua lại Tải thấp / Tải cao không phải tải lại
  const [results, setResults] = useState<Record<string, Result>>({})
  const [configs, setConfigs] = useState<Record<string, Config>>({})
  // Đã tải xong số liệu cho mức tải nào (kể cả lần chạy bị lỗi khi tải result)
  const [loadedKey, setLoadedKey] = useState('')

  useEffect(() => {
    listRuns()
      .then(setRuns)
      .catch((e: Error) => setError(e.message))
  }, [])

  const doneRuns = useMemo(() => (runs ?? []).filter((r) => r.state === 'done' && r.load === load), [runs, load])
  const allCached = doneRuns.every((r) => r.run_id in results)
  const loadingData = !error && (runs === null || (!allCached && loadedKey !== `${load}:${doneRuns.length}`))

  // Tải result.json của các lần chạy xong, và config của 1 lần chạy mỗi phương án (để biết số AP, băng thông, chi phí)
  useEffect(() => {
    // Đã thử tải cho đúng danh sách này rồi thì thôi (tránh tải lại mãi lần chạy bị lỗi)
    if (!runs || loadedKey === `${load}:${doneRuns.length}`) return
    let alive = true
    const needResults = doneRuns.filter((r) => !(r.run_id in results))
    const firstOf = new Map<string, RunSummary>()
    for (const r of doneRuns) if (!firstOf.has(r.option)) firstOf.set(r.option, r)
    const needConfigs = [...firstOf.values()].filter((r) => !(`${r.option}-${load}` in configs))
    if (needResults.length === 0 && needConfigs.length === 0) return
    Promise.all([
      Promise.all(needResults.map((r) => getResult(r.run_id).then((res) => [r.run_id, res] as const).catch(() => null))),
      Promise.all(needConfigs.map((r) => getConfig(r.run_id).then((c) => [`${r.option}-${load}`, c] as const).catch(() => null))),
    ]).then(([rs, cs]) => {
      if (!alive) return
      setResults((old) => ({ ...old, ...Object.fromEntries(rs.filter((x) => x !== null)) }))
      setConfigs((old) => ({ ...old, ...Object.fromEntries(cs.filter((x) => x !== null)) }))
      setLoadedKey(`${load}:${doneRuns.length}`)
    })
    return () => {
      alive = false
    }
  }, [runs, doneRuns, load, results, configs, loadedKey])

  // Luôn có cột A, B, C; phương án khác (nếu nhóm tự tạo) thêm vào sau
  const options = useMemo(() => {
    const extra = [...new Set(doneRuns.map((r) => r.option))].filter((o) => !BASE_OPTIONS.includes(o)).sort()
    return [...BASE_OPTIONS, ...extra]
  }, [doneRuns])

  const aggs: OptionAgg[] = options.map((o) => {
    const rs = doneRuns
      .filter((r) => r.option === o)
      .map((r) => results[r.run_id])
      .filter((r): r is Result => !!r)
    return aggregate(o, rs, configs[`${o}-${load}`] ?? null)
  })
  // Ràng buộc chỉ xét ở tải cao (mục 6.2)
  const active = forLoad(thresholds, load)
  const reco = recommend(aggs, active)
  const insight = findInsight(aggs)
  const counts = new Set(aggs.filter((a) => a.runs > 0).map((a) => a.runs))
  const hasFake = aggs.some((a) => a.hasFake)
  const anyData = aggs.some((a) => a.runs > 0)
  const isDefault = thresholds.every((t, i) => t.value === DEFAULT_THRESHOLDS[i].value)

  const setThreshold = (key: Threshold['key'], value: number) => {
    const next = thresholds.map((t) => (t.key === key ? { ...t, value } : t))
    setThresholds(next)
    try {
      const keep = Object.fromEntries(next.filter((t) => Number.isFinite(t.value)).map((t) => [t.key, t.value]))
      localStorage.setItem(THR_KEY, JSON.stringify(keep))
    } catch {
      /* trình duyệt chặn lưu thì bỏ qua */
    }
  }
  const resetThresholds = () => {
    setThresholds(DEFAULT_THRESHOLDS)
    try {
      localStorage.removeItem(THR_KEY)
    } catch {
      /* bỏ qua */
    }
  }

  const downloadCsv = () => {
    const blob = new Blob(['\uFEFF' + toCsv(aggs, active, load)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `so-sanh-${load === 'low' ? 'tai-thap' : 'tai-cao'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="cmp-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">So sánh phương án</h1>
          <p className="page-sub">
            Cùng điều kiện tải · trung bình ± độ lệch chuẩn của{' '}
            {counts.size === 1 ? `${[...counts][0]} lần chạy` : 'các lần chạy đã xong'} mỗi phương án
            {hasFake && <span className="cmp-fake"> · có số liệu giả lập, chưa phải ns-3</span>}
          </p>
        </div>
        <div className="page-actions">
          <div className="load-seg" role="group" aria-label="Mức tải">
            {LOADS.map((l) => (
              <button
                key={l}
                type="button"
                className={l === load ? 'load-seg-btn is-on' : 'load-seg-btn'}
                aria-pressed={l === load}
                onClick={() => setParams({ load: l }, { replace: true })}
              >
                {LOAD_LABEL[l]}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-ghost" onClick={downloadCsv} disabled={!anyData}>
            Tải bảng CSV
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {load === 'high' ? (
        <ThresholdPanel thresholds={thresholds} onChange={setThreshold} onReset={resetThresholds} isDefault={isDefault} />
      ) : (
        <p className="muted">Tiêu chí chọn phương án chỉ xét ở tải cao. Số liệu tải thấp dưới đây để tham khảo.</p>
      )}

      {!error && !loadingData && !anyData ? (
        <div className="card empty-state">
          <strong>Chưa có lần chạy nào xong ở mức {LOAD_LABEL[load].toLowerCase()}.</strong>
          <span className="muted">Mỗi phương án cần ít nhất 1 lần chạy xong (nên đủ {target} lần) để so sánh.</span>
          <Link className="btn btn-primary" to="/runs">Đến trang Lần chạy</Link>
        </div>
      ) : !error ? (
        <>
          <section className="card card-flush cmp-main" aria-label="Bảng so sánh" aria-busy={loadingData}>
            {loadingData && !anyData ? (
              <p className="muted cmp-loading">Đang tải số liệu…</p>
            ) : (
              <CompareTable
                aggs={aggs}
                thresholds={active}
                recommended={reco?.option ?? null}
                fullMatch={reco?.full ?? false}
                load={load}
                target={target}
              />
            )}
            {reco && (
              <p className="cmp-why">
                <strong>{reco.full ? `Vì sao khuyến nghị ${reco.option}:` : 'Không phương án nào đạt đủ ràng buộc:'}</strong> {reco.why}{' '}
                <span className="muted">Kết luận chỉ đúng trong phạm vi mô hình ns-3 và các giả định đã dùng.</span>
              </p>
            )}
          </section>

          <CompareCharts aggs={aggs.filter((a) => a.runs > 0)} thresholds={active} />

          {insight && (
            <section className="cmp-insight" aria-label="Kết quả không hiển nhiên">
              <span className="cmp-insight-mark" aria-hidden="true">!</span>
              <div>
                <h3 className="cmp-insight-title">{insight.title}</h3>
                <p className="cmp-insight-body">{insight.body}</p>
              </div>
            </section>
          )}
        </>
      ) : null}
    </div>
  )
}
