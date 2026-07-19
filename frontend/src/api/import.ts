import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  AnalyzeStatementResultDTO,
  CreateAssetInput,
  CreateImportedAssetsResultDTO,
} from '@finance/shared';
import { api } from './client';

export function useAnalyzeStatement() {
  return useMutation({
    mutationFn: (fileBase64: string) =>
      api.post<AnalyzeStatementResultDTO>('/import/analyze', { fileBase64 }),
  });
}

export function useCreateImportedAssets() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { asOfDate: string | null; assets: CreateAssetInput[] }) =>
      api.post<CreateImportedAssetsResultDTO>('/import/create', input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['net-worth'] });
    },
  });
}
