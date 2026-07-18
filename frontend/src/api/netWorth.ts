import { useQuery } from '@tanstack/react-query';
import type { NetWorthHistoryPointDTO, NetWorthSummaryDTO } from '@finance/shared';
import { api } from './client';

export function useNetWorthSummary() {
  return useQuery({
    queryKey: ['net-worth', 'summary'],
    queryFn: () => api.get<NetWorthSummaryDTO>('/net-worth/summary'),
  });
}

export function useNetWorthHistory() {
  return useQuery({
    queryKey: ['net-worth', 'history'],
    queryFn: () => api.get<NetWorthHistoryPointDTO[]>('/net-worth/history'),
  });
}
