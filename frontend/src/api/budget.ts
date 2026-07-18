import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  BudgetDTO,
  CreateBudgetCategoryInput,
  CreateBudgetLineInput,
  UpdateBudgetCategoryInput,
  UpdateBudgetLineInput,
} from '@finance/shared';
import { api } from './client';

export function useBudget() {
  return useQuery({
    queryKey: ['budget'],
    queryFn: () => api.get<BudgetDTO>('/budget'),
  });
}

export function useCreateBudgetCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBudgetCategoryInput) => api.post('/budget/categories', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['budget'] }),
  });
}

export function useUpdateBudgetCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateBudgetCategoryInput }) =>
      api.patch(`/budget/categories/${id}`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['budget'] }),
  });
}

export function useDeleteBudgetCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/budget/categories/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['budget'] }),
  });
}

export function useCreateBudgetLine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBudgetLineInput) => api.post('/budget/lines', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['budget'] }),
  });
}

export function useUpdateBudgetLine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateBudgetLineInput }) =>
      api.patch(`/budget/lines/${id}`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['budget'] }),
  });
}

export function useDeleteBudgetLine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/budget/lines/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['budget'] }),
  });
}
