import { useEffect, useState, type FormEvent } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Clock,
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
import { Progress } from "@/components/ui/progress";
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

function formatElapsed(startedAt?: string, nowMs?: number): string {
  if (!startedAt || !nowMs) return "00:00";
  const start = Date.parse(startedAt);
  if (Number.isNaN(start)) return "00:00";
  const secs = Math.max(0, Math.floor((nowMs - start) / 1000));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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
  const [confirmReset, setConfirmReset] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const active = level.active;
  const mine = Boolean(active && active.levelId === level.id && active.role === roleName);

  // Tick elapsed timer once per second while this session is running.
  useEffect(() => {
    if (!mine) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [mine, active?.startedAt]);

  // Auto-cancel reset confirmation after 3 seconds.
  useEffect(() => {
    if (!confirmReset) return;
    const id = window.setTimeout(() => setConfirmReset(false), 3000);
    return () => window.clearTimeout(id);
  }, [confirmReset]);

  const byName = new Map((verdict?.results ?? []).map((r) => [r.name, r]));
  const foundFlags = new Set(role.progress?.flagsFound ?? []);

  const totalChecks = role.checks?.length ?? 0;
  const passedChecks = verdict ? verdict.results.filter((r) => r.passed).length : 0;

  const triggerCopy = (field: "ssh" | "pw", text: string) => {
    onCopy(text);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1500);
  };

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    setShowPassword(false);
    onStart();
  };

  const renderCheckGroup = (kind: "security" | "service", title: string) => {
    const items = (role.checks ?? []).filter((c) => c.kind === kind);
    return (
      <div className="space-y-1">
        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{title}</p>
        <ul className="divide-y divide-border rounded-md border border-border bg-muted/40">
          {items.map((c) => {
            const r = byName.get(c.name);
            const state = r ? (r.passed ? "pass" : "fail") : "pending";
            const label = { pass: "Passed", fail: "Failed", pending: "Not checked yet" }[state];
            return (
              <li className="grid grid-cols-[1rem_1fr] items-start gap-2 px-2.5 py-1.5 text-xs" key={c.name}>
                {state === "pass" ? (
                  <CheckCircle2 className="mt-0.5 size-3.5 text-pass" />
                ) : state === "fail" ? (
                  <XCircle className="mt-0.5 size-3.5 text-fail" />
                ) : (
                  <Circle className="mt-0.5 size-3.5 text-muted-foreground/50" />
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
    <Card aria-label="Session" className="border-t-2 border-t-role-accent lg:sticky lg:top-4">
      <CardHeader className="flex-row items-center justify-between space-y-0 px-3.5 py-3">
        <CardTitle>{ROLE_LABEL[roleName]} session</CardTitle>
        <div className="flex items-center gap-1.5">
          {mine ? (
            <>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                <Clock className="size-3" />
                {formatElapsed(active?.startedAt, nowMs)}
              </span>
              <Badge variant="pass">Running</Badge>
            </>
          ) : (
            <Badge variant="outline">Stopped</Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 px-3.5 pb-3.5">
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
              Boots isolated containers with fresh random passwords and flags. First start of a
              level builds its image (~1 min); restarts take a few seconds.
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
                    className="flex h-8 flex-1 items-center overflow-x-auto rounded-md border border-border bg-code-bg px-2.5 font-mono text-[11.5px] whitespace-nowrap text-foreground"
                  >
                    {active.ssh}
                  </code>
                  <Button
                    variant="outline"
                    size="icon-sm"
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
                    className="flex h-8 flex-1 items-center overflow-x-auto rounded-md border border-border bg-code-bg px-2.5 font-mono text-[11.5px] whitespace-nowrap text-foreground"
                  >
                    {showPassword ? active.password : "•".repeat(12)}
                  </code>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    type="button"
                    aria-label={`${showPassword ? "Hide" : "Show"} password`}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? <EyeOff /> : <Eye />}
                  </Button>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    type="button"
                    aria-label="Copy password"
                    onClick={() => triggerCopy("pw", active.password!)}
                  >
                    {copiedField === "pw" ? <Check className="text-pass" /> : <Copy />}
                  </Button>
                </div>
              </div>
            )}

            {/* Primary controls kept above the fold right below credentials */}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {totalChecks > 0 && (
                <Button
                  variant="role"
                  size="sm"
                  className="flex-1"
                  type="button"
                  disabled={busy}
                  onClick={onVerify}
                >
                  <ShieldCheck className="size-3.5" />
                  {busy ? "Checking…" : "Verify"}
                </Button>
              )}
              <Button
                variant={confirmReset ? "danger" : "outline"}
                size="sm"
                type="button"
                disabled={busy}
                onClick={handleResetClick}
              >
                <RotateCcw className="size-3.5" />
                {confirmReset ? "Confirm reset?" : "Reset"}
              </Button>
              <Button variant="outline" size="sm" type="button" disabled={busy} onClick={onStop}>
                <Square className="size-3.5" />
                Stop
              </Button>
            </div>

            {notice && <Alert variant={notice.kind}>{notice.text}</Alert>}

            <Separator />

            {totalChecks > 0 && (
              <div className="space-y-2.5">
                {verdict && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-muted-foreground">Verification</span>
                      <span className="font-mono font-semibold text-foreground">
                        {passedChecks}/{totalChecks} passed
                      </span>
                    </div>
                    <Progress value={passedChecks} max={totalChecks} />
                  </div>
                )}
                {renderCheckGroup("security", "Secure")}
                {renderCheckGroup("service", "Still working")}
              </div>
            )}

            {role.scored && role.flags && (
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Flags ({foundFlags.size}/{role.flags.length})
                    </span>
                    <Badge variant="attacker" className="font-mono">
                      {role.progress?.score ?? 0} / {role.points} pts
                    </Badge>
                  </div>
                  <Progress value={foundFlags.size} max={role.flags.length} />
                </div>

                <ul className="divide-y divide-border rounded-md border border-border bg-muted/40">
                  {role.flags.map((f) => {
                    const found = foundFlags.has(f.id);
                    return (
                      <li
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
                        key={f.id}
                      >
                        <span className="inline-flex items-center gap-2">
                          {found ? (
                            <CheckCircle2 className="size-3.5 text-pass" />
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
                    className="h-8 text-xs"
                    value={flagInput}
                    onChange={(e) => setFlagInput(e.target.value)}
                  />
                  <Button variant="role" size="sm" type="submit" disabled={busy}>
                    Submit
                  </Button>
                </form>
              </div>
            )}
          </>
        )}

        {!mine && notice && <Alert variant={notice.kind}>{notice.text}</Alert>}
      </CardContent>
    </Card>
  );
}
