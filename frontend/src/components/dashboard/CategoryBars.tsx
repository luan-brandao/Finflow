import type { CategorySummary } from '../../types'

const colors = ['#4F46E5', '#10B981', '#F59E0B', '#0EA5E9', '#F43F5E', '#8B5CF6', '#14B8A6', '#64748B']

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

export default function CategoryBars({ data }: { data: CategorySummary[] }) {
  const sorted = [...data].filter((c) => c.total > 0).sort((a, b) => b.total - a.total)
  if (sorted.length === 0) {
    return <p className="empty-state">Sem despesas por categoria no período.</p>
  }
  const total = sorted.reduce((sum, c) => sum + c.total, 0)
  const max = sorted[0].total

  return (
    <ul className="space-y-4">
      {sorted.map((category, index) => {
        const percent = total > 0 ? (category.total / total) * 100 : 0
        return (
          <li key={category.categoryId}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">{category.categoryName}</span>
              <span className="shrink-0 text-slate-500 dark:text-slate-400">
                {formatCurrency(category.total)} · {percent.toFixed(0)}%
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${(category.total / max) * 100}%`, backgroundColor: colors[index % colors.length] }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
