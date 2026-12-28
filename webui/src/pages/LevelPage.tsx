import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Crosshair, Lightbulb, Shield } from "lucide-react";
import type { RoleName, TabMode, Verdict } from "@/api";
import { ROLE_LABEL, ROLE_ORDER, levelCode } from "@/campaign";
import { CommandCheatSheet } from "@/components/CommandCheatSheet";
import { CourseSection } from "@/components/CourseView";
import { SessionPanel, type Notice } from "@/components/SessionPanel";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Markdown } from "@/markdown";
import {
  levelQueryOptions,
  levelsQueryOptions,
  useCompleteLessonMutation,
  useRevealHintMutation,
  useStartLevelMutation,
  useStopLevelMutation,
  useSubmitFlagMutation,
  useVerifyLevelMutation,
} from "@/queries";

interface LevelPageProps {
  levelId: string;
  searchTab?: TabMode;
  searchLesson?: number;
  onUpdateSearch: (next: { tab?: TabMode; lesson?: number }) => void;
}

export function LevelPage({
  levelId,
  searchTab,
  searchLesson,
  onUpdateSearch,
}: LevelPageProps) {
  const levelsQuery = useQuery(levelsQueryOptions());
  const levelQuery = useQuery(levelQueryOptions(levelId));

  const startMut = useStartLevelMutation(levelId);
  const stopMut = useStopLevelMutation(levelId);
  const verifyMut = useVerifyLevelMutation(levelId);
  const flagMut = useSubmitFlagMutation(levelId);
  const hintMut = useRevealHintMutation(levelId);
  const lessonMut = useCompleteLessonMutation(levelId);

  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    setVerdict(null);
    setNotice(null);
  }, [levelId]);

  const busy =
    startMut.isPending ||
    stopMut.isPending ||
    verifyMut.isPending ||
    flagMut.isPending ||
    hintMut.isPending;

  if (levelQuery.isError) {
    return (
      <Alert variant="fail">
        {levelQuery.error instanceof Error ? levelQuery.error.message : "Failed to load level."}
      </Alert>
    );
  }
  if (levelQuery.isPending || !levelQuery.data) {
    return <p className="text-sm text-muted-foreground">Loading level…</p>;
  }

  const level = levelQuery.data;
  const levels = levelsQuery.data?.levels ?? [];
  const roles = ROLE_ORDER.filter((r) => Boolean(level.roles[r]));
  const hasCourse = Boolean(level.course?.lessons?.length);

  const defaultTab: TabMode =
    level.active && level.active.levelId === level.id
      ? level.active.role
      : (roles[0] ?? "defender");

  const activeTab: TabMode =
    searchTab === "learn" && hasCourse
      ? "learn"
      : searchTab && searchTab !== "learn" && level.roles[searchTab]
        ? searchTab
        : defaultTab;

  const lessonIdx = typeof searchLesson === "number" && searchLesson >= 0 ? searchLesson : 0;

  const switchTab = (next: TabMode) => {
    setVerdict(null);
    setNotice(null);
    onUpdateSearch({ tab: next, lesson: next === "learn" ? lessonIdx : undefined });
  };

  const selectLesson = (idx: number) => {
    onUpdateSearch({ tab: "learn", lesson: idx });
  };

  const handleStart = (roleName: RoleName) => {
    setVerdict(null);
    setNotice(null);
    startMut.mutate(roleName, {
      onSuccess: () => setNotice({ kind: "pass", text: "Running. Connect with the SSH command above." }),
      onError: (e) => setNotice({ kind: "fail", text: e.message }),
    });
  };

  const handleStop = () => {
    setVerdict(null);
    setNotice(null);
    stopMut.mutate(undefined, {
      onError: (e) => setNotice({ kind: "fail", text: e.message }),
    });
  };

  const handleVerify = () => {
    verifyMut.mutate(undefined, {
      onSuccess: (v) => {
        setVerdict(v);
        const failed = v.results.filter((r) => !r.passed).length;
        setNotice(
          v.passed
            ? { kind: "pass", text: "All checks pass. Server secured and still working. Debrief unlocked." }
            : { kind: "fail", text: `${failed} check${failed === 1 ? "" : "s"} failing.` },
        );
      },
      onError: (e) => setNotice({ kind: "fail", text: e.message }),
    });
  };

  const handleSubmitFlag = async (flag: string) => {
    try {
      const r = await flagMut.mutateAsync(flag);
      if (!r.correct) {
        setNotice({ kind: "fail", text: "That's not one of this instance's flags." });
      } else if (r.duplicate) {
        setNotice({ kind: "draft", text: `Already scored: ${r.flagName}.` });
      } else {
        setNotice({
          kind: "pass",
          text: `Captured ${r.flagName}, +${r.points} points.${r.completed ? " All flags found. Debrief unlocked." : ""}`,
        });
      }
    } catch (e) {
      setNotice({ kind: "fail", text: e instanceof Error ? e.message : String(e) });
    }
  };

  const handleRevealHint = (roleName: RoleName, nextIdx: number) => {
    hintMut.mutate(
      { role: roleName, nextIdx },
      { onError: (e) => setNotice({ kind: "fail", text: e.message }) },
    );
  };

  const handleCompleteLesson = async (lessonId: string) => {
    try {
      await lessonMut.mutateAsync(lessonId);
    } catch {
      // Non-blocking progress save.
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setNotice({ kind: "pass", text: "Copied." });
    });
  };

  const earned = roles.reduce((sum, r) => sum + (level.roles[r]?.progress?.score ?? 0), 0);
  const possible = roles.reduce((sum, r) => sum + (level.roles[r]?.points ?? 0), 0);
  const lvIdx = levels.findIndex((x) => x.id === level.id);
  const nextLevel = lvIdx >= 0 && lvIdx + 1 < levels.length ? levels[lvIdx + 1] : null;
  const code = levelCode(levels, lvIdx >= 0 ? lvIdx : 0);

  const courseTotal = level.course?.lessons.length ?? 0;
  const courseDone = level.course?.lessonsDone?.length ?? 0;
  const totalMins = level.course?.lessons.reduce((a, l) => a + (l.minutes || 1), 0) ?? 0;

  return (
    <div className="space-y-3.5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="max-w-2xl space-y-0.5">
          <p className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Tier {level.tier} · Mission {code} · {level.id}
          </p>
          <h1 className="text-xl font-bold tracking-tight text-foreground">{level.title}</h1>
          <p className="text-xs leading-relaxed text-muted-foreground">{level.summary}</p>
        </div>
        <Badge variant={earned >= possible && possible > 0 ? "pass" : "outline"} className="font-mono">
          {earned} / {possible} pts
        </Badge>
      </header>

      <div data-role={activeTab} className="space-y-3.5">
        <Tabs value={activeTab} onValueChange={(v) => switchTab(v as TabMode)}>
          <TabsList aria-label="Mode">
            {hasCourse && (
              <TabsTrigger value="learn" data-role="learn">
                <BookOpen className="size-3.5" />
                Learn
                {courseDone >= courseTotal ? (
                  <Badge variant="pass">Done</Badge>
                ) : courseDone > 0 ? (
                  <Badge variant="learn">
                    {courseDone}/{courseTotal}
                  </Badge>
                ) : (
                  <Badge variant="learn">Optional</Badge>
                )}
              </TabsTrigger>
            )}
            {roles.map((r) => {
              const rd = level.roles[r]!;
              return (
                <TabsTrigger key={r} value={r} data-role={r}>
                  {r === "defender" ? <Shield className="size-3.5" /> : <Crosshair className="size-3.5" />}
                  {ROLE_LABEL[r]}
                  {rd.status === "draft" && <Badge variant="draft">Draft</Badge>}
                  {rd.progress?.completed && <Badge variant="pass">Done</Badge>}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        {activeTab === "learn" && level.course ? (
          <CourseSection
            course={level.course}
            lessonIdx={lessonIdx}
            onSelectLesson={selectLesson}
            onCompleteLesson={handleCompleteLesson}
            onSwitchRole={switchTab}
          />
        ) : (
          (() => {
            const roleName = activeTab as RoleName;
            const otherRole: RoleName = roleName === "defender" ? "attacker" : "defender";
            const role = level.roles[roleName]!;
            const showPrimerBanner = hasCourse && courseDone < courseTotal;
            return (
              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,44rem)_20.5rem]">
                <div className="min-w-0 space-y-3.5">
                  {showPrimerBanner && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border border-l-2 border-l-learn bg-card px-3 py-2">
                      <p className="text-xs text-muted-foreground">
                        <strong className="text-foreground">New here?</strong> Try the optional{" "}
                        {totalMins}-min interactive primer first.
                      </p>
                      <Button variant="learn" size="sm" type="button" onClick={() => switchTab("learn")}>
                        <BookOpen className="size-3.5" />
                        Learn primer
                      </Button>
                    </div>
                  )}

                  <Card>
                    <CardContent className="p-4">
                      <article>
                        <Markdown src={role.briefing} />
                      </article>
                    </CardContent>
                  </Card>

                  <CommandCheatSheet levelId={level.id} role={roleName} />

                  {role.hintCount > 0 && (
                    <section className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h2 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                          <Lightbulb className="size-3.5" />
                          Hints ({role.hints.length}/{role.hintCount})
                        </h2>
                        {role.hints.length < role.hintCount && (
                          <Button
                            variant="outline"
                            size="sm"
                            type="button"
                            disabled={busy}
                            onClick={() => handleRevealHint(roleName, role.hints.length)}
                          >
                            Show hint {role.hints.length + 1} of {role.hintCount}
                          </Button>
                        )}
                      </div>
                      {role.hints.map((h, n) => (
                        <Card key={n}>
                          <CardContent className="space-y-1 p-3.5">
                            <span className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                              Hint {n + 1}
                            </span>
                            <Markdown src={h} />
                          </CardContent>
                        </Card>
                      ))}
                    </section>
                  )}

                  {role.debrief && (
                    <section className="space-y-2">
                      <h2 className="text-xs font-bold tracking-wider text-pass uppercase">Debrief Unlocked</h2>
                      <div className="space-y-3 rounded-lg border border-pass/30 bg-pass-soft p-4">
                        <Markdown src={role.debrief} />
                        <div className="flex flex-wrap gap-2 border-t border-pass/20 pt-3">
                          {level.roles[otherRole] && (
                            <Button
                              variant="default"
                              size="sm"
                              type="button"
                              onClick={() => switchTab(otherRole)}
                            >
                              {otherRole === "attacker" ? (
                                <Crosshair className="size-3.5" />
                              ) : (
                                <Shield className="size-3.5" />
                              )}
                              Play {ROLE_LABEL[otherRole]} side
                            </Button>
                          )}
                          {nextLevel && (
                            <Button asChild variant="outline" size="sm">
                              <Link to="/$levelId" params={{ levelId: nextLevel.id }}>
                                Next: {nextLevel.title}
                                <ArrowRight className="size-3.5" />
                              </Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    </section>
                  )}
                </div>

                <div className="order-first lg:order-none">
                  <SessionPanel
                    level={level}
                    roleName={roleName}
                    role={role}
                    busy={busy}
                    verdict={verdict}
                    notice={notice}
                    onStart={() => handleStart(roleName)}
                    onStop={handleStop}
                    onVerify={handleVerify}
                    onSubmitFlag={handleSubmitFlag}
                    onCopy={handleCopy}
                  />
                </div>
              </div>
            );
          })()
        )}
      </div>
    </div>
  );
}
