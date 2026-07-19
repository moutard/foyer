import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AnalyzeBudgetStatementResultDTO,
  ApplyBudgetStatementInput,
  ApplyBudgetStatementResultDTO,
  BudgetDTO,
  BudgetMonthDTO,
  CreateBudgetCategoryInput,
  CreateBudgetLineInput,
  CreateBudgetMonthInput,
  UpdateBudgetCategoryInput,
  UpdateBudgetLineInput,
} from '@finance/shared';
import { api } from './client';

export type BudgetScope = 'plan' | number;

function budgetQueryKey(scope: BudgetScope) {
  return ['budget', scope] as const;
}

export function useBudget(scope: BudgetScope = 'plan') {
  return useQuery({
    queryKey: budgetQueryKey(scope),
    queryFn: () => {
      const qs = scope === 'plan' ? '' : `?monthId=${scope}`;
      return api.get<BudgetDTO>(`/budget${qs}`);
    },
  });
}

/** Mean monthly spend across all calendar months (annual = mean × 12). */
export function useBudgetAverage(enabled = true) {
  return useQuery({
    queryKey: ['budget', 'average'] as const,
    queryFn: () => api.get<BudgetDTO>('/budget/average'),
    enabled,
  });
}

export function useBudgetMonths() {
  return useQuery({
    queryKey: ['budget-months'],
    queryFn: () => api.get<BudgetMonthDTO[]>('/budget/months'),
  });
}

export function useCreateBudgetMonth() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBudgetMonthInput) =>
      api.post<BudgetMonthDTO>('/budget/months', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['budget-months'] }),
  });
}

export function useDeleteBudgetMonth() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/budget/months/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['budget-months'] });
      qc.invalidateQueries({ queryKey: ['budget'] });
    },
  });
}

export function useAnalyzeBudgetStatement() {
  return useMutation({
    mutationFn: (fileBase64: string) =>
      api.post<AnalyzeBudgetStatementResultDTO>('/budget/import/analyze', { fileBase64 }),
  });
}

export function useApplyBudgetStatement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ApplyBudgetStatementInput) =>
      api.post<ApplyBudgetStatementResultDTO>('/budget/import/apply', input),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['budget-months'] });
      qc.invalidateQueries({ queryKey: budgetQueryKey(result.month.id) });
      qc.invalidateQueries({ queryKey: ['budget', 'average'] });
    },
  });
}

function invalidateBudget(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['budget'] });
}

export function useCreateBudgetCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBudgetCategoryInput) => api.post('/budget/categories', input),
    onSuccess: () => invalidateBudget(qc),
  });
}

export function useUpdateBudgetCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateBudgetCategoryInput }) =>
      api.patch(`/budget/categories/${id}`, input),
    onSuccess: () => invalidateBudget(qc),
  });
}

export function useDeleteBudgetCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/budget/categories/${id}`),
    onSuccess: () => invalidateBudget(qc),
  });
}

export function useCreateBudgetLine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBudgetLineInput) => api.post('/budget/lines', input),
    onSuccess: () => invalidateBudget(qc),
  });
}

export function useUpdateBudgetLine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateBudgetLineInput }) =>
      api.patch(`/budget/lines/${id}`, input),
    onSuccess: () => invalidateBudget(qc),
  });
}

export function useDeleteBudgetLine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/budget/lines/${id}`),
    onSuccess: () => invalidateBudget(qc),
  });
}
