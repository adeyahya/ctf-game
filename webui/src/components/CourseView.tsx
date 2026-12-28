import { useEffect, useState } from "react";
import { Check, CheckCircle2, ChevronLeft, ChevronRight, Circle, Crosshair, Shield } from "lucide-react";
import type { CourseView, RoleName } from "@/api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { Markdown, renderInline } from "@/markdown";
import { LessonVisual } from "./Visuals";

interface CourseViewProps {
  course: CourseView;
  lessonIdx: number;
  compact?: boolean;
  onSelectLesson: (idx: number) => void;
  onCompleteLesson: (lessonId: string) => Promise<void>;
  onSwitchRole: (role: RoleName) => void;
}

export function CourseSection({
  course,
  lessonIdx,
  compact = false,
  onSelectLesson,
  onCompleteLesson,
  onSwitchRole,
}: CourseViewProps) {
  const [quizPick, setQuizPick] = useState<Record<string, number>>({});

  const lessons = course.lessons;
  const safeIdx = lessonIdx >= 0 && lessonIdx < lessons.length ? lessonIdx : 0;
  const lesson = lessons[safeIdx];
  const doneSet = new Set(course.lessonsDone ?? []);
  const isDone = doneSet.has(lesson.id);
  const totalMins = lessons.reduce((acc, l) => acc + (l.minutes || 1), 0);
  const isLast = safeIdx === lessons.length - 1;

  const picked = quizPick[lesson.id];
  const answered = picked !== undefined;
  const correct = answered && lesson.quiz !== undefined && picked === lesson.quiz.answer;

  // Allow Left/Right arrow keys to step through lessons smoothly.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
      if (e.key === "ArrowLeft" && safeIdx > 0) {
        onSelectLesson(safeIdx - 1);
      } else if (e.key === "ArrowRight" && safeIdx < lessons.length - 1) {
        onSelectLesson(safeIdx + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [safeIdx, lessons.length, onSelectLesson]);

  const handleQuizPick = (optIdx: number) => {
    setQuizPick((prev) => ({ ...prev, [lesson.id]: optIdx }));
    if (lesson.quiz && optIdx === lesson.quiz.answer) {
      void onCompleteLesson(lesson.id);
    }
  };

  const handleNext = async () => {
    await onCompleteLesson(lesson.id);
    onSelectLesson(Math.min(safeIdx + 1, lessons.length - 1));
  };

  return (
    <div
      className={cn(
        "grid grid-cols-1 items-start gap-4",
        !compact && "lg:grid-cols-[minmax(0,44rem)_20.5rem]",
      )}
    >
      <div className="min-w-0 space-y-4">
        {compact && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-muted/45 p-2">
            {lessons.map((l, idx) => {
              const done = doneSet.has(l.id);
              const active = idx === safeIdx;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onSelectLesson(idx)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors cursor-pointer",
                    active
                      ? "border-learn bg-learn-soft font-semibold text-learn"
                      : "border-border bg-card text-foreground hover:bg-muted",
                  )}
                >
                  {done ? (
                    <CheckCircle2 className="size-3.5 text-pass" />
                  ) : (
                    <Circle className="size-3 text-muted-foreground/60" />
                  )}
                  <span>{l.title}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold tracking-tight text-foreground">{lesson.title}</h2>
          <Badge variant={isDone ? "pass" : "learn"}>
            {isDone ? "Completed" : `~${lesson.minutes || 1} min`}
          </Badge>
        </div>

        <LessonVisual kind={lesson.visual} />
        <Card>
          <CardContent className="p-4">
            <Markdown src={lesson.body} />
          </CardContent>
        </Card>

        {lesson.quiz && (
          <Card aria-label="Quick check">
            <CardHeader className="pb-2">
              <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Quick check (optional)
              </span>
              <CardTitle className="text-sm [&_code]:rounded-sm [&_code]:bg-code-bg [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs">
                {renderInline(lesson.quiz.question)}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="grid gap-1.5">
                {lesson.quiz.options.map((opt, idx) => {
                  const isRight = answered && idx === lesson.quiz!.answer;
                  const isWrong = answered && idx === picked && !isRight;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleQuizPick(idx)}
                      className={cn(
                        "w-full rounded-md border px-3 py-2 text-left text-xs transition-colors cursor-pointer [&_code]:rounded-sm [&_code]:bg-code-bg [&_code]:px-1 [&_code]:font-mono",
                        isRight
                          ? "border-pass bg-pass-soft font-medium text-pass"
                          : isWrong
                            ? "border-fail bg-fail-soft text-fail"
                            : "border-border bg-muted text-foreground hover:bg-accent",
                      )}
                    >
                      {renderInline(opt)}
                    </button>
                  );
                })}
              </div>
              {answered && (
                <Alert variant={correct ? "pass" : "fail"} className="[&_code]:rounded-sm [&_code]:bg-code-bg [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs">
                  <strong>{correct ? "Correct! " : "Not quite. "}</strong>
                  {renderInline(lesson.quiz.explain)}
                </Alert>
              )}
            </CardContent>
          </Card>
        )}

        <Separator />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {safeIdx > 0 && (
              <Button variant="outline" type="button" onClick={() => onSelectLesson(safeIdx - 1)}>
                <ChevronLeft />
                Previous
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {!isDone && (
              <Button variant="outline" type="button" onClick={() => void onCompleteLesson(lesson.id)}>
                <Check />
                Mark complete
              </Button>
            )}
            {!isLast ? (
              <Button variant="role" type="button" onClick={() => void handleNext()}>
                Next lesson
                <ChevronRight />
              </Button>
            ) : (
              <>
                <Button variant="default" type="button" onClick={() => onSwitchRole("defender")}>
                  <Shield />
                  Play Defender
                </Button>
                <Button variant="outline" type="button" onClick={() => onSwitchRole("attacker")}>
                  <Crosshair />
                  Play Attacker
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right sticky Course Outline (shown in wide mode; compact mode uses top pills above) */}
      {!compact && (
        <Card
          aria-label="Course outline"
          className="order-first border-t-2 border-t-learn lg:order-none lg:sticky lg:top-4"
        >
        <CardHeader className="pb-3">
          <CardTitle>{course.title}</CardTitle>
          <CardDescription>{course.summary}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                Progress · {doneSet.size} of {lessons.length}
              </span>
              <span>~{totalMins} min total</span>
            </div>
            <Progress value={doneSet.size} max={lessons.length} />
          </div>

          <ul className="space-y-1">
            {lessons.map((l, idx) => {
              const done = doneSet.has(l.id);
              const active = idx === safeIdx;
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    aria-current={active ? "step" : undefined}
                    onClick={() => onSelectLesson(idx)}
                    className={cn(
                      "grid w-full grid-cols-[1rem_1fr_auto] items-center gap-2 rounded-md border-l-2 px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                      active
                        ? "border-l-learn bg-learn-soft font-medium text-foreground"
                        : "border-l-transparent text-foreground hover:bg-muted",
                    )}
                  >
                    {done ? (
                      <CheckCircle2 className="size-4 text-pass" />
                    ) : (
                      <Circle className="size-3.5 text-muted-foreground/60" />
                    )}
                    <span className="leading-snug">{l.title}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">{l.minutes || 1}m</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <Separator />

          <div className="flex flex-wrap gap-1.5">
            <Button variant="outline" size="sm" type="button" onClick={() => onSwitchRole("defender")}>
              <Shield className="size-3.5" />
              Skip to Defender
            </Button>
            <Button variant="outline" size="sm" type="button" onClick={() => onSwitchRole("attacker")}>
              <Crosshair className="size-3.5" />
              Skip to Attacker
            </Button>
          </div>
        </CardContent>
      </Card>
      )}
    </div>
  );
}
