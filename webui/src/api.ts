export type RoleName = "defender" | "attacker";
export type TabMode = "learn" | RoleName;

export interface RoleProgress {
  completed: boolean;
  completedAt?: string;
  score: number;
  flagsFound: string[];
  hintsShown: number;
}

export interface ActiveInstance {
  levelId: string;
  role: RoleName;
  startedAt: string;
  ssh?: string;
  password?: string;
}

export interface LevelSummary {
  id: string;
  title: string;
  tier: number;
  summary: string;
  roles: Partial<Record<RoleName, string>>;
  points: Partial<Record<RoleName, number>>;
  progress: Partial<Record<RoleName, RoleProgress>>;
  courseTotal?: number;
  courseDone?: number;
}

export interface LevelsResponse {
  levels: LevelSummary[];
  active: ActiveInstance | null;
}

export interface CheckInfo {
  name: string;
  kind: "security" | "service";
}

export interface FlagInfo {
  id: string;
  name: string;
  points: number;
}

export interface RoleDetail {
  status: string;
  points: number;
  scored: boolean;
  briefing: string;
  debrief?: string;
  hintCount: number;
  hints: string[];
  checks?: CheckInfo[];
  flags?: FlagInfo[];
  progress?: RoleProgress;
}

export interface LessonQuiz {
  question: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface CourseLesson {
  id: string;
  title: string;
  minutes: number;
  visual?: string;
  body: string;
  quiz?: LessonQuiz;
}

export interface CourseView {
  title: string;
  summary: string;
  lessons: CourseLesson[];
  lessonsDone: string[];
}

export interface LevelDetail {
  id: string;
  title: string;
  tier: number;
  summary: string;
  roles: Partial<Record<RoleName, RoleDetail>>;
  course?: CourseView | null;
  active: ActiveInstance | null;
}

export interface CheckResult {
  id: string;
  name: string;
  kind: "security" | "service";
  passed: boolean;
  detail?: string;
}

export interface Verdict {
  passed: boolean;
  results: CheckResult[];
}

export interface FlagResult {
  correct: boolean;
  flagId?: string;
  flagName?: string;
  points?: number;
  duplicate?: boolean;
  completed: boolean;
}

export async function api<T>(path: string, opts?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(path, {
    method: opts?.method ?? "GET",
    headers: opts?.body ? { "Content-Type": "application/json" } : {},
    body: opts?.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}
