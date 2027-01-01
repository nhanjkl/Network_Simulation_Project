// F6: thí nghiệm đã lưu. 3 phương án x 2 mức tải trong scenarios/office-basic.
import { useNavigate } from 'react-router-dom'
import { LOADS, LOAD_LABEL, OPTIONS, preset } from '../lib/config'
import { yearlyCost } from '../lib/cost'
import { vnd } from '../lib/format'
import { useDraft } from '../state/draftContext'
import type { Load } from '../types'

export default function ExperimentsPage() {
  const { setConfig } = useDraft()
  const navigate = useNavigate()
  return (
    <div className="card">
      <h2>Thí nghiệm mẫu</h2>
      <p className="muted">Mở một kịch bản để xem, chỉnh rồi chạy.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Phương án</th>
              <th>Mô tả</th>
              <th>Chi phí 12 tháng (giả định)</th>
              <th>Mở kịch bản</th>
            </tr>
          </thead>
          <tbody>
            {OPTIONS.map((o) => (
              <tr key={o.option}>
                <td>
                  {o.option}. {o.title}
                </td>
                <td>{o.desc}</td>
                <td>{vnd(yearlyCost(preset(o.option, 'high')))}</td>
                <td>
                  {(Object.keys(LOADS) as Load[]).map((load) => (
                    <button
                      key={load}
                      className="btn"
                      onClick={() => {
                        setConfig(preset(o.option, load))
                        navigate('/scenario')
                      }}
                    >
                      {LOAD_LABEL[load]}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
