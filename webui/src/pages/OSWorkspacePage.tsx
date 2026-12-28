import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FolderOpen,
  Globe,
  GraduationCap,
  Library,
  Lightbulb,
  Maximize2,
  Minimize2,
  Moon,
  NotebookPen,
  Scale,
  Skull,
  Sun,
  Terminal as TerminalIcon,
  Trophy,
} from "lucide-react";
import type { Notice, RoleName, Verdict } from "@/api";
import { CaseDispatch } from "@/components/CaseDispatch";
import { FilesApp } from "@/components/FilesApp";
import { NotebookApp } from "@/components/NotebookApp";
import { ToolDocsApp } from "@/components/ToolDocsApp";
import { WebTerminal } from "@/components/WebTerminal";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLang } from "@/i18n";
import { cn } from "@/lib/utils";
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

export type LeftApp = "story" | "files" | "learn";
export type RightApp = "terminal" | "notebook";

interface OSWorkspacePageProps {
  side: RoleName;
  levelId: string;
  leftApp: LeftApp;
  rightApp: RightApp;
  lessonIdx: number;
  isDark: boolean;
  onToggleTheme: () => void;
  onUpdateSearch: (next: { left?: LeftApp; right?: RightApp; lesson?: number }) => void;
}

export function OSWorkspacePage({
  side,
  levelId,
  leftApp,
  rightApp,
  lessonIdx,
  isDark,
  onToggleTheme,
  onUpdateSearch,
}: OSWorkspacePageProps) {
  const { lang, t, toggleLang } = useLang();
  const levelsQuery = useQuery(levelsQueryOptions(lang));
  const levelQuery = useQuery(levelQueryOptions(levelId, lang));

  const startMut = useStartLevelMutation(levelId);
  const stopMut = useStopLevelMutation(levelId);
  const verifyMut = useVerifyLevelMutation(levelId);
  const flagMut = useSubmitFlagMutation(levelId, lang);
  const hintMut = useRevealHintMutation(levelId, lang);
  const lessonMut = useCompleteLessonMutation(levelId);

  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [termMaximized, setTermMaximized] = useState(false);
  const [leftExpanded, setLeftExpanded] = useState(false);

  useEffect(() => {
    setVerdict(null);
    setNotice(null);
  }, [levelId, side]);

  const busy =
    startMut.isPending ||
    stopMut.isPending ||
    verifyMut.isPending ||
    flagMut.isPending ||
    hintMut.isPending;

  const allLevels = levelsQuery.data?.levels ?? [];
  const currentBook = levelQuery.data?.book ?? allLevels.find((x) => x.id === levelId)?.book ?? 1;
  const levels = allLevels.filter((x) => (x.book || 1) === currentBook);
  const active = levelsQuery.data?.active ?? levelQuery.data?.active ?? null;
  const sideEarned = levels.reduce((s, lv) => s + (lv.progress?.[side]?.score ?? 0), 0);
  const sidePossible = levels.reduce((s, lv) => s + (lv.points?.[side] ?? 0), 0);
  const bookLabel = currentBook === 2 ? (lang === "id" ? "Buku II" : "Book II") : t.bookBtn;

  const isHunter = side === "attacker";
  const osRoleTheme = isHunter ? "defender" : "attacker"; // BureauOS cobalt vs GhostShell rust-amber
  const osName = isHunter ? "BureauOS 4.2" : "GhostShell Linux";
  const portraitSrc = isHunter ? "/art/hunter-portrait.jpg" : "/art/fugitive-portrait.jpg";
  const otherSide: RoleName = isHunter ? "defender" : "attacker";

  const handleStart = () => {
    setVerdict(null);
    setNotice(null);
    startMut.mutate(side, {
      onSuccess: () => setNotice({ kind: "pass", text: t.containerBooted }),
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
            ? { kind: "pass", text: t.allChecksPass }
            : { kind: "fail", text: `${failed} ${t.checksFailingSuffix}` },
        );
      },
      onError: (e) => setNotice({ kind: "fail", text: e.message }),
    });
  };

  const handleSubmitFlag = async (payload: { flagId?: string; flag: string }) => {
    try {
      const r = await flagMut.mutateAsync(payload);
      if (!r.correct) {
        setNotice({ kind: "fail", text: t.evidenceWrong });
      } else if (r.duplicate) {
        setNotice({ kind: "draft", text: `${t.flagDuplicatePrefix} ${r.flagName}.` });
      } else {
        setNotice({
          kind: "pass",
          text: `${t.flagCapturedPrefix} ${r.flagName} (+${r.points} pts)!${
            r.completed
              ? t.chapterCompleteSuffix
              : r.unlockDispatch
                ? t.newInterceptSuffix
                : ""
          }`,
        });
      }
    } catch (e) {
      setNotice({ kind: "fail", text: e instanceof Error ? e.message : String(e) });
    }
  };

  const handleRevealHint = (nextIdx: number) => {
    hintMut.mutate(
      { role: side, nextIdx },
      { onError: (e) => setNotice({ kind: "fail", text: e.message }) },
    );
  };

  const handleCompleteLesson = async (lessonId: string) => {
    try {
      await lessonMut.mutateAsync(lessonId);
    } catch {
      // Non-blocking save.
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setNotice({ kind: "pass", text: t.copiedClipboard });
    });
  };

  const lv = levelQuery.data;
  const role = lv?.roles[side];
  const lvIdx = levels.findIndex((x) => x.id === levelId);
  const nextLevel = lvIdx >= 0 && lvIdx + 1 < levels.length ? levels[lvIdx + 1] : null;
  const hasCourse = Boolean(lv?.course?.lessons?.length);
  const courseDone = lv?.course?.lessonsDone?.length ?? 0;
  const courseTotal = lv?.course?.lessons.length ?? 0;
  const xpPct = sidePossible > 0 ? Math.round((sideEarned / sidePossible) * 100) : 0;

  return (
    <div data-role={osRoleTheme} className="os-canvas flex h-screen flex-col overflow-hidden text-foreground">
      {/* Top OS Game HUD Bar */}
      <header className="game-window-chrome flex h-11 shrink-0 items-center justify-between gap-2 px-3">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
            title="Back to Book I Cover & Side Selection"
          >
            <Library className="size-3.5 text-role-accent" />
            <span className="hidden sm:inline">{bookLabel}</span>
          </Link>

          <Badge variant={isHunter ? "pass" : "fail"} className="font-mono tracking-wide">
            {isHunter ? <Scale className="size-3" /> : <Skull className="size-3" />}
            {osName}
          </Badge>

          {/* Connected Chapter Mission Rail */}
          <nav className="hidden items-center gap-1 rounded-md border border-border bg-background/60 p-0.5 md:flex" aria-label="Chapters">
            {levels.map((item, idx) => {
              const cur = item.id === levelId;
              const done = Boolean(item.progress?.[side]?.completed);
              return (
                <Link
                  key={item.id}
                  to="/os/$side/$levelId"
                  params={{ side, levelId: item.id }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 font-mono text-[11px] transition-colors",
                    cur
                      ? "bg-role-accent-soft font-bold text-role-accent"
                      : "text-muted-foreground hover:bg-card hover:text-foreground",
                  )}
                >
                  {done ? (
                    <CheckCircle2 className="size-3 text-pass" />
                  ) : (
                    <span
                      className={cn(
                        "inline-block size-1.5 rounded-full",
                        cur ? "bg-role-accent" : "bg-muted-foreground/40",
                      )}
                    />
                  )}
                  <span>
                    {t.chapterPrefix} {idx + 1}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-md border border-border bg-background/60 px-2 py-1 font-mono text-[11px] text-muted-foreground sm:inline-flex">
            <span
              className={cn(
                "size-2 rounded-full",
                active ? "hud-led-live bg-pass" : "bg-border",
              )}
            />
            {active ? `${t.live}: ${active.levelId}` : t.idle}
          </span>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 font-mono text-[11px] font-semibold text-foreground">
            <Trophy className="size-3 text-draft" />
            <span>
              {sideEarned}/{sidePossible} XP
            </span>
            <span className="hidden text-[10px] text-muted-foreground sm:inline">({xpPct}%)</span>
          </div>
          <Button
            id="lang-toggle"
            variant="outline"
            size="sm"
            type="button"
            aria-label="Switch language"
            onClick={toggleLang}
            className="h-7 px-2 font-mono text-[11px]"
          >
            <Globe className="size-3.5" />
            {lang === "id" ? "ID" : "EN"}
          </Button>
          <Button
            id="theme-toggle"
            variant="ghost"
            size="icon-sm"
            type="button"
            aria-label="Switch light or dark theme"
            onClick={onToggleTheme}
          >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
        </div>
      </header>

      {/* Main OS Body: Left App Dock + 2-Pane Tiling Workspace */}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* OS App Dock */}
        <aside
          aria-label="OS Applications"
          className="flex shrink-0 flex-row items-center justify-around gap-1.5 border-b border-border bg-chrome px-2 py-1.5 md:w-15 md:flex-col md:justify-start md:border-r md:border-b-0 md:py-3"
        >
          {/* Left-pane apps */}
          <button
            type="button"
            onClick={() => {
              setTermMaximized(false);
              onUpdateSearch({ left: "story" });
            }}
            title="Case Book & Story"
            aria-label="Case Book"
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 rounded-md border px-2 py-1.5 text-[10px] font-semibold transition-colors cursor-pointer md:w-12",
              !termMaximized && leftApp === "story"
                ? "border-role-accent/40 bg-role-accent-soft text-role-accent"
                : "border-transparent text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <BookOpen className="size-4" />
            <span>{t.dockStory}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTermMaximized(false);
              onUpdateSearch({ left: "files" });
            }}
            title={t.dockFiles}
            aria-label={t.dockFiles}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 rounded-md border px-2 py-1.5 text-[10px] font-semibold transition-colors cursor-pointer md:w-12",
              !termMaximized && leftApp === "files"
                ? "border-learn/40 bg-learn-soft text-learn"
                : "border-transparent text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <FolderOpen className="size-4" />
            <span>{t.dockFiles}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTermMaximized(false);
              onUpdateSearch({ left: "learn", lesson: lessonIdx });
            }}
            title={t.primerTitle}
            aria-label={t.dockLearn}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 rounded-md border px-2 py-1.5 text-[10px] font-semibold transition-colors cursor-pointer md:w-12",
              !termMaximized && leftApp === "learn"
                ? "border-learn/40 bg-learn-soft text-learn"
                : "border-transparent text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <GraduationCap className="size-4" />
            <span>{t.dockLearn}</span>
          </button>

          <div className="hidden h-px w-8 bg-border md:my-2 md:block" />

          {/* Right-pane apps */}
          <button
            type="button"
            onClick={() => {
              setLeftExpanded(false);
              onUpdateSearch({ right: "terminal" });
            }}
            title={t.dockShell}
            aria-label={t.dockShell}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 rounded-md border px-2 py-1.5 text-[10px] font-semibold transition-colors cursor-pointer md:w-12",
              !leftExpanded && rightApp === "terminal"
                ? "border-role-accent/40 bg-role-accent-soft text-role-accent"
                : "border-transparent text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <TerminalIcon className="size-4" />
            <span>{t.dockShell}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTermMaximized(false);
              setLeftExpanded(false);
              onUpdateSearch({ right: "notebook" });
            }}
            title={t.dockNotes}
            aria-label={t.dockNotes}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 rounded-md border px-2 py-1.5 text-[10px] font-semibold transition-colors cursor-pointer md:w-12",
              !leftExpanded && rightApp === "notebook"
                ? "border-role-accent/40 bg-role-accent-soft text-role-accent"
                : "border-transparent text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <NotebookPen className="size-4" />
            <span>{t.dockNotes}</span>
          </button>
        </aside>

        {/* Tiling 2-Pane Desktop Area */}
        <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden p-3 lg:grid-cols-12" id="main">
          {levelQuery.isError ? (
            <div className="lg:col-span-12">
              <Alert variant="fail">{t.failedLoadChapter}</Alert>
            </div>
          ) : !lv || !role ? (
            <div className="p-4 text-sm text-muted-foreground lg:col-span-12">{t.bootingWorkspace}</div>
          ) : (
            <>
              {/* LEFT PANE: Story / Files / Learn (expandable to 12 cols for comfortable docs reading) */}
              {!termMaximized && (
                <section
                  className={cn(
                    "flex min-h-0 flex-col",
                    leftExpanded ? "lg:col-span-12" : "lg:col-span-5",
                  )}
                >
                  {leftApp === "files" ? (
                    <FilesApp levelId={lv.id} side={side} docs={lv.docs ?? []} />
                  ) : leftApp === "learn" ? (
                    <ToolDocsApp
                      levelId={lv.id}
                      course={lv.course}
                      lessonIdx={lessonIdx}
                      expanded={leftExpanded}
                      onToggleExpand={() => setLeftExpanded((v) => !v)}
                      onSelectLesson={(idx) => onUpdateSearch({ left: "learn", lesson: idx })}
                      onCompleteLesson={handleCompleteLesson}
                      onSwitchRole={() => {
                        setLeftExpanded(false);
                        onUpdateSearch({ left: "story", right: "terminal" });
                      }}
                    />
                  ) : (
                    /* STORY APP */
                    <div className="game-window flex h-full min-h-0 flex-col overflow-hidden rounded-lg">
                      <div className="game-window-chrome flex items-center justify-between gap-2 px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <BookOpen className="size-3.5 shrink-0 text-role-accent" />
                          <span className="truncate font-mono text-xs font-bold tracking-wide text-foreground">
                            {lv.case?.number ?? `${t.chapterPrefix} ${lvIdx + 1}`} · {lv.case?.codename ?? lv.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {role.progress?.completed ? (
                            <div className="flex items-center gap-1.5">
                              <Badge variant="pass">{t.cleared}</Badge>
                              {(() => {
                                const h = role.progress.hintsShown ?? 0;
                                const w = role.progress.wrongAttempts ?? 0;
                                const grade =
                                  h === 0 && w <= 1
                                    ? "S"
                                    : h <= 1 && w <= 3
                                      ? "A"
                                      : h <= 2 && w <= 6
                                        ? "B"
                                        : "C";
                                return (
                                  <Badge variant="defender" className="font-mono">
                                    {t.caseGrade} {grade}
                                  </Badge>
                                );
                              })()}
                            </div>
                          ) : (
                            <Badge variant="outline" className="font-mono">
                              {role.points} XP
                            </Badge>
                          )}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            type="button"
                            aria-label={leftExpanded ? "Restore split view" : "Expand story"}
                            onClick={() => setLeftExpanded((v) => !v)}
                          >
                            {leftExpanded ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
                          </Button>
                        </div>
                      </div>

                      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4">
                        {/* Character Portrait + Case Synopsis */}
                        <div className="flex items-start gap-3.5 rounded-lg border border-border bg-muted/50 p-3">
                          <img
                            src={portraitSrc}
                            alt={role.persona?.title ?? side}
                            className="size-16 shrink-0 rounded-md border border-border object-cover"
                          />
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm font-bold text-foreground">
                              {role.persona?.title ?? (isHunter ? "Det. Maya Chen" : "Nyx")}
                            </p>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              {lv.case?.synopsis ?? lv.summary}
                            </p>
                          </div>
                        </div>

                        {hasCourse && courseDone < courseTotal && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border border-l-3 border-l-learn bg-learn-soft/45 px-3 py-2">
                            <span className="text-xs text-foreground">
                              {t.needRefresher}
                            </span>
                            <Button
                              variant="learn"
                              size="sm"
                              type="button"
                              onClick={() => onUpdateSearch({ left: "learn", lesson: 0 })}
                            >
                              <GraduationCap className="size-3.5" />
                              {t.openPrimer}
                            </Button>
                          </div>
                        )}

                        <CaseDispatch caseInfo={lv.case} persona={role.persona} />

                        <div className="rounded-lg border border-border bg-muted/25 p-4">
                          <Markdown src={role.briefing} />
                        </div>

                        {/* Progressive Hints */}
                        {role.hintCount > 0 && (
                          <section className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                                <Lightbulb className="size-3.5" />
                                {t.hints} ({role.hints.length}/{role.hintCount})
                              </span>
                              {role.hints.length < role.hintCount && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleRevealHint(role.hints.length)}
                                >
                                  {t.showHint} {role.hints.length + 1}
                                </Button>
                              )}
                            </div>
                            {role.hints.map((h, n) => (
                              <Card key={n}>
                                <CardContent className="space-y-1 p-3">
                                  <span className="font-mono text-[10.5px] font-semibold text-muted-foreground uppercase">
                                    {t.hints} {n + 1}
                                  </span>
                                  <Markdown src={h} />
                                </CardContent>
                              </Card>
                            ))}
                          </section>
                        )}

                        {/* Debrief + Next Chapter / Replay other POV */}
                        {role.debrief && (
                          <section className="space-y-2">
                            <span className="text-[11px] font-bold tracking-wider text-pass uppercase">
                              {t.debriefUnlocked}
                            </span>
                            <div className="space-y-3 rounded-lg border border-pass/30 bg-pass-soft p-3.5">
                              <Markdown src={role.debrief} />
                              <div className="flex flex-wrap gap-2 border-t border-pass/20 pt-2.5">
                                {nextLevel ? (
                                  <Button asChild variant="default" size="sm">
                                    <Link
                                      to="/os/$side/$levelId"
                                      params={{ side, levelId: nextLevel.id }}
                                    >
                                      {t.continueNext} {nextLevel.title}
                                      <ArrowRight className="size-3.5" />
                                    </Link>
                                  </Button>
                                ) : (
                                  <Button asChild variant="default" size="sm">
                                    <Link
                                      to="/os/$side/$levelId"
                                      params={{ side: otherSide, levelId: levels[0]?.id ?? levelId }}
                                    >
                                      {t.replayOther}{" "}
                                      {otherSide === "attacker" ? t.hunterShort : t.fugitiveShort}
                                      <ArrowRight className="size-3.5" />
                                    </Link>
                                  </Button>
                                )}
                              </div>
                            </div>
                          </section>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* RIGHT PANE: Keep both WebTerminal & Notebook mounted so switching or expanding left docs never drops the PTY session */}
              <section
                className={cn(
                  "min-h-0 flex-col",
                  leftExpanded && !termMaximized
                    ? "hidden"
                    : termMaximized
                      ? "flex lg:col-span-12"
                      : "flex lg:col-span-7",
                )}
              >
                <div
                  className={cn(
                    "min-h-0 flex-1 flex-col",
                    rightApp === "notebook" && !termMaximized ? "flex" : "hidden",
                  )}
                >
                  <NotebookApp
                    side={side}
                    chapterLabel={lv.case?.number ?? `${t.chapterPrefix} ${lvIdx + 1}`}
                  />
                </div>
                <div
                  className={cn(
                    "min-h-0 flex-1 flex-col",
                    rightApp === "notebook" && !termMaximized ? "hidden" : "flex",
                  )}
                >
                  <WebTerminal
                    level={lv}
                    side={side}
                    role={role}
                    busy={busy}
                    verdict={verdict}
                    notice={notice}
                    maximized={termMaximized}
                    visible={!leftExpanded && !(rightApp === "notebook" && !termMaximized)}
                    isDark={isDark}
                    onToggleMaximize={() => {
                      setLeftExpanded(false);
                      setTermMaximized((v) => !v);
                    }}
                    onStart={handleStart}
                    onStop={handleStop}
                    onVerify={handleVerify}
                    onSubmitFlag={handleSubmitFlag}
                    onCopy={handleCopy}
                  />
                </div>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
