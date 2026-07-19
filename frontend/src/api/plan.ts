import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateScenarioEventInput,
  EventImpactPreviewDTO,
  ProjectionDTO,
  ScenarioDTO,
  ScenarioEventDTO,
  ScenarioSummaryDTO,
  UpdateScenarioAssumptionsInput,
  UpdateScenarioEventInput,
} from '@finance/shared';
import { api } from './client';

export function useScenarios() {
  return useQuery({
    queryKey: ['plan', 'scenarios'],
    queryFn: () => api.get<ScenarioSummaryDTO[]>('/plan/scenarios'),
  });
}

export function useScenario(scenarioId: number | undefined) {
  return useQuery({
    queryKey: ['plan', 'scenario', scenarioId],
    queryFn: () => api.get<ScenarioDTO>(`/plan/${scenarioId}`),
    enabled: scenarioId != null,
  });
}

/** Ensures baseline exists, then returns it — used for initial selection. */
export function useBaselinePlan() {
  return useQuery({
    queryKey: ['plan', 'baseline'],
    queryFn: () => api.get<ScenarioDTO>('/plan'),
  });
}

export function useSeedOnboardingTimeline() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<ScenarioDTO>('/plan/onboarding/seed-timeline'),
    onSuccess: (data) => {
      qc.setQueryData(['plan', 'baseline'], data);
      qc.setQueryData(['plan', 'scenario', data.id], data);
      qc.invalidateQueries({ queryKey: ['plan'] });
    },
  });
}

export function useProjection(scenarioId: number | undefined) {
  return useQuery({
    queryKey: ['plan', scenarioId, 'projection'],
    queryFn: () => api.get<ProjectionDTO>(`/plan/${scenarioId}/projection`),
    enabled: scenarioId != null,
  });
}

export function useCompareProjections(scenarioIds: number[]) {
  const sorted = [...scenarioIds].sort((a, b) => a - b);
  return useQuery({
    queryKey: ['plan', 'compare', sorted],
    queryFn: () => api.get<ProjectionDTO[]>(`/plan/compare?ids=${sorted.join(',')}`),
    enabled: sorted.length >= 2,
  });
}

export function useReseedPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<ScenarioDTO>('/plan/reseed'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['plan'] });
    },
  });
}

export function useDuplicateScenario() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      scenarioId,
      name,
      hypothesis,
    }: {
      scenarioId: number;
      name: string;
      hypothesis?: string | null;
    }) => api.post<ScenarioDTO>(`/plan/${scenarioId}/duplicate`, { name, hypothesis }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}

export function useUpdateScenarioMeta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      scenarioId,
      name,
      hypothesis,
    }: {
      scenarioId: number;
      name?: string;
      hypothesis?: string | null;
    }) => api.patch<ScenarioDTO>(`/plan/${scenarioId}/meta`, { name, hypothesis }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}

export function useDeleteScenario() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (scenarioId: number) => api.delete(`/plan/${scenarioId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}

export function useUpdateAssumptions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ scenarioId, input }: { scenarioId: number; input: UpdateScenarioAssumptionsInput }) =>
      api.patch<ScenarioDTO>(`/plan/${scenarioId}/assumptions`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ scenarioId, input }: { scenarioId: number; input: CreateScenarioEventInput }) =>
      api.post(`/plan/${scenarioId}/events`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}

export function useUpdateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      scenarioId,
      eventId,
      input,
    }: {
      scenarioId: number;
      eventId: number;
      input: UpdateScenarioEventInput;
    }) => api.patch(`/plan/${scenarioId}/events/${eventId}`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}

export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ scenarioId, eventId }: { scenarioId: number; eventId: number }) =>
      api.delete(`/plan/${scenarioId}/events/${eventId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}

export function useDuplicateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ scenarioId, eventId }: { scenarioId: number; eventId: number }) =>
      api.post<ScenarioEventDTO>(`/plan/${scenarioId}/events/${eventId}/duplicate`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}

export function usePreviewEventImpact() {
  return useMutation({
    mutationFn: ({ scenarioId, input }: { scenarioId: number; input: CreateScenarioEventInput }) =>
      api.post<EventImpactPreviewDTO>(`/plan/${scenarioId}/events/preview`, input),
  });
}
