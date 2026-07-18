import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AmortizationDTO,
  CreateLiabilityInput,
  LiabilityBalanceHistoryPointDTO,
  LiabilityDTO,
  UpdateLiabilityInput,
} from '@finance/shared';
import { api } from './client';

const KEY = ['liabilities'];
const NET_WORTH_KEY = ['net-worth'];
const ASSETS_KEY = ['assets'];

export function useLiabilities() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.get<LiabilityDTO[]>('/liabilities'),
  });
}

export function useLiability(id: number | undefined) {
  return useQuery({
    queryKey: [...KEY, id],
    queryFn: () => api.get<LiabilityDTO>(`/liabilities/${id}`),
    enabled: id !== undefined,
  });
}

export function useLiabilityHistory(id: number | undefined) {
  return useQuery({
    queryKey: [...KEY, id, 'history'],
    queryFn: () => api.get<LiabilityBalanceHistoryPointDTO[]>(`/liabilities/${id}/history`),
    enabled: id !== undefined,
  });
}

export function useLiabilityAmortization(id: number | undefined) {
  return useQuery({
    queryKey: [...KEY, id, 'amortization'],
    queryFn: () => api.get<AmortizationDTO | null>(`/liabilities/${id}/amortization`),
    enabled: id !== undefined,
  });
}

function useInvalidateAfterMutation() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: KEY });
    queryClient.invalidateQueries({ queryKey: NET_WORTH_KEY });
    queryClient.invalidateQueries({ queryKey: ASSETS_KEY });
  };
}

export function useCreateLiability() {
  const invalidate = useInvalidateAfterMutation();
  return useMutation({
    mutationFn: (input: CreateLiabilityInput) => api.post<LiabilityDTO>('/liabilities', input),
    onSuccess: invalidate,
  });
}

export function useUpdateLiability() {
  const invalidate = useInvalidateAfterMutation();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateLiabilityInput }) =>
      api.patch<LiabilityDTO>(`/liabilities/${id}`, input),
    onSuccess: invalidate,
  });
}

export function useDeleteLiability() {
  const invalidate = useInvalidateAfterMutation();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/liabilities/${id}`),
    onSuccess: invalidate,
  });
}
