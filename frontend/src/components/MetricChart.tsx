// Biểu đồ metric.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export default function MetricChart(props: { title: string; unit: string; data: { name: string; value: number | null }[] }) {
  return (
    <div className="card">
      <h3>
        {props.title} <span className="muted small">({props.unit})</span>
      </h3>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={props.data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" interval={0} tick={{ fontSize: 11 }} angle={-35} textAnchor="end" height={76} />
          <YAxis width={44} />
          <Tooltip />
          <Bar dataKey="value" name={props.title} fill="#2f5fc4" radius={[6, 6, 0, 0]} maxBarSize={64} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
