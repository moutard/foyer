import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDTO, BootstrapInput, BootstrapStatusDTO, LoginInput } from '@finance/shared';
import { api } from './client';

export function useBootstrapStatus() {
  return useQuery({
    queryKey: ['auth', 'status'],
    queryFn: () => api.get<BootstrapStatusDTO>('/auth/status'),
  });
}

export function useMe() {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => api.get<AuthUserDTO>('/auth/me'),
    retry: false,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) => api.post<AuthUserDTO>('/auth/login', input),
    onSuccess: (user) => {
      queryClient.setQueryData(['auth', 'me'], user);
    },
  });
}

export function useBootstrap() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BootstrapInput) => api.post<AuthUserDTO>('/auth/bootstrap', input),
    onSuccess: (user) => {
      queryClient.setQueryData(['auth', 'me'], user);
      queryClient.invalidateQueries({ queryKey: ['auth', 'status'] });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>('/auth/logout'),
    onSuccess: () => {
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.clear();
    },
  });
}
