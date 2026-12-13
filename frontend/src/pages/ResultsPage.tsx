// F4: kết quả.
import { useParams } from 'react-router-dom'

export default function ResultsPage() {
  const { id } = useParams()
  return (
    <div className="card">
      <h2>Kết quả lần chạy {id}</h2>
      <p className="muted">Số liệu, biểu đồ và bảng luồng sẽ hiện ở đây.</p>
    </div>
  )
}