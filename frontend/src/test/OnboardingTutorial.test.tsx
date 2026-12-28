import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import OnboardingTutorial from '../components/OnboardingTutorial'
import monthlyIncomeService from '../services/monthlyIncomeService'
import userService from '../services/userService'

vi.mock('../services/monthlyIncomeService', () => ({
  default: {
    findCurrentMonthIncome: vi.fn().mockRejectedValue(new Error('sem renda')),
    createOrUpdate: vi.fn().mockResolvedValue({}),
  },
}))

vi.mock('../services/userService', () => ({
  default: {
    completeOnboarding: vi.fn().mockResolvedValue({}),
  },
}))

describe('OnboardingTutorial', () => {
  it('salva a renda e avança de passo', async () => {
    render(<OnboardingTutorial userId="1" onComplete={vi.fn()} />)
    await userEvent.type(screen.getByLabelText(/Renda mensal/), '7500')
    await userEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    expect(monthlyIncomeService.createOrUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 7500 }),
    )
    expect(await screen.findByText('Seu dashboard')).toBeTruthy()
  })

  it('pular conclui o onboarding', async () => {
    const onComplete = vi.fn()
    render(<OnboardingTutorial userId="1" onComplete={onComplete} />)
    await userEvent.click(screen.getByRole('button', { name: 'Pular tour' }))
    expect(userService.completeOnboarding).toHaveBeenCalled()
    expect(onComplete).toHaveBeenCalled()
  })
})
