import { QueryClient, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  api,
  type ActiveInstance,
  type FlagResult,
  type LevelDetail,
  type LevelsResponse,
  type Notebook,
  type RoleName,
  type Verdict,
} from "./api";
import type { Lang } from "./i18n";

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
  levels: (lang: Lang) => ["levels", lang] as const,
  level: (id: string, lang: Lang) => ["level", id, lang] as const,
  notebook: (role: RoleName) => ["notebook", role] as const,
};

export function notebookQueryOptions(role: RoleName) {
  return queryOptions({
    queryKey: queryKeys.notebook(role),
    queryFn: () => api<Notebook>(`/api/notebook?role=${role}`),
  });
}

export function useSaveNotebookMutation(role: RoleName) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (nb: Notebook) =>
      api<Notebook>(`/api/notebook?role=${role}`, { method: "PUT", body: nb }),
    onSuccess: (saved) => {
      qc.setQueryData(queryKeys.notebook(role), saved);
    },
  });
}

export function levelsQueryOptions(lang: Lang) {
  return queryOptions({
    queryKey: queryKeys.levels(lang),
    queryFn: () => api<LevelsResponse>(`/api/levels?lang=${lang}`),
  });
}

export function levelQueryOptions(id: string, lang: Lang) {
  return queryOptions({
    queryKey: queryKeys.level(id, lang),
    queryFn: () => api<LevelDetail>(`/api/levels/${encodeURIComponent(id)}?lang=${lang}`),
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
        qc.invalidateQueries({ queryKey: ["level", levelId] }),
        qc.invalidateQueries({ queryKey: ["levels"] }),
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
        qc.invalidateQueries({ queryKey: ["level", levelId] }),
        qc.invalidateQueries({ queryKey: ["levels"] }),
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
        qc.invalidateQueries({ queryKey: ["level", levelId] }),
        qc.invalidateQueries({ queryKey: ["levels"] }),
      ]);
    },
  });
}

export function useSubmitFlagMutation(levelId: string, lang: Lang) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ flagId, flag }: { flagId?: string; flag: string }) =>
      api<FlagResult>(`/api/levels/${encodeURIComponent(levelId)}/flag?lang=${lang}`, {
        method: "POST",
        body: { flagId, flag },
      }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["level", levelId] }),
        qc.invalidateQueries({ queryKey: ["levels"] }),
      ]);
    },
  });
}

export function useRevealHintMutation(levelId: string, lang: Lang) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ role, nextIdx }: { role: RoleName; nextIdx: number }) =>
      api<{ hint: string }>(
        `/api/levels/${encodeURIComponent(levelId)}/hints/${nextIdx}?role=${role}&lang=${lang}`,
        { method: "POST" },
      ),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["level", levelId] }),
        qc.invalidateQueries({ queryKey: ["levels"] }),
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
      qc.setQueriesData<LevelDetail>({ queryKey: ["level", levelId] }, (prev) =>
        prev && prev.course
          ? { ...prev, course: { ...prev.course, lessonsDone: res.lessonsDone ?? [] } }
          : prev,
      );
      await qc.invalidateQueries({ queryKey: ["levels"] });
    },
  });
}
