// F1 + F2 (+ kịch bản mẫu F6): thiết lập thí nghiệm rồi gửi chạy.
// Bố cục: dải mẫu A/B/C → ① Mạng văn phòng → ② Lưu lượng → ③ Internet và mạng dây → ④ Mô phỏng
// → thanh dưới cùng (tóm tắt, chi phí, Chạy 3 lần, Chạy mô phỏng).
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { Config, Load, Profile, RunSummary, TrafficProfiles } from '../types'
import { ApiError, createRun, getConfig, getProfiles, listRuns } from '../api/client'
import { LOADS, OPTIONS, OPTION_INFO, loadSamples, sampleConfig } from '../lib/scenarios'
import type { Samples } from '../lib/scenarios'
import { CHANNELS, MAX_APS, MAX_SESSIONS, errorCount, fromBackend, validate } from '../lib/validate'
import type { FieldErrors } from '../lib/validate'
import { PRICE, costOf } from '../lib/office'
import { formatClock, formatNum, formatVnd } from '../lib/format'
import OfficeMap from '../components/setup/OfficeMap'
import Field from '../components/setup/Field'
import ProfileAssumptions from '../components/setup/ProfileAssumptions'

const SAMPLE_OPTIONS: readonly string[] = OPTIONS
const LOAD_TEXT: Record<Load, string> = { low: 'tải thấp', high: 'tải cao' }
const LOAD_NAME: Record<Load, string> = { low: 'Thấp', high: 'Cao' }
const QUESTION: Record<string, string> = {
  A: 'Cấu hình hiện tại có đáp ứng nhu cầu không?',
  B: 'Thêm AP có cải thiện hiệu năng không?',
  C: 'Nâng đường truyền có cải thiện hơn không?',
}
/** Các khóa lỗi có ô nhập riêng trên trang; lỗi khác hiện ở khung đầu trang */
const FIELD_KEYS = new Set([
  'scenario_name', 'option', 'aps', 'wired.desktops', 'wired.lan_mbps',
  'bottleneck.bandwidth_mbps', 'bottleneck.delay_ms', 'bottleneck.queue_packets',
  'traffic.wifi_users', 'traffic.web', 'traffic.file',
  'sim.duration_s', 'sim.warmup_s', 'sim.seed', 'sim.run',
])

function nameFor(option: string, load: Load, custom: boolean) {
  return custom ? `Tự cấu hình ${option} - ${LOAD_TEXT[load]}` : `Phương án ${option} - ${LOAD_TEXT[load]}`
}

const runSuffix = (run: number) => ` - run ${run}`

function sample(samples: Samples, option: string, load: Load): Config {
  return { ...sampleConfig(samples, option, load, 1), scenario_name: nameFor(option, load, false) }
}

function sessions(traffic: Config['traffic'], type: Profile) {
  return traffic.profiles.find((p) => p.type === type)?.sessions ?? 0
}

/** Tải kịch bản mẫu từ backend trước, có rồi mới hiện form */
export default function ScenarioPage() {
  const [samples, setSamples] = useState<Samples | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    loadSamples()
      .then((s) => alive && setSamples(s))
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      alive = false
    }
  }, [attempt])

  if (samples) return <ScenarioForm samples={samples} />
  return (
    <div className="setup-page">
      <h1 className="page-title">Thiết lập thí nghiệm</h1>
      {error ? (
        <div className="alert alert-error" role="alert">
          <strong>Không tải được kịch bản mẫu.</strong> {error}{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setError(null)
              setAttempt((n) => n + 1)
            }}
          >
            Thử lại
          </button>
        </div>
      ) : (
        <div className="card"><p className="muted">Đang tải kịch bản mẫu…</p></div>
      )}
    </div>
  )
}

