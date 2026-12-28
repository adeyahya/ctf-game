import { useState } from "react";
import { ChevronDown, ChevronRight, MessageSquare, Scale, Skull } from "lucide-react";
import type { CaseInfo, Persona } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useLang } from "@/i18n";
import { cn } from "@/lib/utils";
import { renderInline } from "@/markdown";

interface CaseDispatchProps {
  caseInfo?: CaseInfo;
  persona?: Persona;
}

export function CaseDispatch({ caseInfo, persona }: CaseDispatchProps) {
  const { t } = useLang();
  const [showFeed, setShowFeed] = useState(true);

  if (!persona && !caseInfo) return null;

  const isGood = persona?.alignment === "good";
  const isBad = persona?.alignment === "bad";

  return (
    <Card
      className={cn(
        "border-l-2",
        isGood ? "border-l-pass" : isBad ? "border-l-fail" : "border-l-role-accent",
      )}
    >
      <CardContent className="space-y-2.5 p-3.5">
        {/* Persona & Alignment Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isGood && (
              <Badge variant="pass">
                <Scale className="size-3" /> {t.goodLabel} · {persona?.faction}
              </Badge>
            )}
            {isBad && (
              <Badge variant="fail">
                <Skull className="size-3" /> {t.badLabel} · {persona?.faction}
              </Badge>
            )}
            {persona?.title && (
              <span className="text-xs font-semibold text-foreground">{persona.title}</span>
            )}
          </div>
          {caseInfo?.number && (
            <span className="font-mono text-[11px] text-muted-foreground">{caseInfo.number}</span>
          )}
        </div>

        {/* Clear Stakes */}
        {persona?.stakes && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            <strong className="text-foreground">{t.yourAgenda} </strong>
            {persona.stakes}
          </p>
        )}

        {/* In-world comms dispatch thread */}
        {Boolean(persona?.dispatch?.length) && (
          <div className="rounded-md border border-border bg-muted/50">
            <button
              type="button"
              aria-expanded={showFeed}
              onClick={() => setShowFeed((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold text-muted-foreground transition-colors cursor-pointer hover:text-foreground"
            >
              <span className="inline-flex items-center gap-1.5 font-mono">
                <MessageSquare className="size-3" />
                {persona!.dispatch![0].channel} ({persona!.dispatch!.length})
              </span>
              {showFeed ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
            </button>
            {showFeed && (
              <ul className="divide-y divide-border border-t border-border">
                {persona!.dispatch!.map((msg, idx) => (
                  <li key={idx} className="space-y-0.5 px-2.5 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{msg.from}</span>
                      <span className="font-mono text-[10.5px] text-muted-foreground">{msg.time}</span>
                    </div>
                    <p className="leading-snug text-muted-foreground [&_code]:rounded-sm [&_code]:bg-code-bg [&_code]:px-1 [&_code]:font-mono [&_code]:text-[11px] [&_code]:text-foreground">
                      {renderInline(msg.text)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
