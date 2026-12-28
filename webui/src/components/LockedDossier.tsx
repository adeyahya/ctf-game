import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Lock, Play } from "lucide-react";
import { TIER_NAME, UPCOMING_LEVELS } from "@/campaign";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { levelsQueryOptions } from "@/queries";

export function LockedDossier({ levelId }: { levelId: string }) {
  const { data } = useQuery(levelsQueryOptions());
  const firstPlayable = data?.levels?.[0];
  const item = UPCOMING_LEVELS.find((u) => u.id === levelId);

  if (!item) {
    return <Alert variant="fail">Mission not found.</Alert>;
  }

  return (
    <div className="max-w-2xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
            {TIER_NAME[item.tier] ?? `Tier ${item.tier}`} · Mission {item.code}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{item.title}</h1>
          <p className="text-sm text-muted-foreground">{item.summary}</p>
        </div>
        <Badge variant="draft">
          <Lock className="size-3" /> Coming soon
        </Badge>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Mission Blueprint</CardTitle>
          <CardDescription>
            This mission is on the Blue Room campaign roadmap and isn&apos;t built yet. Each level
            ships as a standalone isolated Docker environment with symmetric Defender and Attacker paths.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Skills covered</p>
          <div className="flex flex-wrap gap-1.5">
            {item.skills.map((s) => (
              <Badge key={s} variant="learn" className="font-mono">
                {s}
              </Badge>
            ))}
          </div>
        </CardContent>
        <CardFooter className="flex-wrap gap-2 border-t border-border pt-4">
          {firstPlayable && (
            <Button asChild variant="default">
              <Link to="/$levelId" params={{ levelId: firstPlayable.id }}>
                <Play className="size-3.5" />
                Play {firstPlayable.title}
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/map">
              <ArrowLeft className="size-3.5" />
              Back to Campaign Map
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
