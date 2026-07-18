import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AttachCredentialsInput,
  CreateFamilyMemberInput,
  FamilyMemberDTO,
  UpdateFamilyMemberInput,
} from '@finance/shared';
import { api } from './client';

const KEY = ['family-members'];

export function useFamilyMembers() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.get<FamilyMemberDTO[]>('/family-members'),
  });
}

export function useCreateFamilyMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateFamilyMemberInput) => api.post<FamilyMemberDTO>('/family-members', input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateFamilyMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateFamilyMemberInput }) =>
      api.patch<FamilyMemberDTO>(`/family-members/${id}`, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEY });
      // The edited member may be the signed-in user — refresh the identity used
      // by the sidebar avatar/name.
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      // Owner names/avatars are embedded in asset rows too.
      queryClient.invalidateQueries({ queryKey: ['assets'] });
    },
  });
}

export function useDeleteFamilyMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/family-members/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useAttachCredentials() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: AttachCredentialsInput }) =>
      api.post<FamilyMemberDTO>(`/family-members/${id}/credentials`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
