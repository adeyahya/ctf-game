import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Lock } from "lucide-react";
import { TIER_NAME, campaignEntries, scoreTotals, type CampaignEntry } from "@/campaign";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { levelsQueryOptions } from "@/queries";

export function CampaignMap() {
  const { data } = useQuery(levelsQueryOptions());
  const levels = data?.levels ?? [];
  const entries = campaignEntries(levels);
  const { earned, possible, cleared, totalRoles } = scoreTotals(levels);

  const byTier = new Map<number, CampaignEntry[]>();
  for (const item of entries) {
    const list = byTier.get(item.tier) ?? [];
    list.push(item);
    byTier.set(item.tier, list);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
            Operations · {levels.length} playable · {entries.length} total planned
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Campaign Map</h1>
          <p className="text-sm text-muted-foreground">
            Every mission runs real Docker Linux containers playable from both Defender and Attacker sides.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="learn" className="font-mono">
            {earned} / {possible} pts
          </Badge>
          <Badge variant={cleared === totalRoles && totalRoles > 0 ? "pass" : "outline"}>
            {cleared}/{totalRoles} roles cleared
          </Badge>
        </div>
      </header>

      <div className="space-y-6">
        {[...byTier.entries()].map(([tier, items]) => (
          <section key={tier} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                {TIER_NAME[tier] ?? `Tier ${tier}`}
              </h2>
            </div>
            <Separator />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((lv) => {
                const cardBody = (
                  <Card
                    className={cn(
                      "flex h-full flex-col justify-between border-t-2 transition-colors group-hover:bg-muted/60 group-focus-visible:ring-2 group-focus-visible:ring-ring",
                      lv.locked ? "border-t-border opacity-75 group-hover:opacity-100" : "border-t-defender",
                    )}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          Mission {lv.code}
                        </span>
                        {lv.locked ? (
                          <Badge variant="outline">
                            <Lock className="size-3" /> Planned
                          </Badge>
                        ) : (
                          <Badge variant="pass">
                            Playable <ArrowRight className="size-3" />
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="pt-1 text-base">{lv.title}</CardTitle>
                      <CardDescription>{lv.summary}</CardDescription>
                    </CardHeader>

                    <CardContent className="pb-2" />

                    <CardFooter className="flex-wrap gap-1.5 border-t border-border pt-2.5">
                      {lv.locked ? (
                        lv.skills.map((s) => (
                          <Badge key={s} variant="default" className="font-mono text-[11px]">
                            {s}
                          </Badge>
                        ))
                      ) : (
                        <>
                          {Boolean(lv.courseTotal) && (
                            <Badge
                              variant={
                                (lv.courseDone ?? 0) >= (lv.courseTotal ?? 0) ? "pass" : "learn"
                              }
                            >
                              Learn {lv.courseDone ?? 0}/{lv.courseTotal}
                            </Badge>
                          )}
                          {Boolean(lv.roles?.defender) && (
                            <Badge variant={lv.progress?.defender?.completed ? "pass" : "outline"}>
                              Defender {lv.progress?.defender?.score ?? 0}/{lv.points?.defender ?? 0}
                            </Badge>
                          )}
                          {Boolean(lv.roles?.attacker) && (
                            <Badge variant={lv.progress?.attacker?.completed ? "pass" : "outline"}>
                              Attacker {lv.progress?.attacker?.score ?? 0}/{lv.points?.attacker ?? 0}
                            </Badge>
                          )}
                        </>
                      )}
                    </CardFooter>
                  </Card>
                );

                return lv.locked ? (
                  <Link
                    key={lv.id}
                    to="/locked/$levelId"
                    params={{ levelId: lv.id }}
                    className="group block focus-visible:outline-none"
                  >
                    {cardBody}
                  </Link>
                ) : (
                  <Link
                    key={lv.id}
                    to="/$levelId"
                    params={{ levelId: lv.id }}
                    className="group block focus-visible:outline-none"
                  >
                    {cardBody}
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
