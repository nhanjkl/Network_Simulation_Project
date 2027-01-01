// Mục 1 · Mạng văn phòng: sơ đồ 20 × 10 m để đặt AP (bấm ô trống để thêm, bấm AP để chỉnh)
// và cột thiết bị có dây bên phải: Switch → máy bàn → Router → Internet (điểm nghẽn) → Server.
import type { Config } from '../../types'
import { AP_COLORS, AP_POSITIONS, OFFICE } from '../../lib/office'
import { CHANNELS, MAX_APS } from '../../lib/validate'
import { formatNum } from '../../lib/format'

interface Props {
  config: Config
  selected: string | null
  onAdd: (position: string) => void
  onSelect: (id: string | null) => void
  onChannel: (id: string, channel: number) => void
  onRemove: (id: string) => void
  error?: string
}

const S = 38 // px mỗi mét
const PAD = 28
const W = OFFICE.width_m * S
const H = OFFICE.depth_m * S

function WifiGlyph({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x - 9},${y - 9}) scale(.75)`} fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M5 12.5a10 10 0 0 1 14 0" />
      <path d="M8.5 16a5 5 0 0 1 7 0" />
      <circle cx="12" cy="19.5" r="1" />
    </g>
  )
}

export default function OfficeMap({ config, selected, onAdd, onSelect, onChannel, onRemove, error }: Props) {
  const X = (m: number) => PAD + m * S
  const Y = (m: number) => PAD / 2 + m * S
  const used = new Set(config.aps.map((a) => a.position))
  const full = config.aps.length >= MAX_APS
  const sel = config.aps.find((a) => a.id === selected) ?? null
  const selIndex = sel ? config.aps.indexOf(sel) : -1
  const onKey = (fn: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      fn()
    }
  }

  return (
    <div className="office">
      <div className="office-map">
        <svg viewBox={`0 0 ${W + 2 * PAD} ${H + PAD + 34}`} className="office-svg" role="group" aria-label="Sơ đồ văn phòng 20 × 10 m">
          <defs>
            <clipPath id="office-room">
              <rect x={PAD} y={PAD / 2} width={W} height={H} rx="10" />
            </clipPath>
          </defs>
          <rect x={PAD} y={PAD / 2} width={W} height={H} rx="10" fill="#F7F9FD" stroke="#C9D4EA" strokeWidth="1.5" onClick={() => onSelect(null)} />
          {Array.from({ length: OFFICE.width_m - 1 }, (_, i) => (
            <line key={`v${i}`} x1={X(i + 1)} y1={Y(0)} x2={X(i + 1)} y2={Y(OFFICE.depth_m)} stroke="#E8EDF6" pointerEvents="none" />
          ))}
          {Array.from({ length: OFFICE.depth_m - 1 }, (_, j) => (
            <line key={`h${j}`} x1={X(0)} y1={Y(j + 1)} x2={X(OFFICE.width_m)} y2={Y(j + 1)} stroke="#E8EDF6" pointerEvents="none" />
          ))}

          {/* Vùng phủ sóng minh họa */}
          {config.aps.map((a, k) => {
            const p = AP_POSITIONS[a.position]
            return p ? (
              <circle key={`cov-${a.id}`} cx={X(p.x)} cy={Y(p.y)} r={S * 5.2} fill={AP_COLORS[k % AP_COLORS.length]} opacity={0.09} clipPath="url(#office-room)" pointerEvents="none" />
            ) : null
          })}

          {/* Vị trí còn trống: bấm để thêm AP */}
          {Object.entries(AP_POSITIONS)
            .filter(([pos]) => !used.has(pos))
            .map(([pos, p]) => (
              <g
                key={pos}
                className={full ? 'slot is-full' : 'slot'}
                role="button"
                tabIndex={full ? -1 : 0}
                aria-disabled={full}
                aria-label={full ? `${pos} (${p.label}) · đã đủ ${MAX_APS} AP` : `Thêm AP ở ${pos} (${p.label})`}
                onClick={() => !full && onAdd(pos)}
                onKeyDown={onKey(() => !full && onAdd(pos))}
              >
                <circle cx={X(p.x)} cy={Y(p.y)} r="18" />
                <text x={X(p.x)} y={Y(p.y) + 4.5} textAnchor="middle">+ {pos}</text>
              </g>
            ))}

          {/* AP đã đặt */}
          {config.aps.map((a, k) => {
            const p = AP_POSITIONS[a.position]
            if (!p) return null
            const cx = X(p.x)
            const cy = Y(p.y)
            const color = AP_COLORS[k % AP_COLORS.length]
            const label = `${a.id} · ${a.position} · kênh ${a.channel}`
            const lw = label.length * 6.6 + 18
            const ly = p.y < 6 ? cy + 36 : cy - 30
            const isSel = a.id === selected
            return (
              <g
                key={a.id}
                className="ap"
                role="button"
                tabIndex={0}
                aria-pressed={isSel}
                aria-label={`${a.id} ở ${a.position}, kênh ${a.channel}. Bấm để chỉnh`}
                onClick={() => onSelect(isSel ? null : a.id)}
                onKeyDown={onKey(() => onSelect(isSel ? null : a.id))}
              >
                {isSel && <circle cx={cx} cy={cy} r="26" fill="none" stroke={color} strokeWidth="2" strokeDasharray="4 3" />}
                <circle cx={cx} cy={cy} r="19" fill="#0B1F4D" stroke={color} strokeWidth="3" />
                <WifiGlyph x={cx} y={cy} />
                <rect x={cx - lw / 2} y={ly - 13} width={lw} height="22" rx="11" fill="#fff" stroke={color} strokeWidth="1.2" />
                <text x={cx} y={ly + 2} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#0B1F4D">{label}</text>
              </g>
            )
          })}

          <text x={PAD + W / 2} y={PAD / 2 + H + 22} textAnchor="middle" fontSize="11.5" fill="#5B6785">{OFFICE.width_m} m</text>
          <text x={PAD - 10} y={PAD / 2 + H / 2} textAnchor="middle" fontSize="11.5" fill="#5B6785" transform={`rotate(-90 ${PAD - 10} ${PAD / 2 + H / 2})`}>{OFFICE.depth_m} m</text>
        </svg>

        {/* Thanh chỉnh AP đang chọn */}
        {sel ? (
          <div className="ap-tools" role="group" aria-label={`Chỉnh ${sel.id}`}>
            <span className="ap-dot" style={{ background: AP_COLORS[selIndex % AP_COLORS.length] }} />
            <b>{sel.id}</b>
            <span className="muted">{sel.position} · {AP_POSITIONS[sel.position]?.label}</span>
            <span className="ap-tools-label">Kênh</span>
            <div className="ap-channels">
              {CHANNELS.map((ch) => (
                <button key={ch} type="button" className={ch === sel.channel ? 'chip-btn is-on' : 'chip-btn'} aria-pressed={ch === sel.channel} onClick={() => onChannel(sel.id, ch)}>
                  {ch}
                </button>
              ))}
            </div>
            <button type="button" className="ap-remove" onClick={() => onRemove(sel.id)}>Bỏ AP</button>
          </div>
        ) : (
          <div className="ap-legend">
            {config.aps.map((a, k) => (
              <span key={a.id}><i className="ap-dot" style={{ background: AP_COLORS[k % AP_COLORS.length] }} />{a.id} · kênh {a.channel}</span>
            ))}
            <span>Máy Wi-Fi được rải ngẫu nhiên theo seed và nối vào AP gần nhất</span>
          </div>
        )}
        {error && <p className="field-error">{error}</p>}
      </div>

      {/* Cột thiết bị có dây */}
      <div className="wired-chain" aria-label="Đường đi của dữ liệu tới server">
        <div className="chain-note">Cáp LAN từ {config.aps.length} AP</div>
        <div className="chain-link" />
        <div className="chain-node"><b>Switch</b><span>LAN {config.wired.lan_mbps} Mbps · trễ {formatNum(config.wired.lan_delay_ms, 1)} ms</span></div>
        <div className="chain-link" />
        <div className="chain-node"><b>{config.wired.desktops} máy bàn</b><span>cắm dây vào switch</span></div>
        <div className="chain-link" />
        <div className="chain-node"><b>Router</b><span>hàng đợi {config.bottleneck.queue_packets} gói</span></div>
        <div className="chain-link is-bad" />
        <div className="chain-pill">Internet {formatNum(config.bottleneck.bandwidth_mbps, 0)} Mbps · {formatNum(config.bottleneck.delay_ms, 0)} ms</div>
        <div className="chain-tag">ĐIỂM NGHẼN</div>
        <div className="chain-link is-bad" />
        <div className="chain-node is-dark"><b>Server</b><span>đích của mọi luồng</span></div>
      </div>
    </div>
  )
}
