import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ConfirmModal from '../components/ConfirmModal'

describe('ConfirmModal', () => {
  it('não renderiza quando fechado', () => {
    render(
      <ConfirmModal isOpen={false} title="Excluir" message="Tem certeza?" onConfirm={vi.fn()} onClose={vi.fn()} />,
    )
    expect(screen.queryByText('Excluir')).toBeNull()
  })

  it('confirma e fecha', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined)
    const onClose = vi.fn()
    render(
      <ConfirmModal isOpen title="Excluir lançamento" message="Não dá pra desfazer." onConfirm={onConfirm} onClose={onClose} />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('mostra o erro do backend e continua aberto', async () => {
    const onConfirm = vi.fn().mockRejectedValue({ response: { data: { message: 'Categoria em uso.' } } })
    const onClose = vi.fn()
    render(
      <ConfirmModal isOpen title="Excluir categoria" message="Tem certeza?" onConfirm={onConfirm} onClose={onClose} />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))
    expect(await screen.findByText('Categoria em uso.')).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })
})
