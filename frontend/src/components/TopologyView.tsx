// Sơ đồ 2D văn phòng, AP, client, liên kết.
import type { TopologyLink, TopologyNode } from '../types'

const S = 40 // điểm ảnh cho mỗi mét

export default function TopologyView({ nodes, links = [] }: { nodes: TopologyNode[]; links?: TopologyLink[] }) {
  const placed = new Map(nodes.filter((n) => n.x != null && n.y != null).map((n) => [n.id, n]))
  const others = nodes.filter((n) => !placed.has(n.id))
  return (
    <figure className="topology">
      <svg viewBox={`-12 -12 ${20 * S + 24} ${10 * S + 24}`} role="img" aria-label="Sơ đồ văn phòng 20 x 10 m">
        <rect className="floor" width={20 * S} height={10 * S} rx="8" />
        {links.map((l) => {
          const a = placed.get(l.from)
          const b = placed.get(l.to)
          if (!a || !b) return null
          return <line key={`${l.from}-${l.to}`} className="link" x1={a.x! * S} y1={a.y! * S} x2={b.x! * S} y2={b.y! * S} />
        })}
        {[...placed.values()].map((n) => (
          <g key={n.id} transform={`translate(${n.x! * S},${n.y! * S})`}>
            <title>{`${n.id}${n.ip ? ` · ${n.ip}` : ''}`}</title>
            {n.type === 'ap' ? (
              <>
                <circle className="ap" r="11" />
                <text y={n.y! < 1 ? 28 : -17}>{n.id}</text>
              </>
            ) : (
              <circle className="sta" r="5" />
            )}
          </g>
        ))}
      </svg>
      <figcaption className="muted small">
        Sàn 20 × 10 m.
        {others.length > 0 && ` Thiết bị có dây (không có tọa độ): ${others.map((n) => n.id).join(', ')}.`}
      </figcaption>
    </figure>
  )
}
