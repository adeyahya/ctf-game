import { useQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import { BookOpen, Crosshair, LayoutGrid, Lock, Moon, Shield, Sun, Terminal } from "lucide-react";
import { ROLE_LABEL, TIER_NAME, campaignEntries, scoreTotals, type CampaignEntry } from "@/campaign";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { levelsQueryOptions } from "@/queries";

interface SidebarProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

export function Sidebar({ isDark, onToggleTheme }: SidebarProps) {
  const { data } = useQuery(levelsQueryOptions());
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const levels = data?.levels ?? [];
  const active = data?.active ?? null;
  const entries = campaignEntries(levels);
  const { earned, possible, cleared, totalRoles } = scoreTotals(levels);

  const byTier = new Map<number, CampaignEntry[]>();
  for (const item of entries) {
    const list = byTier.get(item.tier) ?? [];
    list.push(item);
    byTier.set(item.tier, list);
  }

  return (
    <nav
      className="flex flex-col border-b border-border bg-card p-3 md:sticky md:top-0 md:h-screen md:overflow-y-auto md:border-r md:border-b-0"
      aria-label="Levels"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <Link to="/map" className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-md border border-border bg-defender-soft text-defender">
            <Terminal className="size-4" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-tight text-foreground">Blue Room</p>
            <p className="text-[11px] text-muted-foreground">Attack &amp; defend, for real</p>
          </div>
        </Link>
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

      <div className="mb-2.5 space-y-1.5 rounded-lg border border-border bg-muted px-3 py-2" aria-label="Player status">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-mono text-xs font-bold text-foreground">
            {earned} / {possible} pts
          </span>
          <span className="text-[11px] text-muted-foreground">
            {cleared}/{totalRoles} cleared
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className={cn("size-2 shrink-0 rounded-full", active ? "bg-pass" : "bg-border")} />
          <span className="truncate">
            {active ? `Live: ${active.levelId} (${ROLE_LABEL[active.role]})` : "No lab running"}
          </span>
        </div>
      </div>

      <Link
        to="/map"
        aria-current={pathname === "/map" ? "page" : undefined}
        className={cn(
          "mb-2 flex h-8 items-center justify-between rounded-md border px-2.5 text-xs font-medium transition-colors",
          pathname === "/map"
            ? "border-defender/40 bg-defender-soft text-defender"
            : "border-border bg-card text-foreground hover:bg-muted",
        )}
      >
        <span className="inline-flex items-center gap-2">
          <LayoutGrid className="size-3.5" />
          Campaign Map
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {levels.length}/{entries.length}
        </span>
      </Link>

      <Separator className="my-1.5" />

      <div id="level-nav" className="space-y-3 pt-1">
        {[...byTier.entries()].map(([tier, items]) => (
          <div key={tier}>
            <p className="mb-1 px-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {TIER_NAME[tier] ?? `Tier ${tier}`}
            </p>
            <ul className="space-y-0.5">
              {items.map((lv) => {
                const isCur = lv.locked ? pathname === `/locked/${lv.id}` : pathname === `/${lv.id}`;
                const rowClass = cn(
                  "grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-md border-l-2 px-2 py-1.5 text-xs transition-colors",
                  isCur
                    ? "border-l-defender bg-muted font-medium text-foreground"
                    : "border-l-transparent text-foreground hover:bg-muted/80",
                  lv.locked && "text-muted-foreground opacity-70 hover:opacity-100",
                );
                const content = (
                  <>
                    <span
                      className={cn(
                        "font-mono text-[11px] font-bold",
                        isCur ? "text-defender" : "text-muted-foreground",
                      )}
                    >
                      {lv.code}
                    </span>
                    <span className="truncate">{lv.title}</span>
                    <span className="inline-flex items-center gap-1">
                      {lv.locked ? (
                        <span title="Planned mission">
                          <Lock className="size-3 text-muted-foreground" />
                        </span>
                      ) : (
                        <>
                          {Boolean(lv.courseTotal) && (
                            <span
                              title={
                                (lv.courseDone ?? 0) >= (lv.courseTotal ?? 0)
                                  ? "Learn primer completed"
                                  : `Learn primer (${lv.courseDone ?? 0}/${lv.courseTotal})`
                              }
                            >
                              <BookOpen
                                className={cn(
                                  "size-3",
                                  (lv.courseDone ?? 0) >= (lv.courseTotal ?? 0)
                                    ? "text-learn"
                                    : "text-border",
                                )}
                              />
                            </span>
                          )}
                          {Boolean(lv.roles?.defender) && (
                            <span
                              title={
                                lv.progress?.defender?.completed
                                  ? "Defender cleared"
                                  : "Defender not cleared"
                              }
                            >
                              <Shield
                                className={cn(
                                  "size-3",
                                  lv.progress?.defender?.completed ? "text-defender" : "text-border",
                                )}
                              />
                            </span>
                          )}
                          {Boolean(lv.roles?.attacker) && (
                            <span
                              title={
                                lv.progress?.attacker?.completed
                                  ? "Attacker cleared"
                                  : "Attacker not cleared"
                              }
                            >
                              <Crosshair
                                className={cn(
                                  "size-3",
                                  lv.progress?.attacker?.completed ? "text-attacker" : "text-border",
                                )}
                              />
                            </span>
                          )}
                        </>
                      )}
                    </span>
                  </>
                );
                return (
                  <li key={lv.id}>
                    {lv.locked ? (
                      <Link
                        to="/locked/$levelId"
                        params={{ levelId: lv.id }}
                        aria-current={isCur ? "page" : undefined}
                        className={rowClass}
                      >
                        {content}
                      </Link>
                    ) : (
                      <Link
                        to="/$levelId"
                        params={{ levelId: lv.id }}
                        aria-current={isCur ? "page" : undefined}
                        className={rowClass}
                      >
                        {content}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
