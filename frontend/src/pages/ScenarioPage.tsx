// F1: thiết lập kịch bản.
import NumberField from '../components/NumberField'
import SubmitPanel from '../components/SubmitPanel'
import TopologyView from '../components/TopologyView'
import { AP_IDS, CHANNELS, OPTIONS, POSITIONS, preset } from '../lib/config'
import { useDraft } from '../state/draftContext'
import type { ApConfig, ApPosition, Channel, Config } from '../types'

export default function ScenarioPage() {
  const { config, setConfig } = useDraft()
  const set = <K extends keyof Config>(key: K, value: Config[K]) => setConfig({ ...config, [key]: value })
  const setAp = (i: number, patch: Partial<ApConfig>) =>
    set('aps', config.aps.map((a, j) => (i === j ? { ...a, ...patch } : a)))

  function addAp() {
    const id = AP_IDS.find((x) => !config.aps.some((a) => a.id === x))
    const position = (Object.keys(POSITIONS) as ApPosition[]).find((p) => !config.aps.some((a) => a.position === p))
    if (id && position) set('aps', [...config.aps, { id, position, channel: CHANNELS[AP_IDS.indexOf(id)] }])
  }

  return (
    <div className="split">
      <div className="stack">
        <section className="card">
          <h2>Cấu hình kịch bản</h2>
          <p className="muted">Bắt đầu từ một phương án mẫu rồi chỉnh theo ý muốn.</p>
          <div className="presets">
            {OPTIONS.map((o) => (
              <button
                key={o.option}
                className={`btn preset ${config.option === o.option ? 'selected' : ''}`}
                onClick={() => {
                  const p = preset(o.option, config.traffic.load)
                  setConfig({ ...p, traffic: config.traffic, sim: config.sim })
                }}
              >
                <b>
                  {o.option}. {o.title}
                </b>
                <span>{o.desc}</span>
              </button>
            ))}
          </div>
          <div className="grid">
            <label className="field">
              <span>Tên kịch bản</span>
              <input value={config.scenario_name} maxLength={60} onChange={(e) => set('scenario_name', e.target.value)} />
            </label>
            <label className="field">
              <span>Tên phương án</span>
              <input value={config.option} maxLength={20} onChange={(e) => set('option', e.target.value)} />
            </label>
          </div>
        </section>

        <section className="card">
          <h3>Access point</h3>
          {config.aps.map((a, i) => (
            <div className="ap-row" key={a.id}>
              <b>{a.id}</b>
              <select aria-label={`Vị trí ${a.id}`} value={a.position} onChange={(e) => setAp(i, { position: e.target.value as ApPosition })}>
                {Object.entries(POSITIONS).map(([k, p]) => (
                  <option key={k} value={k} disabled={config.aps.some((x, j) => j !== i && x.position === k)}>
                    {k} · {p.label}
                  </option>
                ))}
              </select>
              <select aria-label={`Kênh ${a.id}`} value={a.channel} onChange={(e) => setAp(i, { channel: Number(e.target.value) as Channel })}>
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    Kênh {c}
                  </option>
                ))}
              </select>
              <button className="btn" disabled={config.aps.length === 1} onClick={() => set('aps', config.aps.filter((_, j) => j !== i))}>
                Xóa
              </button>
            </div>
          ))}
          <button className="btn" disabled={config.aps.length >= 4} onClick={addAp}>
            + Thêm AP
          </button>
          <TopologyView nodes={config.aps.map((a) => ({ id: a.id, type: 'ap', ...POSITIONS[a.position] }))} />
        </section>

        <section className="card">
          <h3>Mạng có dây và đường truyền Internet</h3>
          <div className="grid">
            <NumberField label="Máy bàn" min={0} max={10} value={config.wired.desktops} onChange={(v) => set('wired', { ...config.wired, desktops: v })} />
            <label className="field">
              <span>Tốc độ LAN</span>
              <select value={config.wired.lan_mbps} onChange={(e) => set('wired', { ...config.wired, lan_mbps: Number(e.target.value) as 100 | 1000 })}>
                <option value={100}>100 Mbps</option>
                <option value={1000}>1000 Mbps</option>
              </select>
            </label>
            <NumberField label="Độ trễ LAN (ms)" min={0} max={10} step="any" value={config.wired.lan_delay_ms} onChange={(v) => set('wired', { ...config.wired, lan_delay_ms: v })} />
            <NumberField label="Băng thông Internet (Mbps)" min={1} max={1000} step="any" value={config.bottleneck.bandwidth_mbps} onChange={(v) => set('bottleneck', { ...config.bottleneck, bandwidth_mbps: v })} />
            <NumberField label="Độ trễ Internet (ms)" min={1} max={100} step="any" value={config.bottleneck.delay_ms} onChange={(v) => set('bottleneck', { ...config.bottleneck, delay_ms: v })} />
            <NumberField label="Hàng đợi router (gói)" min={10} max={1000} value={config.bottleneck.queue_packets} onChange={(v) => set('bottleneck', { ...config.bottleneck, queue_packets: v })} />
          </div>
        </section>

        <section className="card">
          <h3>Thông số mô phỏng</h3>
          <div className="grid">
            <NumberField label="Thời gian mô phỏng (s)" min={10} max={120} value={config.sim.duration_s} onChange={(v) => set('sim', { ...config.sim, duration_s: v })} />
            <NumberField label="Warm-up (s)" min={0} max={10} step="any" value={config.sim.warmup_s} onChange={(v) => set('sim', { ...config.sim, warmup_s: v })} />
            <NumberField label="Seed" min={1} max={1000000} value={config.sim.seed} onChange={(v) => set('sim', { ...config.sim, seed: v })} />
            <NumberField label="Run" min={1} max={100} value={config.sim.run} onChange={(v) => set('sim', { ...config.sim, run: v })} />
          </div>
        </section>
      </div>
      <SubmitPanel />
    </div>
  )
}
