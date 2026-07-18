import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SettingsDTO, UpdateSettingsInput } from '@finance/shared';
import { api } from './client';

export function useSettings() {
  return useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get<SettingsDTO>('/settings'),
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateSettingsInput) => api.patch<SettingsDTO>('/settings', input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      queryClient.invalidateQueries({ queryKey: ['net-worth'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
    },
  });
}
