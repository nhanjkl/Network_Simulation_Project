// Sơ đồ 2D văn phòng, AP, client, liên kết. Dữ liệu lấy từ result.topology (+ config để biết kênh, hàng đợi).
import type { Config, Topology } from '../types'
import { AP_COLORS, AP_POSITIONS, OFFICE } from '../lib/office'

interface Props {
  topology: Topology
  config?: Config | null
}

// Khung vẽ: mặt bằng 20 × 10 m, 22 px mỗi mét
const S = 22
const X0 = 30
const Y0 = 30
const FW = OFFICE.width_m * S
const FH = OFFICE.depth_m * S
const px = (m: number) => X0 + m * S
const py = (m: number) => Y0 + m * S
const CX = 560 // cột phần có dây

const speed = (mbps: number) => (mbps >= 1000 ? `${mbps / 1000} Gbps` : `${mbps} Mbps`)

function Box(props: { x: number; y: number; w: number; title: string; sub?: string; variant?: 'dark' | 'light' }) {
  const dark = props.variant === 'dark'
  const light = props.variant === 'light'
  return (
    <g>
      <rect x={props.x} y={props.y} width={props.w} height={40} rx={9} fill={dark ? '#0B1F4D' : light ? '#F3F6FB' : '#FFFFFF'} stroke={dark ? '#0B1F4D' : light ? '#B9C6DF' : '#5B6785'} strokeWidth={1.2} />
      {props.sub ? (
        <>
          <text x={props.x + props.w / 2} y={props.y + 18} fontSize={12.5} fontWeight={600} textAnchor="middle" fill={dark ? '#FFFFFF' : '#0B1F4D'}>{props.title}</text>
          <text x={props.x + props.w / 2} y={props.y + 32} fontSize={10.5} textAnchor="middle" fill={dark ? '#C3CFEA' : '#5B6785'}>{props.sub}</text>
        </>
      ) : (
        <text x={props.x + props.w / 2} y={props.y + 25} fontSize={12.5} fontWeight={600} textAnchor="middle" fill={dark ? '#FFFFFF' : '#0B1F4D'}>{props.title}</text>
      )}
    </g>
  )
}

