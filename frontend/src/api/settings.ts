import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DatabaseInfoDTO, SettingsDTO, UpdateSettingsInput } from '@finance/shared';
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

export function useCompleteOnboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<SettingsDTO>('/settings/onboarding/complete'),
    onSuccess: (data) => {
      queryClient.setQueryData(['settings'], data);
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
  });
}

export function useDatabaseInfo() {
  return useQuery({
    queryKey: ['settings', 'database'],
    queryFn: () => api.get<DatabaseInfoDTO>('/settings/database'),
  });
}

/** After relocation the whole dataset changes — refetch everything. */
function useInvalidateAllData() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries();
}

export function useSetDatabaseLocation() {
  const invalidate = useInvalidateAllData();
  return useMutation({
    mutationFn: (path: string) => api.put<DatabaseInfoDTO>('/settings/database', { path }),
    onSuccess: invalidate,
  });
}

export function useResetDatabaseLocation() {
  const invalidate = useInvalidateAllData();
  return useMutation({
    mutationFn: () => api.delete<DatabaseInfoDTO>('/settings/database'),
    onSuccess: invalidate,
  });
}

/** Opens the native macOS Finder chooser on the backend machine. */
export function useBrowseDatabasePath() {
  return useMutation({
    mutationFn: (mode: 'folder' | 'file') =>
      api.post<{ path: string | null }>('/settings/database/browse', { mode }),
  });
}
