import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ExchangeRateDTO, RefreshExchangeRatesResultDTO } from '@finance/shared';
import { api } from './client';

export function useExchangeRates() {
  return useQuery({
    queryKey: ['exchange-rates'],
    queryFn: () => api.get<ExchangeRateDTO[]>('/exchange-rates'),
  });
}

export function useRefreshExchangeRates() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<RefreshExchangeRatesResultDTO>('/exchange-rates/refresh'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exchange-rates'] });
      queryClient.invalidateQueries({ queryKey: ['net-worth'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
  });
}