export default function TopologyView({ topology, config }: Props) {
  const aps = topology.nodes.filter((n) => n.type === 'ap' && n.x !== undefined && n.y !== undefined)
  const stas = topology.nodes.filter((n) => n.type === 'sta' && n.x !== undefined && n.y !== undefined)
  const desks = topology.nodes.filter((n) => n.type === 'desk').length
  const apColor = (i: number) => AP_COLORS[i % AP_COLORS.length]
  const colorOf = (apId?: string) => apColor(Math.max(0, aps.findIndex((a) => a.id === apId)))
  const channelOf = (apId: string) => config?.aps.find((a) => a.id === apId)?.channel

  // Vị trí P1–P5 chưa có AP nào
  const used = new Set(aps.map((a) => `${a.x},${a.y}`))
  const emptySlots = Object.entries(AP_POSITIONS).filter(([, p]) => !used.has(`${p.x},${p.y}`))

  const lanMbps = topology.links.find((l) => l.kind === 'wired')?.mbps ?? config?.wired.lan_mbps
  const bnMbps = topology.links.find((l) => l.kind === 'bottleneck')?.mbps ?? config?.bottleneck.bandwidth_mbps
  const bnDelay = config?.bottleneck.delay_ms
  const queue = config?.bottleneck.queue_packets

  const perAp = aps.map((a, i) => ({ id: a.id, color: apColor(i), count: stas.filter((s) => s.ap === a.id).length }))

  return (
    <section className="card">
      <div className="section-head">
        <div>
          <h2 className="section-title">Sơ đồ mạng</h2>
          <p className="section-sub">Mặt bằng {OFFICE.width_m} × {OFFICE.depth_m} m · màu của máy = AP mà máy đó nối</p>
        </div>
        <div className="chips">
          <span className="chip">{aps.length} AP</span>
          <span className="chip">{stas.length} máy Wi-Fi</span>
          <span className="chip">{desks} máy bàn</span>
        </div>
      </div>

      <div className="topo-frame">
        <svg viewBox="0 0 760 300" role="img" aria-label={`Sơ đồ mạng: ${aps.length} AP, ${stas.length} máy Wi-Fi, ${desks} máy bàn, Internet ${bnMbps ?? '?'} Mbps`} className="topo-svg">
          <defs>
            <clipPath id="topo-floor">
              <rect x={X0} y={Y0} width={FW} height={FH} rx={10} />
            </clipPath>
          </defs>

          {/* Cáp LAN từ mỗi AP về switch */}
          {aps.map((a) => (
            <path key={`cable-${a.id}`} d={`M${px(a.x!)} ${py(a.y!) - 13} V16 H500 V56 H${CX}`} fill="none" stroke="#5B6785" strokeWidth={1.6} />
          ))}
          {lanMbps && (
            <text x={X0 + FW / 2} y={12} fontSize={10.5} textAnchor="middle" fill="#5B6785">cáp LAN {speed(lanMbps)}</text>
          )}

          {/* Mặt bằng + lưới 2 m + vùng phủ sóng */}
          <rect x={X0} y={Y0} width={FW} height={FH} rx={10} fill="#FAFBFE" stroke="#B9C6DF" strokeWidth={1.2} />
          <g clipPath="url(#topo-floor)">
            {Array.from({ length: 9 }, (_, i) => (
              <line key={`gx${i}`} x1={px((i + 1) * 2)} y1={Y0} x2={px((i + 1) * 2)} y2={Y0 + FH} stroke="#E3E9F4" />
            ))}
            {Array.from({ length: 4 }, (_, j) => (
              <line key={`gy${j}`} x1={X0} y1={py((j + 1) * 2)} x2={X0 + FW} y2={py((j + 1) * 2)} stroke="#E3E9F4" />
            ))}
            {aps.map((a, i) => (
              <circle key={`cov-${a.id}`} cx={px(a.x!)} cy={py(a.y!)} r={110} fill={apColor(i)} fillOpacity={0.07} stroke={apColor(i)} strokeOpacity={0.35} strokeDasharray="4 4" />
            ))}
          </g>

          {/* Vị trí AP còn trống */}
          {emptySlots.map(([name, p]) => (
            <g key={name}>
              <circle cx={px(p.x)} cy={py(p.y)} r={11} fill="#FFFFFF" stroke="#9AA8C4" strokeDasharray="3 3" />
              <text x={px(p.x)} y={py(p.y) + 4} fontSize={10} textAnchor="middle" fill="#7483A3">{name}</text>
            </g>
          ))}

          {/* Máy Wi-Fi */}
          {stas.map((s) => (
            <circle key={s.id} cx={px(s.x!)} cy={py(s.y!)} r={5} fill={colorOf(s.ap)} stroke="#FFFFFF" strokeWidth={1.5}>
              <title>{`${s.id} nối ${s.ap}`}</title>
            </circle>
          ))}

          {/* AP */}
          {aps.map((a, i) => {
            const x = px(a.x!)
            const y = py(a.y!)
            const ch = channelOf(a.id)
            return (
              <g key={a.id}>
                <rect x={x - 13} y={y - 13} width={26} height={26} rx={7} fill="#0B1F4D" stroke={apColor(i)} strokeWidth={2} />
                <path d={`M${x - 6} ${y - 1}a8.5 8.5 0 0 1 12 0M${x - 3.2} ${y + 2.4}a4.5 4.5 0 0 1 6.4 0`} fill="none" stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" />
                <circle cx={x} cy={y + 5.5} r={1.3} fill="#FFFFFF" />
                <rect x={x - 46} y={y + 17} width={92} height={20} rx={10} fill="#FFFFFF" stroke="#D9E1EF" />
                <text x={x} y={y + 31} fontSize={11} fontWeight={600} textAnchor="middle" fill="#0B1F4D">
                  {a.id}
                  {ch ? ` · kênh ${ch}` : ''}
                </text>
              </g>
            )
          })}

          <text x={X0 + FW / 2} y={Y0 + FH + 18} fontSize={11} textAnchor="middle" fill="#5B6785">{OFFICE.width_m} m</text>
          <text x={14} y={Y0 + FH / 2} fontSize={11} textAnchor="middle" fill="#5B6785" transform={`rotate(-90 14 ${Y0 + FH / 2})`}>{OFFICE.depth_m} m</text>

          {/* Phần có dây: Switch → Router → Internet (nghẽn) → Server */}
          <Box x={CX} y={36} w={150} title="Switch" sub={lanMbps ? `LAN ${speed(lanMbps)}` : undefined} />
          {desks > 0 && (
            <>
              <path d={`M${CX + 120} 76 V98`} stroke="#5B6785" strokeWidth={1.6} />
              <Box x={CX + 70} y={98} w={100} title={`${desks} máy bàn`} variant="light" />
            </>
          )}
          <path d={`M${CX + 24} 76 V158`} stroke="#5B6785" strokeWidth={1.6} />
          <Box x={CX} y={158} w={150} title="Router" sub={queue ? `hàng đợi ${queue} gói` : undefined} />
          <path d={`M${CX + 24} 198 V254`} stroke="#D1344B" strokeWidth={3.5} strokeDasharray="7 5" />
          <text x={CX + 40} y={218} fontSize={11} fontWeight={700} fill="#B4233C">
            Internet {bnMbps ?? '?'} Mbps{bnDelay ? ` · trễ ${bnDelay} ms` : ''}
          </text>
          <rect x={CX + 40} y={226} width={80} height={18} rx={9} fill="#FDECEF" />
          <text x={CX + 80} y={239} fontSize={10} fontWeight={700} textAnchor="middle" fill="#B4233C">ĐIỂM NGHẼN</text>
          <Box x={CX} y={254} w={150} title="Server" variant="dark" />
        </svg>
      </div>

      <div className="legend legend-foot">
        <span><i className="dot-sq" style={{ background: '#0B1F4D' }} />Access point</span>
        {perAp.map((p) => (
          <span key={p.id}><i className="dot" style={{ background: p.color }} />{p.count} máy nối {p.id}</span>
        ))}
        {emptySlots.length > 0 && <span><i className="dot dot-empty" />Vị trí AP còn trống</span>}
        <span><i className="line" />Cáp LAN</span>
        <span><i className="line line-bad" />Đường nghẽn Internet</span>
      </div>
    </section>
  )
}
