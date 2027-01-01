// Bảng số liệu từng luồng.
import { num } from '../lib/format'
import type { Flow } from '../types'

export default function ResultTable({ flows }: { flows: Flow[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {['ID', 'Máy', 'Nguồn', 'Đích', 'Giao thức', 'Loại', 'Gói gửi / nhận', 'Throughput', 'Delay', 'Jitter', 'Loss'].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {flows.map((f) => (
            <tr key={f.flow_id}>
              <td>{f.flow_id}</td>
              <td>{f.node}</td>
              <td>{f.src}</td>
              <td>{f.dst}</td>
              <td>{f.protocol}</td>
              <td>{f.profile}</td>
              <td>
                {f.tx_packets} / {f.rx_packets}
              </td>
              <td>{num(f.throughput_mbps, 'Mbps')}</td>
              <td>{num(f.mean_delay_ms, 'ms')}</td>
              <td>{num(f.mean_jitter_ms, 'ms')}</td>
              <td>{num(f.loss_pct, '%')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
