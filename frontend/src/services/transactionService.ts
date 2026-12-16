import { api } from './api'
import type { PageResponse, Transaction, TransactionRequest } from '../types'

export const transactionService = {
  async findAll(page = 0, size = 100): Promise<PageResponse<Transaction>> {
    const response = await api.get<PageResponse<Transaction>>('/api/transactions', {
      params: { page, size }
    })
    return response.data
  },

  async findById(id: string): Promise<Transaction> {
    const response = await api.get<Transaction>(`/api/transactions/${id}`)
    return response.data
  },

  async create(data: TransactionRequest): Promise<Transaction> {
    const response = await api.post<Transaction>('/api/transactions', data)
    return response.data
  },

  async update(id: string, data: TransactionRequest): Promise<Transaction> {
    const response = await api.put<Transaction>(`/api/transactions/${id}`, data)
    return response.data
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/api/transactions/${id}`)
  }
}

export default transactionService