function ScenarioForm({ samples }: { samples: Samples }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const startLoad: Load = params.get('load') === 'low' ? 'low' : 'high'
  const startOption = SAMPLE_OPTIONS.includes(params.get('option') ?? '') ? params.get('option')! : 'A'

  const [config, setConfig] = useState<Config>(() => sample(samples, startOption, startLoad))
  /** mẫu đang chọn: 'A' | 'B' | 'C' | 'custom' */
  const [mode, setMode] = useState<string>(startOption)
  const [nameTouched, setNameTouched] = useState(false)
  const [selectedAp, setSelectedAp] = useState<string | null>(null)
  const [simOpen, setSimOpen] = useState(false)
  const [runThree, setRunThree] = useState(true)
  const [customBw, setCustomBw] = useState(false)
  const [serverErrors, setServerErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [pastRuns, setPastRuns] = useState<RunSummary[]>([])
  const [profiles, setProfiles] = useState<TrafficProfiles | null>(null)
  const [profilesError, setProfilesError] = useState(false)

  const load = config.traffic.load

  useEffect(() => {
    listRuns()
      .then((rs) => setPastRuns([...rs].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 20)))
      .catch(() => setPastRuns([]))
    getProfiles()
      .then(setProfiles)
      .catch(() => setProfilesError(true))
  }, [])

  const nameSuffix = runThree ? runSuffix(1) : ''
  const errors = useMemo(() => ({ ...validate(config, nameSuffix), ...serverErrors }), [config, nameSuffix, serverErrors])
  const otherErrors = Object.entries(errors).filter(([k]) => !FIELD_KEYS.has(k))
  const nErrors = errorCount(errors)
  const cost = costOf(config)

  /** Mọi thay đổi đi qua đây: xóa lỗi cũ của backend vì cấu hình đã khác */
  const update = (fn: (c: Config) => Config) => {
    setConfig((c) => fn(c))
    setServerErrors({})
    setFormError(null)
  }

  const chooseSample = (o: string) => {
    setMode(o)
    setConfig(sample(samples, o, load))
    setNameTouched(false)
    setSelectedAp(null)
    setCustomBw(false)
    setServerErrors({})
    setFormError(null)
  }

  const chooseCustom = () => {
    setMode('custom')
    // Giữ nguyên cấu hình đang có làm điểm xuất phát, chỉ đổi mã phương án và tên
    update((c) => {
      const option = SAMPLE_OPTIONS.includes(c.option) ? 'D' : c.option
      return { ...c, option, scenario_name: nameTouched ? c.scenario_name : nameFor(option, c.traffic.load, true) }
    })
  }

  const chooseLoad = (l: Load) => {
    const traffic = samples.traffic[l]
    update((c) => ({ ...c, traffic, scenario_name: nameTouched ? c.scenario_name : nameFor(c.option, l, mode === 'custom') }))
  }

  const openPast = async (runId: string) => {
    if (!runId) return
    try {
      const c = await getConfig(runId)
      setConfig(c)
      setMode(SAMPLE_OPTIONS.includes(c.option) ? c.option : 'custom')
      setNameTouched(true)
      setCustomBw(![50, 100].includes(c.bottleneck.bandwidth_mbps))
      setSelectedAp(null)
      setServerErrors({})
      setFormError(null)
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Không mở được cấu hình')
    }
  }

  // ----- Access point -----
  const addAp = (position: string) => {
    if (config.aps.length >= MAX_APS) return
    const ids = new Set(config.aps.map((a) => a.id))
    let n = 1
    while (ids.has(`ap${n}`)) n++
    // Chọn kênh chưa AP nào dùng để đỡ nhiễu
    const usedCh = new Set(config.aps.map((a) => a.channel))
    const channel = [36, 44, 48, 40].find((ch) => !usedCh.has(ch)) ?? CHANNELS[0]
    const ap = { id: `ap${n}`, position, channel }
    setSelectedAp(ap.id)
    update((c) => ({ ...c, aps: [...c.aps, ap] }))
  }
  const setChannel = (id: string, channel: number) => update((c) => ({ ...c, aps: c.aps.map((a) => (a.id === id ? { ...a, channel } : a)) }))
  const removeAp = (id: string) => {
    setSelectedAp(null)
    update((c) => ({ ...c, aps: c.aps.filter((a) => a.id !== id) }))
  }

  // ----- Setter gọn cho từng nhóm -----
  const setWired = (k: keyof Config['wired'], v: number) => update((c) => ({ ...c, wired: { ...c.wired, [k]: v } }))
  const setBottleneck = (k: keyof Config['bottleneck'], v: number) => update((c) => ({ ...c, bottleneck: { ...c.bottleneck, [k]: v } }))
  const setSim = (k: keyof Config['sim'], v: number) => update((c) => ({ ...c, sim: { ...c.sim, [k]: v } }))
  const setUsers = (v: number) => update((c) => ({ ...c, traffic: { ...c.traffic, wifi_users: v } }))
  const setSessions = (type: Profile, v: number) =>
    update((c) => {
      const others = c.traffic.profiles.filter((p) => p.type !== type)
      const profiles = [...others, { type, sessions: v }].sort((a, b) => (a.type === 'web' ? -1 : b.type === 'web' ? 1 : 0))
      return { ...c, traffic: { ...c.traffic, profiles } }
    })

  // ----- Gửi chạy -----
  const run = async () => {
    if (errorCount(validate(config, nameSuffix)) > 0) return
    setSending(true)
    setFormError(null)
    const runs = runThree ? [1, 2, 3] : [config.sim.run]
    try {
      for (const r of runs) {
        const name = runThree ? config.scenario_name + runSuffix(r) : config.scenario_name
        await createRun({ ...config, scenario_name: name, sim: { ...config.sim, run: r } })
      }
      navigate('/runs')
    } catch (e) {
      if (e instanceof ApiError && e.status === 422) {
        setServerErrors(fromBackend(e.details))
        setFormError('Backend báo cấu hình chưa hợp lệ. Xem các ô tô đỏ bên dưới.')
        setSimOpen(true)
      } else {
        setFormError(e instanceof Error ? e.message : 'Gửi không thành công')
      }
    } finally {
      setSending(false)
    }
  }

  const web = sessions(config.traffic, 'web')
  const file = sessions(config.traffic, 'file')
  const monthly = PRICE.bandwidthMonthly
  const simHasError = Object.keys(errors).some((k) => k.startsWith('sim.') || k === 'option')
  const showSim = simOpen || simHasError

  return (
    <div className="setup-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Thiết lập thí nghiệm</h1>
          <p className="page-sub">Chọn một mẫu rồi chỉnh nếu cần. Tóm tắt và chi phí luôn hiện ở thanh dưới cùng.</p>
        </div>
        <div className="page-actions">
          <span className="muted small">Mức tải</span>
          <div className="load-seg" role="group" aria-label="Mức tải">
            {LOADS.map((l) => (
              <button key={l} type="button" className={l === load ? 'load-seg-btn is-on' : 'load-seg-btn'} aria-pressed={l === load} onClick={() => chooseLoad(l)}>
                {LOAD_NAME[l]} · {sessions(samples.traffic[l], 'web')} web, {sessions(samples.traffic[l], 'file')} file
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Dải mẫu */}
      <div>
        <div className="sample-bar">
          <span className="sample-bar-label">Mẫu</span>
          <div className="sample-scroll" role="group" aria-label="Chọn phương án mẫu">
            {SAMPLE_OPTIONS.map((o) => (
              <button key={o} type="button" className={mode === o ? 'sample-tab is-on' : 'sample-tab'} aria-pressed={mode === o} onClick={() => chooseSample(o)}>
                <span className="opt-mark">{o}</span>
                <span>
                  <span className="sample-name">{OPTION_INFO[o]?.name}</span>
                  <span className="sample-sub">{samples.configs[o].aps.length} AP · {formatNum(samples.configs[o].bottleneck.bandwidth_mbps, 0)} Mbps</span>
                </span>
              </button>
            ))}
            <button type="button" className={mode === 'custom' ? 'sample-tab sample-new is-on' : 'sample-tab sample-new'} aria-pressed={mode === 'custom'} onClick={chooseCustom}>
              <span className="plus-mark" aria-hidden="true">+</span>Tự cấu hình
            </button>
          </div>
          <label className="past-select">
            <span className="sr-only">Mở lại cấu hình của một lần chạy cũ</span>
            <select value="" onChange={(e) => openPast(e.target.value)} disabled={pastRuns.length === 0}>
              <option value="">{pastRuns.length ? 'Mở lại lần chạy cũ ▾' : 'Chưa có lần chạy cũ'}</option>
              {pastRuns.map((r) => (
                <option key={r.run_id} value={r.run_id}>
                  {r.scenario_name} · {formatClock(r.created_at)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="sample-question">
          {mode === 'custom' ? (
            <>Đang tự cấu hình, xuất phát từ cấu hình trước đó. Đổi mã phương án ở mục ④ nếu cần.</>
          ) : (
            <>{mode} kiểm chứng: <b>{QUESTION[mode]}</b></>
          )}
        </p>
      </div>

      {formError && <div className="alert alert-error" role="alert">{formError}</div>}
      {otherErrors.length > 0 && (
        <div className="alert alert-error" role="alert">
          {otherErrors.map(([k, m]) => `• ${k === '_form' ? '' : k + ': '}${m}`).join('\n')}
        </div>
      )}

      {/* ① Mạng văn phòng */}
      <section className="card setup-sec">
        <div className="sec-head">
          <span className="sec-n">1</span>
          <h2 className="section-title">Mạng văn phòng</h2>
          <span className="muted small sec-right">{config.aps.length} / {MAX_APS} AP</span>
        </div>
        <p className="sec-desc">Bấm ô tròn nét đứt để thêm AP, bấm AP để đổi kênh hoặc bỏ. Hai AP gần nhau nên khác kênh để không nhiễu nhau.</p>
        <OfficeMap
          config={config}
          selected={selectedAp}
          onAdd={addAp}
          onSelect={setSelectedAp}
          onChannel={setChannel}
          onRemove={removeAp}
          error={errors.aps}
        />
      </section>

      {/* ② Lưu lượng */}
      <section className="card setup-sec">
        <div className="sec-head">
          <span className="sec-n">2</span>
          <h2 className="section-title">Lưu lượng</h2>
          <span className="muted small">Tổng phiên không vượt số máy (Wi-Fi + máy bàn)</span>
        </div>
        <div className="field-grid cols-3">
          <Field label="Người dùng Wi-Fi" value={config.traffic.wifi_users} unit="người" hint="1–40 · số máy cầm tay trong văn phòng" error={errors['traffic.wifi_users']} onChange={setUsers} />
          <Field label="Phiên duyệt web" value={web} unit="phiên" hint={`0–${MAX_SESSIONS} · ngắt quãng, nhạy với độ trễ`} error={errors['traffic.web']} onChange={(v) => setSessions('web', v)} />
          <Field label="Phiên truyền file" value={file} unit="phiên" hint={`0–${MAX_SESSIONS} · gửi liên tục, chiếm băng thông`} error={errors['traffic.file']} onChange={(v) => setSessions('file', v)} />
        </div>
        <ProfileAssumptions data={profiles} failed={profilesError} />
      </section>

      {/* ③ Internet và mạng dây */}
      <section className="card setup-sec">
        <div className="sec-head">
          <span className="sec-n">3</span>
          <h2 className="section-title">Đường truyền Internet và mạng dây</h2>
        </div>
        <div className="field-label">Băng thông Internet <span className="muted">· điểm nghẽn của cả mạng</span></div>
        <div className="bw-row" role="group" aria-label="Băng thông Internet">
          {[50, 100].map((bw) => (
            <button
              key={bw}
              type="button"
              className={!customBw && config.bottleneck.bandwidth_mbps === bw ? 'chip-btn big is-on' : 'chip-btn big'}
              aria-pressed={!customBw && config.bottleneck.bandwidth_mbps === bw}
              onClick={() => {
                setCustomBw(false)
                setBottleneck('bandwidth_mbps', bw)
              }}
            >
              {bw} Mbps · {formatNum(monthly[bw] / 1000, 0)}k/tháng
            </button>
          ))}
          <button type="button" className={customBw ? 'chip-btn big is-on' : 'chip-btn big'} aria-pressed={customBw} onClick={() => setCustomBw(true)}>
            Tự nhập…
          </button>
          {customBw && (
            <div className="bw-custom">
              <Field label="Băng thông" value={config.bottleneck.bandwidth_mbps} unit="Mbps" hint="1–1000 · chưa có trong bảng giá thì không tính được chi phí" error={errors['bottleneck.bandwidth_mbps']} onChange={(v) => setBottleneck('bandwidth_mbps', v)} />
            </div>
          )}
        </div>
        <div className="field-grid cols-4">
          <Field label="Độ trễ Internet" value={config.bottleneck.delay_ms} unit="ms" hint="1–100" error={errors['bottleneck.delay_ms']} onChange={(v) => setBottleneck('delay_ms', v)} />
          <Field label="Hàng đợi router" value={config.bottleneck.queue_packets} unit="gói" hint="10–1000 · đầy thì mất gói" error={errors['bottleneck.queue_packets']} onChange={(v) => setBottleneck('queue_packets', v)} />
          <Field label="Máy bàn (cắm dây)" value={config.wired.desktops} unit="máy" hint="0–10" error={errors['wired.desktops']} onChange={(v) => setWired('desktops', v)} />
          <div className="field">
            <label htmlFor="lan-speed" className="field-label">Tốc độ LAN</label>
            <div className={errors['wired.lan_mbps'] ? 'field-box has-error' : 'field-box'}>
              <select id="lan-speed" value={config.wired.lan_mbps} onChange={(e) => setWired('lan_mbps', Number(e.target.value))}>
                <option value={100}>100</option>
                <option value={1000}>1000</option>
              </select>
              <span className="field-unit">Mbps</span>
            </div>
            {errors['wired.lan_mbps'] && <p className="field-error">{errors['wired.lan_mbps']}</p>}
            <p className="field-hint">100 hoặc 1000</p>
          </div>
        </div>
      </section>

      {/* ④ Thông số mô phỏng */}
      <section className="card setup-sec">
        <button type="button" className="sec-head sec-toggle" aria-expanded={showSim} onClick={() => setSimOpen(!showSim)}>
          <span className="sec-n">4</span>
          <h2 className="section-title">Thông số mô phỏng</h2>
          <span className="muted small">
            Chạy {formatNum(config.sim.duration_s, 0)} s · warm-up {formatNum(config.sim.warmup_s, 0)} s · seed {config.sim.seed} · run {runThree ? '1, 2, 3' : config.sim.run} · mã {config.option || '—'}
          </span>
          <span className="sec-right sec-more">{showSim ? 'Thu gọn ▴' : 'Mở rộng ▾'}</span>
        </button>
        {showSim && (
          <div className="field-grid cols-5 sim-grid">
            <Field label="Thời gian chạy" value={config.sim.duration_s} unit="s" hint="10–120" error={errors['sim.duration_s']} onChange={(v) => setSim('duration_s', v)} />
            <Field label="Warm-up" value={config.sim.warmup_s} unit="s" hint="0–10 · bỏ qua lúc mạng mới khởi động" error={errors['sim.warmup_s']} onChange={(v) => setSim('warmup_s', v)} />
            <Field label="Seed" value={config.sim.seed} hint="1–1 000 000 · đổi để rải máy khác" error={errors['sim.seed']} onChange={(v) => setSim('seed', v)} />
            <Field label="Run" value={config.sim.run} hint={runThree ? 'Đang chạy 3 lần nên dùng run 1, 2, 3' : '1–100'} error={errors['sim.run']} onChange={(v) => setSim('run', v)} />
            <div className="field">
              <label htmlFor="opt-code" className="field-label">Mã phương án</label>
              <div className={errors.option ? 'field-box has-error' : 'field-box'}>
                <input id="opt-code" type="text" maxLength={8} value={config.option} onChange={(e) => update((c) => ({ ...c, option: e.target.value.toUpperCase() }))} />
              </div>
              {errors.option && <p className="field-error">{errors.option}</p>}
              <p className="field-hint">Dùng để gom lần chạy ở trang So sánh</p>
            </div>
          </div>
        )}
      </section>

      {/* Thanh dưới cùng */}
      <div className="setup-bar">
        <div className="setup-bar-inner">
          <span className="opt-mark big">{config.option.slice(0, 2) || '?'}</span>
          <div className="bar-title">
            <label htmlFor="scenario-name" className="sr-only">Tên kịch bản</label>
            <input
              id="scenario-name"
              className={errors.scenario_name ? 'name-input has-error' : 'name-input'}
              value={config.scenario_name}
              placeholder="Đặt tên kịch bản"
              aria-invalid={!!errors.scenario_name}
              aria-describedby="scenario-name-msg"
              onChange={(e) => {
                setNameTouched(true)
                update((c) => ({ ...c, scenario_name: e.target.value }))
              }}
            />
            <div id="scenario-name-msg">{errors.scenario_name && <p className="field-error">{errors.scenario_name}</p>}</div>
            <div className="muted small">
              {config.aps.length} AP · Internet {formatNum(config.bottleneck.bandwidth_mbps, 0)} Mbps · {formatNum(config.traffic.wifi_users, 0)} Wi-Fi + {formatNum(config.wired.desktops, 0)} bàn · {formatNum(web, 0)} web, {formatNum(file, 0)} file · {formatNum(config.sim.duration_s, 0)} s
            </div>
          </div>
          <div className="bar-cost">
            <div className="muted small">Chi phí 12 tháng · giá giả định</div>
            <div className="bar-cost-value">{cost === null ? '—' : formatVnd(cost)}</div>
          </div>
          <span className="bar-sep" />
          {nErrors === 0 ? <span className="pill pill-good">✓ Hợp lệ</span> : <span className="pill pill-bad">{nErrors} lỗi</span>}
          <label className="run3">
            <input type="checkbox" checked={runThree} onChange={(e) => setRunThree(e.target.checked)} />
            Chạy 3 lần
          </label>
          <button type="button" className="btn btn-primary" onClick={run} disabled={nErrors > 0 || sending}>
            {sending ? 'Đang gửi…' : 'Chạy mô phỏng →'}
          </button>
        </div>
      </div>
    </div>
  )
}
