// F2: thiết lập lưu lượng.
import NumberField from '../components/NumberField'
import SubmitPanel from '../components/SubmitPanel'
import { LOADS, LOAD_LABEL, sessions } from '../lib/config'
import { useDraft } from '../state/draftContext'
import type { Load, Profile, TrafficConfig } from '../types'

const PROFILES: { type: Profile; title: string; desc: string }[] = [
  { type: 'web', title: 'Duyệt web (tương tác)', desc: 'TCP, gửi ngắt quãng ở 1 Mbps: bật trung bình 1 s, nghỉ 2 s.' },
  { type: 'file', title: 'Truyền file (nặng)', desc: 'TCP, mỗi phiên gửi 20 MB, bắt đầu rải trong 2 s.' },
]

export default function TrafficPage() {
  const { config, setConfig } = useDraft()
  const t = config.traffic
  const set = (traffic: TrafficConfig) => setConfig({ ...config, traffic })
  const setSessions = (type: Profile, n: number) =>
    set({ ...t, profiles: PROFILES.map((p) => ({ type: p.type, sessions: p.type === type ? n : sessions(t, p.type) })) })

  return (
    <div className="split">
      <section className="card">
        <h2>Lưu lượng</h2>
        <p className="muted">Chọn mức tải mẫu, sau đó chỉnh số phiên nếu cần.</p>
        <div className="presets">
          {(Object.keys(LOADS) as Load[]).map((load) => (
            <button key={load} className={`btn preset ${t.load === load ? 'selected' : ''}`} onClick={() => set(structuredClone(LOADS[load]))}>
              <b>{LOAD_LABEL[load]}</b>
              <span>
                {sessions(LOADS[load], 'web')} web, {sessions(LOADS[load], 'file')} file
              </span>
            </button>
          ))}
        </div>
        <NumberField label="Số người dùng Wi-Fi" min={1} max={40} value={t.wifi_users} onChange={(v) => set({ ...t, wifi_users: v })} />
        {PROFILES.map((p) => (
          <div key={p.type}>
            <NumberField label={`${p.title}: số phiên`} min={0} max={40} value={sessions(t, p.type)} onChange={(v) => setSessions(p.type, v)} />
            <p className="muted small">{p.desc}</p>
          </div>
        ))}
      </section>
      <SubmitPanel />
    </div>
  )
}
