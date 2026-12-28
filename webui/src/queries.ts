import { QueryClient, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  api,
  type ActiveInstance,
  type FlagResult,
  type LevelDetail,
  type LevelsResponse,
  type RoleName,
  type Verdict,
} from "./api";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 10_000,
    },
  },
});

export const queryKeys = {
  levels: ["levels"] as const,
  level: (id: string) => ["level", id] as const,
};

export function levelsQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.levels,
    queryFn: () => api<LevelsResponse>("/api/levels"),
  });
}

export function levelQueryOptions(id: string) {
  return queryOptions({
    queryKey: queryKeys.level(id),
    queryFn: () => api<LevelDetail>(`/api/levels/${encodeURIComponent(id)}`),
  });
}

export function useStartLevelMutation(levelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (role: RoleName) =>
      api<ActiveInstance>(`/api/levels/${encodeURIComponent(levelId)}/start`, {
        method: "POST",
        body: { role },
      }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.level(levelId) }),
        qc.invalidateQueries({ queryKey: queryKeys.levels }),
      ]);
    },
  });
}

export function useStopLevelMutation(levelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ ok: boolean }>("/api/stop", { method: "POST" }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.level(levelId) }),
        qc.invalidateQueries({ queryKey: queryKeys.levels }),
      ]);
    },
  });
}

export function useVerifyLevelMutation(levelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api<Verdict>(`/api/levels/${encodeURIComponent(levelId)}/verify`, { method: "POST" }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.level(levelId) }),
        qc.invalidateQueries({ queryKey: queryKeys.levels }),
      ]);
    },
  });
}

export function useSubmitFlagMutation(levelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (flag: string) =>
      api<FlagResult>(`/api/levels/${encodeURIComponent(levelId)}/flag`, {
        method: "POST",
        body: { flag },
      }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.level(levelId) }),
        qc.invalidateQueries({ queryKey: queryKeys.levels }),
      ]);
    },
  });
}

export function useRevealHintMutation(levelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ role, nextIdx }: { role: RoleName; nextIdx: number }) =>
      api<{ hint: string }>(
        `/api/levels/${encodeURIComponent(levelId)}/hints/${nextIdx}?role=${role}`,
        { method: "POST" },
      ),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.level(levelId) }),
        qc.invalidateQueries({ queryKey: queryKeys.levels }),
      ]);
    },
  });
}

export function useCompleteLessonMutation(levelId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (lessonId: string) =>
      api<{ lessonsDone: string[] }>(
        `/api/levels/${encodeURIComponent(levelId)}/course/${encodeURIComponent(lessonId)}`,
        { method: "POST" },
      ),
    onSuccess: async (res) => {
      qc.setQueryData<LevelDetail>(queryKeys.level(levelId), (prev) =>
        prev && prev.course
          ? { ...prev, course: { ...prev.course, lessonsDone: res.lessonsDone ?? [] } }
          : prev,
      );
      await qc.invalidateQueries({ queryKey: queryKeys.levels });
    },
  });
}
