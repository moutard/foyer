import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AssetDTO,
  AssetValueHistoryPointDTO,
  CreateAssetInput,
  UpdateAssetInput,
} from '@finance/shared';
import { api } from './client';

const KEY = ['assets'];
const NET_WORTH_KEY = ['net-worth'];

export function useAssets(includeArchived = false) {
  return useQuery({
    queryKey: [...KEY, { includeArchived }],
    queryFn: () => api.get<AssetDTO[]>(`/assets${includeArchived ? '?includeArchived=true' : ''}`),
  });
}

export function useAsset(id: number | undefined) {
  return useQuery({
    queryKey: [...KEY, id],
    queryFn: () => api.get<AssetDTO>(`/assets/${id}`),
    enabled: id !== undefined,
  });
}

export function useAssetHistory(id: number | undefined) {
  return useQuery({
    queryKey: [...KEY, id, 'history'],
    queryFn: () => api.get<AssetValueHistoryPointDTO[]>(`/assets/${id}/history`),
    enabled: id !== undefined,
  });
}

function useInvalidateAfterMutation() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: KEY });
    queryClient.invalidateQueries({ queryKey: NET_WORTH_KEY });
  };
}

export function useCreateAsset() {
  const invalidate = useInvalidateAfterMutation();
  return useMutation({
    mutationFn: (input: CreateAssetInput) => api.post<AssetDTO>('/assets', input),
    onSuccess: invalidate,
  });
}

export function useUpdateAsset() {
  const invalidate = useInvalidateAfterMutation();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateAssetInput }) =>
      api.patch<AssetDTO>(`/assets/${id}`, input),
    onSuccess: invalidate,
  });
}

export function useArchiveAsset() {
  const invalidate = useInvalidateAfterMutation();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/assets/${id}`),
    onSuccess: invalidate,
  });
}
