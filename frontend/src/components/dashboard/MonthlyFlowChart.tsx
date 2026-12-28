import type { MonthlySummary } from '../../types'

const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

function formatCompact(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}

export default function MonthlyFlowChart({ data }: { data: MonthlySummary[] }) {
  const sorted = [...data].sort((a, b) => a.year - b.year || a.month - b.month)
  if (sorted.length === 0) {
    return <p className="empty-state">Sem lançamentos no período para montar o fluxo mensal.</p>
  }

  const width = 720
  const height = 280
  const padding = { top: 24, right: 16, bottom: 36, left: 64 }
  const chartW = width - padding.left - padding.right
  const chartH = height - padding.top - padding.bottom
  const maxValue = Math.max(...sorted.flatMap((s) => [s.totalIncome, s.totalExpense]), 1)
  const minNet = Math.min(...sorted.map((s) => s.totalIncome - s.totalExpense), 0)
  const range = maxValue - minNet
  const y = (value: number) => padding.top + ((maxValue - value) / range) * chartH
  const zeroY = y(0)
  const slot = chartW / sorted.length
  const barWidth = Math.min(18, slot * 0.28)

  const netPoints = sorted.map((s, i) => {
    const x = padding.left + slot * i + slot / 2
    return { x, y: y(s.totalIncome - s.totalExpense), net: s.totalIncome - s.totalExpense }
  })
  const netPath = netPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  const gridValues = [maxValue, maxValue / 2, 0]

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-4 text-xs font-medium text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Receitas
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Despesas
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-5 rounded bg-brand-600" /> Saldo do mês
        </span>
      </div>
      <div className="overflow-x-auto">
        <svg className="h-[280px] w-full min-w-[560px]" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Receitas, despesas e saldo por mês">
          {gridValues.map((value) => (
            <g key={value}>
              <line x1={padding.left} y1={y(value)} x2={width - padding.right} y2={y(value)} stroke="#E2E8F0" strokeWidth="1" />
              <text x={padding.left - 8} y={y(value) + 4} textAnchor="end" fontSize="11" fill="#94A3B8">
                {formatCompact(value)}
              </text>
            </g>
          ))}
          {sorted.map((s, i) => {
            const center = padding.left + slot * i + slot / 2
            return (
              <g key={`${s.year}-${s.month}`}>
                <rect x={center - barWidth - 2} y={y(s.totalIncome)} width={barWidth} height={Math.max(zeroY - y(s.totalIncome), 0)} rx="3" fill="#10B981" />
                <rect x={center + 2} y={y(s.totalExpense)} width={barWidth} height={Math.max(zeroY - y(s.totalExpense), 0)} rx="3" fill="#F43F5E" />
                <text x={center} y={height - 12} textAnchor="middle" fontSize="11" fill="#94A3B8">
                  {monthNames[s.month - 1]}/{String(s.year).slice(2)}
                </text>
              </g>
            )
          })}
          <path d={netPath} fill="none" stroke="#4F46E5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {netPoints.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r="4" fill="#4F46E5" stroke="#FFFFFF" strokeWidth="2">
              <title>{`Saldo: ${formatCompact(p.net)}`}</title>
            </circle>
          ))}
        </svg>
      </div>
    </div>
  )
}
