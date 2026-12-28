import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, CheckCircle2, Circle, Crosshair, Globe, Moon, Scale, Shield, Skull, Sun } from "lucide-react";
import type { LevelSummary, RoleName } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useLang } from "@/i18n";
import { cn } from "@/lib/utils";
import { levelsQueryOptions } from "@/queries";

interface BookCoverPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

function sideStats(levels: LevelSummary[], side: RoleName) {
  let earned = 0;
  let possible = 0;
  let cleared = 0;
  let nextLevelId = levels[0]?.id ?? "first-login";
  let foundNext = false;
  for (const lv of levels) {
    if (!lv.roles?.[side]) continue;
    possible += lv.points?.[side] ?? 0;
    const p = lv.progress?.[side];
    if (p) {
      earned += p.score ?? 0;
      if (p.completed) {
        cleared++;
      } else if (!foundNext) {
        nextLevelId = lv.id;
        foundNext = true;
      }
    } else if (!foundNext) {
      nextLevelId = lv.id;
      foundNext = true;
    }
  }
  return { earned, possible, cleared, total: levels.length, nextLevelId };
}

export function BookCoverPage({ isDark, onToggleTheme }: BookCoverPageProps) {
  const { lang, t, toggleLang } = useLang();
  const [activeBook, setActiveBook] = useState<1 | 2>(1);
  const { data } = useQuery(levelsQueryOptions(lang));
  const allLevels = data?.levels ?? [];
  const levels = allLevels.filter((lv) => (lv.book || 1) === activeBook);
  const hunter = sideStats(levels, "attacker");
  const fugitive = sideStats(levels, "defender");
  const isBook2 = activeBook === 2;

  return (
    <div className="os-canvas min-h-screen text-foreground">
      {/* Compact top bar */}
      <header className="game-window-chrome sticky top-0 z-10 backdrop-blur-xs">
        <div className="mx-auto flex h-12 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-defender" />
            <span className="font-mono text-xs font-bold tracking-wider uppercase">Blue Room</span>
            <span className="hidden text-xs text-muted-foreground sm:inline">· {t.brandSubtitle}</span>
          </div>
          <div className="flex items-center gap-1.5">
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
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-5 pb-12">
        {/* Book I / Book II Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          {([1, 2] as const).map((b) => {
            const selected = activeBook === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() => setActiveBook(b)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md border px-3.5 py-2 font-mono text-xs font-semibold transition-colors cursor-pointer",
                  selected
                    ? "border-defender bg-defender-soft text-defender"
                    : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <BookOpen className="size-3.5" />
                {b === 1 ? t.book1Tab : t.book2Tab}
              </button>
            );
          })}
        </div>

        {/* Active Book Hero Banner */}
        <section className="game-window overflow-hidden rounded-xl">
          <div className="relative h-52 w-full overflow-hidden sm:h-60">
            <img
              src={isBook2 ? "/art/book2-cover.svg" : "/art/book1-cover.jpg"}
              alt={isBook2 ? "Book II: Signals in the Wire cover art" : "Book I: The Ghost in the Logs cover art"}
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-card/70 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2 pb-1">
                <Badge variant={isBook2 ? "learn" : "defender"} className="font-mono">
                  {isBook2 ? t.book2Badge : t.bookBadge}
                </Badge>
                <Badge variant="outline" className="font-mono">
                  {t.realShellBadge}
                </Badge>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {isBook2 ? t.book2Title : t.bookTitle}
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {isBook2 ? t.book2Intro : t.bookIntro}
              </p>
            </div>
          </div>
        </section>

        {/* Choose Your Side (Dual-POV Cards) */}
        <section className="space-y-2.5" aria-label={t.chooseSideHeading}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-mono text-xs font-bold tracking-wider text-muted-foreground uppercase">
              {t.chooseSideHeading}
            </h2>
            <span className="text-xs text-muted-foreground">{t.chooseSideHint}</span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* SIDE A: THE HUNTER (Attacker = Good) */}
            <Card className="game-window flex flex-col justify-between overflow-hidden border-t-3 border-t-defender">
              <CardHeader className="flex-row items-start gap-3.5 space-y-0 pb-3">
                <img
                  src="/art/hunter-portrait.jpg"
                  alt="Detective Maya Chen"
                  className="size-20 shrink-0 rounded-lg border border-border object-cover"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="pass">
                      <Scale className="size-3" /> {t.hunterBadge}
                    </Badge>
                    <Badge variant="defender" className="font-mono">
                      BureauOS 4.2
                    </Badge>
                  </div>
                  <CardTitle className="text-base">{t.hunterTitle}</CardTitle>
                  <p className="text-xs text-muted-foreground">{isBook2 ? t.hunterDesc2 : t.hunterDesc}</p>
                </div>
              </CardHeader>

              <CardContent className="space-y-2 pb-3">
                <ul className="divide-y divide-border rounded-md border border-border bg-muted/40">
                  {levels.map((lv) => {
                    const done = Boolean(lv.progress?.attacker?.completed);
                    return (
                      <li key={lv.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs">
                        <span className="inline-flex items-center gap-2">
                          {done ? (
                            <CheckCircle2 className="size-3.5 text-pass" />
                          ) : (
                            <Circle className="size-3.5 text-muted-foreground/50" />
                          )}
                          <span className="text-foreground">{lv.title}</span>
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {lv.progress?.attacker?.score ?? 0}/{lv.points?.attacker ?? 0} pts
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>

              <CardFooter className="flex items-center justify-between gap-2 border-t border-border pt-3">
                <span className="font-mono text-xs text-muted-foreground">
                  {hunter.cleared}/{hunter.total} {t.chapters} · {hunter.earned}/{hunter.possible} pts
                </span>
                <Button asChild variant="default">
                  <Link
                    to="/os/$side/$levelId"
                    params={{ side: "attacker", levelId: hunter.nextLevelId }}
                  >
                    <Crosshair className="size-3.5" />
                    {hunter.cleared > 0 ? t.hunterContinue : t.hunterCta}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>

            {/* SIDE B: THE FUGITIVE (Defender = Bad) */}
            <Card className="game-window flex flex-col justify-between overflow-hidden border-t-3 border-t-attacker">
              <CardHeader className="flex-row items-start gap-3.5 space-y-0 pb-3">
                <img
                  src="/art/fugitive-portrait.jpg"
                  alt="Nyx the Fugitive"
                  className="size-20 shrink-0 rounded-lg border border-border object-cover"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="fail">
                      <Skull className="size-3" /> {t.fugitiveBadge}
                    </Badge>
                    <Badge variant="attacker" className="font-mono">
                      GhostShell Linux
                    </Badge>
                  </div>
                  <CardTitle className="text-base">{t.fugitiveTitle}</CardTitle>
                  <p className="text-xs text-muted-foreground">{isBook2 ? t.fugitiveDesc2 : t.fugitiveDesc}</p>
                </div>
              </CardHeader>

              <CardContent className="space-y-2 pb-3">
                <ul className="divide-y divide-border rounded-md border border-border bg-muted/40">
                  {levels.map((lv) => {
                    const done = Boolean(lv.progress?.defender?.completed);
                    return (
                      <li key={lv.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs">
                        <span className="inline-flex items-center gap-2">
                          {done ? (
                            <CheckCircle2 className="size-3.5 text-pass" />
                          ) : (
                            <Circle className="size-3.5 text-muted-foreground/50" />
                          )}
                          <span className="text-foreground">{lv.title}</span>
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {lv.progress?.defender?.score ?? 0}/{lv.points?.defender ?? 0} pts
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>

              <CardFooter className="flex items-center justify-between gap-2 border-t border-border pt-3">
                <span className="font-mono text-xs text-muted-foreground">
                  {fugitive.cleared}/{fugitive.total} {t.chapters} · {fugitive.earned}/{fugitive.possible} pts
                </span>
                <Button asChild variant="danger">
                  <Link
                    to="/os/$side/$levelId"
                    params={{ side: "defender", levelId: fugitive.nextLevelId }}
                  >
                    <Shield className="size-3.5" />
                    {fugitive.cleared > 0 ? t.fugitiveContinue : t.fugitiveCta}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          </div>
        </section>
      </main>
    </div>
  );
}
