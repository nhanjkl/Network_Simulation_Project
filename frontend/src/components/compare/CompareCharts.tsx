// 3 biểu đồ thanh ngang: PDR web, độ trễ web, throughput tổng. Có râu ± độ lệch chuẩn và vạch ngưỡng đỏ.
// Thanh xanh lá = đạt ngưỡng, xanh đậm = chưa đạt hoặc chỉ tham khảo.
import type { Threshold } from '../../lib/thresholds'
import { passes } from '../../lib/thresholds'
import type { OptionAgg } from '../../lib/compare'
import { formatNum } from '../../lib/format'

interface Props {
  aggs: OptionAgg[]
  thresholds: Threshold[]
}

const CHART_KEYS: Threshold['key'][] = ['pdr', 'delay', 'throughput']

function ChartCard({ t, aggs }: { t: Threshold; aggs: OptionAgg[] }) {
  const rows = aggs.filter((a) => a.metrics[t.key] !== null)
  const limit = t.value !== null && Number.isFinite(t.value) ? t.value : null
  const top = Math.max(limit ?? 0, ...rows.map((a) => a.metrics[t.key]!.mean + a.metrics[t.key]!.sd))
  const scale = top * 1.12 || 1
  const at = (v: number) => `${Math.min(100, Math.max(0, (v / scale) * 100))}%`
  const sdDigits = (sd: number) => (sd > 0 && sd < 0.1 ? 2 : 1)

  return (
    <div className="card cmp-chart">
      <div className="cmp-chart-head">
        <h3 className="cmp-chart-title">{t.label} ({t.unit})</h3>
        {limit !== null && <span className="cmp-chart-thr">ngưỡng {formatNum(limit, limit % 1 ? 1 : 0)}</span>}
      </div>
      {rows.length === 0 ? (
        <p className="muted cmp-chart-empty">Chưa có số liệu.</p>
      ) : (
        <div className="cmp-bars">
          {rows.map((a) => {
            const s = a.metrics[t.key]!
            const ok = passes(t, s.mean)
            return (
              <div key={a.option} className="cmp-bar-row">
                <span className="cmp-bar-label">{a.option}</span>
                <div
                  className="cmp-bar-track"
                  role="img"
                  aria-label={`${a.option}: ${formatNum(s.mean, 1)} ± ${formatNum(s.sd, sdDigits(s.sd))} ${t.unit}`}
                >
                  <div className={`cmp-bar-fill ${ok ? 'is-good' : ''}`} style={{ width: at(s.mean) }} />
                  {limit !== null && <div className="cmp-thr-line" style={{ left: at(limit) }} />}
                  {s.sd > 0 && (
                    <div className="cmp-whisker" style={{ left: at(s.mean - s.sd), width: `calc(${at(s.mean + s.sd)} - ${at(s.mean - s.sd)})` }} />
                  )}
                </div>
                <span className="cmp-bar-value">
                  {formatNum(s.mean, 1)}
                  {s.n > 1 && ` ± ${formatNum(s.sd, sdDigits(s.sd))}`}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function CompareCharts({ aggs, thresholds }: Props) {
  return (
    <div className="cmp-charts">
      {CHART_KEYS.map((k) => {
        const t = thresholds.find((x) => x.key === k)
        return t ? <ChartCard key={k} t={t} aggs={aggs} /> : null
      })}
    </div>
  )
}
