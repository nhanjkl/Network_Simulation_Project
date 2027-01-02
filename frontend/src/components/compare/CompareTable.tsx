// Bảng so sánh chính: hàng = chỉ số, cột = phương án. Cột khuyến nghị có viền đậm.
import { Link } from 'react-router-dom'
import type { Load } from '../../types'
import type { Threshold } from '../../lib/thresholds'
import { constraintsOf } from '../../lib/thresholds'
import type { OptionAgg } from '../../lib/compare'
import { bestOf, checks, passCount } from '../../lib/compare'
import { OPTION_INFO } from '../../lib/scenarios'
import { formatNum } from '../../lib/format'
import { StatusBadge } from '../ConstraintBadge'

interface Props {
  aggs: OptionAgg[]
  thresholds: Threshold[]
  recommended: string | null
  /** true = đạt mọi ràng buộc thì nhãn là "Khuyến nghị", false = "Vi phạm ít nhất" */
  fullMatch: boolean
  load: Load
  target: number
}

const DIGITS: Record<Threshold['key'], number> = { pdr: 1, delay: 1, cost: 1, throughput: 1 }

function sdDigits(sd: number) {
  return sd > 0 && sd < 0.1 ? 2 : 1
}

export default function CompareTable({ aggs, thresholds, recommended, fullMatch, load, target }: Props) {
  const best = Object.fromEntries(thresholds.map((t) => [t.key, bestOf(aggs, t)]))
  const limits = constraintsOf(thresholds)
  const col = (o: string) => (o === recommended ? 'cmp-col is-reco' : 'cmp-col')

  return (
    <div className="table-wrap">
      <table className="cmp-table">
        <thead>
          <tr>
            <th scope="col" className="cmp-metric-h">Chỉ số</th>
            {aggs.map((a) => {
              const info = OPTION_INFO[a.option]
              return (
                <th key={a.option} scope="col" className={col(a.option)}>
                  {a.option === recommended && (
                    <span className="cmp-reco-tag">{fullMatch ? 'Khuyến nghị' : 'Vi phạm ít nhất'}</span>
                  )}
                  <div className="cmp-opt">
                    <span className="cmp-opt-mark">{a.option}</span>
                    <span>
                      <span className="cmp-opt-name">{info?.name ?? `Phương án ${a.option}`}</span>
                      <span className="cmp-opt-sub">
                        {a.aps !== null ? `${a.aps} AP · ${a.bandwidth} Mbps` : info?.sub}
                        {a.runs > 0 && a.runs < target && <span className="cmp-few"> · mới {a.runs}/{target} lần</span>}
                      </span>
                    </span>
                  </div>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {thresholds.map((t) => (
            <tr key={t.key}>
              <th scope="row" className="cmp-metric">
                <span className="cmp-metric-name">{t.label}</span>
                <span className="cmp-metric-sub">
                  {t.value === null
                    ? 'Chỉ tham khảo'
                    : `Ngưỡng ${t.kind === 'min' ? '≥' : '≤'} ${Number.isFinite(t.value) ? formatNum(t.value, t.value % 1 ? 1 : 0) : '—'} ${t.unit}`}
                  {t.key === 'cost' && ' · giá giả định'}
                </span>
              </th>
              {aggs.map((a) => {
                if (a.runs === 0) {
                  return t.key === thresholds[0].key ? (
                    <td key={a.option} className={col(a.option)} rowSpan={thresholds.length + (limits.length ? 1 : 0)}>
                      <div className="cmp-empty">
                        Chưa có lần chạy xong ở mức tải này.
                        <Link to={`/runs?view=table&option=${a.option}&load=${load}`}>Xem lần chạy →</Link>
                      </div>
                    </td>
                  ) : null
                }
                const s = a.metrics[t.key]
                const ok = checks(a, thresholds)[t.key]
                return (
                  <td key={a.option} className={col(a.option)}>
                    <div className="cmp-cell">
                      <span>
                        <span className="cmp-val">{formatNum(s?.mean ?? null, DIGITS[t.key])}</span>
                        {s && t.key !== 'cost' && s.n > 1 && (
                          <span className="cmp-sd"> ± {formatNum(s.sd, sdDigits(s.sd))}</span>
                        )}
                        <span className="cmp-unit"> {t.unit}</span>
                        {best[t.key] === a.option && <span className="cmp-best">Tốt nhất</span>}
                      </span>
                      {t.value !== null && <StatusBadge ok={ok} />}
                    </div>
                  </td>
                )
              })}
            </tr>
          ))}
          {limits.length > 0 && <tr className="cmp-score-row">
            <th scope="row" className="cmp-metric"><span className="cmp-metric-name">Mức đáp ứng ràng buộc</span></th>
            {aggs.map((a) => {
              if (a.runs === 0) return null
              const k = passCount(a, thresholds)
              return (
                <td key={a.option} className={col(a.option)}>
                  <div className="cmp-segs" role="img" aria-label={`Đạt ${k} trên ${limits.length} ràng buộc`}>
                    {limits.map((t, i) => (
                      <span key={t.key} className={i < k ? 'on' : ''} />
                    ))}
                  </div>
                </td>
              )
            })}
          </tr>}
        </tbody>
      </table>
    </div>
  )
}
