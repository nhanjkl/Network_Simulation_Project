// Kiểm tra cấu hình và gửi POST /api/runs.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createRun } from '../api/client'
import { sessions } from '../lib/config'
import { yearlyCost } from '../lib/cost'
import { errorText, vnd } from '../lib/format'
import { validate } from '../lib/validate'
import { useDraft } from '../state/draftContext'

export default function SubmitPanel() {
  const { config } = useDraft()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const errors = validate(config)

  async function submit() {
    setBusy(true)
    setError('')
    try {
      const { run_id } = await createRun(config)
      navigate(`/runs/${encodeURIComponent(run_id)}`)
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
  }

  return (
    <aside className="card sticky">
      <h3>Tóm tắt</h3>
      <dl className="summary">
        <dt>Phương án</dt>
        <dd>{config.option}</dd>
        <dt>Access point</dt>
        <dd>{config.aps.length}</dd>
        <dt>Internet</dt>
        <dd>{config.bottleneck.bandwidth_mbps || '?'} Mbps</dd>
        <dt>Máy Wi-Fi / bàn</dt>
        <dd>
          {config.traffic.wifi_users || 0} / {config.wired.desktops || 0}
        </dd>
        <dt>Phiên web / file</dt>
        <dd>
          {sessions(config.traffic, 'web') || 0} / {sessions(config.traffic, 'file') || 0}
        </dd>
        <dt>Chi phí 12 tháng*</dt>
        <dd>{vnd(yearlyCost(config))}</dd>
      </dl>
      <p className="muted small">* Giá giả định, chỉ để so sánh.</p>
      {errors.length > 0 && (
        <ul className="alert error">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {error && <div className="alert error">{error}</div>}
      <button className="btn primary full" disabled={busy || errors.length > 0} onClick={submit}>
        {busy ? 'Đang gửi…' : 'Chạy mô phỏng'}
      </button>
    </aside>
  )
}
