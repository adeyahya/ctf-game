import { useState, type FormEvent } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Eye,
  EyeOff,
  Flag,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  XCircle,
} from "lucide-react";
import type { LevelDetail, RoleDetail, RoleName, Verdict } from "@/api";
import { ROLE_LABEL } from "@/campaign";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

export interface Notice {
  kind: "pass" | "fail" | "draft";
  text: string;
}

interface SessionPanelProps {
  level: LevelDetail;
  roleName: RoleName;
  role: RoleDetail;
  busy: boolean;
  verdict: Verdict | null;
  notice: Notice | null;
  onStart: () => void;
  onStop: () => void;
  onVerify: () => void;
  onSubmitFlag: (flag: string) => Promise<void>;
  onCopy: (text: string) => void;
}

export function SessionPanel({
  level,
  roleName,
  role,
  busy,
  verdict,
  notice,
  onStart,
  onStop,
  onVerify,
  onSubmitFlag,
  onCopy,
}: SessionPanelProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [flagInput, setFlagInput] = useState("");
  const [copiedField, setCopiedField] = useState<"ssh" | "pw" | null>(null);

  const active = level.active;
  const mine = Boolean(active && active.levelId === level.id && active.role === roleName);

  const byName = new Map((verdict?.results ?? []).map((r) => [r.name, r]));
  const foundFlags = new Set(role.progress?.flagsFound ?? []);

  const triggerCopy = (field: "ssh" | "pw", text: string) => {
    onCopy(text);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1500);
  };

  const renderCheckGroup = (kind: "security" | "service", title: string) => {
    const items = (role.checks ?? []).filter((c) => c.kind === kind);
    return (
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{title}</p>
        <ul className="divide-y divide-border rounded-md border border-border bg-muted/40">
          {items.map((c) => {
            const r = byName.get(c.name);
            const state = r ? (r.passed ? "pass" : "fail") : "pending";
            const label = { pass: "Passed", fail: "Failed", pending: "Not checked yet" }[state];
            return (
              <li className="grid grid-cols-[1rem_1fr] items-start gap-2 px-2.5 py-2 text-xs" key={c.name}>
                {state === "pass" ? (
                  <CheckCircle2 className="mt-0.5 size-4 text-pass" />
                ) : state === "fail" ? (
                  <XCircle className="mt-0.5 size-4 text-fail" />
                ) : (
                  <Circle className="mt-0.5 size-4 text-muted-foreground/60" />
                )}
                <div className="min-w-0">
                  <span className="sr-only">{label}: </span>
                  <span className="leading-snug text-foreground">{c.name}</span>
                  {r && !r.passed && r.detail && (
                    <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{r.detail}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  const handleFlagForm = async (e: FormEvent) => {
    e.preventDefault();
    const val = flagInput.trim();
    if (!val) return;
    await onSubmitFlag(val);
    setFlagInput("");
  };

  return (
    <Card
      aria-label="Session"
      className="border-t-2 border-t-role-accent lg:sticky lg:top-4"
    >
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle>{ROLE_LABEL[roleName]} session</CardTitle>
        {mine ? <Badge variant="pass">Running</Badge> : <Badge variant="outline">Stopped</Badge>}
      </CardHeader>

      <CardContent className="space-y-3">
        {role.status === "draft" && (
          <Alert variant="draft">
            This role is a draft. It starts and scores, but it may not be beatable yet.
          </Alert>
        )}

        {!mine ? (
          <>
            {active && (
              <Alert variant="draft">
                Another session is running ({active.levelId}, {ROLE_LABEL[active.role]}). Starting
                this one stops it.
              </Alert>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">
              Starting builds and boots isolated containers with fresh random passwords and flags.
              The first start of a level can take a minute or two.
            </p>
            <Button variant="role" className="w-full" type="button" disabled={busy} onClick={onStart}>
              <Play className="size-4" />
              {busy ? "Starting…" : `Start as ${ROLE_LABEL[roleName]}`}
            </Button>
          </>
        ) : (
          <>
            {active?.ssh && (
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-muted-foreground">Connect</span>
                <div className="flex items-center gap-1.5">
                  <code
                    id="ssh-cmd"
                    className="flex h-9 flex-1 items-center overflow-x-auto rounded-md border border-border bg-code-bg px-2.5 font-mono text-xs whitespace-nowrap text-foreground"
                  >
                    {active.ssh}
                  </code>
                  <Button
                    variant="outline"
                    size="icon"
                    type="button"
                    aria-label="Copy SSH command"
                    onClick={() => triggerCopy("ssh", active.ssh!)}
                  >
                    {copiedField === "ssh" ? <Check className="text-pass" /> : <Copy />}
                  </Button>
                </div>
              </div>
            )}

            {active?.password && (
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-muted-foreground">Password</span>
                <div className="flex items-center gap-1.5">
                  <code
                    id="pw"
                    className="flex h-9 flex-1 items-center overflow-x-auto rounded-md border border-border bg-code-bg px-2.5 font-mono text-xs whitespace-nowrap text-foreground"
                  >
                    {showPassword ? active.password : "•".repeat(12)}
                  </code>
                  <Button
                    variant="outline"
                    size="icon"
                    type="button"
                    aria-label={`${showPassword ? "Hide" : "Show"} password`}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? <EyeOff /> : <Eye />}
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    type="button"
                    aria-label="Copy password"
                    onClick={() => triggerCopy("pw", active.password!)}
                  >
                    {copiedField === "pw" ? <Check className="text-pass" /> : <Copy />}
                  </Button>
                </div>
              </div>
            )}

            <Separator />

            {Boolean(role.checks?.length) && (
              <div className="space-y-3">
                {renderCheckGroup("security", "Secure")}
                {renderCheckGroup("service", "Still working")}
              </div>
            )}

            {role.scored && role.flags && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Flags
                  </span>
                  <Badge variant="attacker" className="font-mono">
                    {role.progress?.score ?? 0} pts
                  </Badge>
                </div>
                <ul className="divide-y divide-border rounded-md border border-border bg-muted/40">
                  {role.flags.map((f) => {
                    const found = foundFlags.has(f.id);
                    return (
                      <li
                        className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs"
                        key={f.id}
                      >
                        <span className="inline-flex items-center gap-2">
                          {found ? (
                            <CheckCircle2 className="size-4 text-pass" />
                          ) : (
                            <Flag className="size-3.5 text-muted-foreground" />
                          )}
                          <span className="text-foreground">{f.name}</span>
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {f.points} pts
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <form className="flex items-center gap-1.5" onSubmit={(e) => void handleFlagForm(e)}>
                  <label className="sr-only" htmlFor="flag-input">
                    Flag
                  </label>
                  <Input
                    id="flag-input"
                    name="flag"
                    placeholder="BR{…}"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    value={flagInput}
                    onChange={(e) => setFlagInput(e.target.value)}
                  />
                  <Button variant="role" type="submit" disabled={busy}>
                    Submit
                  </Button>
                </form>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {Boolean(role.checks?.length) && (
                <Button variant="role" className="flex-1" type="button" disabled={busy} onClick={onVerify}>
                  <ShieldCheck className="size-4" />
                  {busy ? "Working…" : "Verify"}
                </Button>
              )}
              <Button
                variant="outline"
                type="button"
                disabled={busy}
                onClick={() => {
                  setShowPassword(false);
                  onStart();
                }}
              >
                <RotateCcw className="size-3.5" />
                Reset
              </Button>
              <Button variant="outline" type="button" disabled={busy} onClick={onStop}>
                <Square className="size-3.5" />
                Stop
              </Button>
            </div>
          </>
        )}

        {notice && <Alert variant={notice.kind}>{notice.text}</Alert>}
      </CardContent>
    </Card>
  );
}
