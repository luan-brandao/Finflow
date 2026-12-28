import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import CategoryBars from '../components/dashboard/CategoryBars'
import MonthlyFlowChart from '../components/dashboard/MonthlyFlowChart'

describe('CategoryBars', () => {
  it('ordena da maior para a menor e mostra percentual', () => {
    render(
      <CategoryBars
        data={[
          { categoryId: '1', categoryName: 'Transporte', total: 250 },
          { categoryId: '2', categoryName: 'Moradia', total: 750 },
        ]}
      />,
    )
    const items = screen.getAllByRole('listitem')
    expect(items[0].textContent).toContain('Moradia')
    expect(items[0].textContent).toContain('75%')
    expect(items[1].textContent).toContain('Transporte')
  })

  it('mostra estado vazio sem despesas', () => {
    render(<CategoryBars data={[]} />)
    expect(screen.getByText(/Sem despesas/)).toBeTruthy()
  })
})

describe('MonthlyFlowChart', () => {
  it('renderiza legenda e meses', () => {
    render(
      <MonthlyFlowChart
        data={[
          { year: 2026, month: 11, totalIncome: 7500, totalExpense: 4200 },
          { year: 2026, month: 12, totalIncome: 7500, totalExpense: 5100 },
        ]}
      />,
    )
    expect(screen.getByText('Receitas')).toBeTruthy()
    expect(screen.getByText('Despesas')).toBeTruthy()
    expect(screen.getByText('Saldo do mês')).toBeTruthy()
    expect(screen.getByText('Nov/26')).toBeTruthy()
    expect(screen.getByText('Dez/26')).toBeTruthy()
  })

  it('mostra estado vazio sem lançamentos', () => {
    render(<MonthlyFlowChart data={[]} />)
    expect(screen.getByText(/Sem lançamentos/)).toBeTruthy()
  })
})
