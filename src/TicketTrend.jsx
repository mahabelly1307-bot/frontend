import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const month = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' })

export default function TicketTrend({ data, overview = false }) {
  if (overview) return <div className="workspace-trend" aria-label="Nombre de tickets par mois">
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 15, right: 14, bottom: 0, left: -22 }}>
        <CartesianGrid vertical={false} stroke="#e7edf5" />
        <XAxis dataKey="period" axisLine={false} tickLine={false} tick={{ fill: '#53647c', fontSize: 12 }}
          tickFormatter={(period) => month.format(new Date(period + '-01T00:00:00Z'))} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#53647c', fontSize: 12 }} />
        <Tooltip labelFormatter={(period) => month.format(new Date(period + '-01T00:00:00Z'))} />
        <Area type="monotone" dataKey="total" name="Tickets" stroke="var(--workspace-accent, #315dcb)" strokeWidth={2.5}
          fill="var(--workspace-tint, #eaf1ff)" fillOpacity={1} dot={{ r: 3, fill: 'var(--workspace-accent, #315dcb)' }}
          isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  </div>

  return <div className="portal-chart">
    <h3>Tickets créés par mois</h3>
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid vertical={false} stroke="#dce6f3" />
        <XAxis dataKey="period" tick={{ fill: '#53647c', fontSize: 12 }} />
        <YAxis allowDecimals={false} tick={{ fill: '#53647c', fontSize: 12 }} />
        <Tooltip /><Bar dataKey="total" name="Tickets" fill="#1753c5" radius={[6, 6, 0, 0]} maxBarSize={60} />
      </BarChart>
    </ResponsiveContainer>
  </div>
}
