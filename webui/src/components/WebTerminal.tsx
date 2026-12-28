import { useEffect, useRef, useState, type FormEvent } from "react";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal as XTerm } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Flag,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Square,
  Terminal as TerminalIcon,
  XCircle,
} from "lucide-react";
import type { LevelDetail, Notice, RoleDetail, RoleName, Verdict } from "@/api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useLang } from "@/i18n";
import { cn } from "@/lib/utils";

interface WebTerminalProps {
  level: LevelDetail;
  side: RoleName;
  role: RoleDetail;
  busy: boolean;
  verdict: Verdict | null;
  notice: Notice | null;
  maximized: boolean;
  visible: boolean;
  isDark: boolean;
  onToggleMaximize: () => void;
  onStart: () => void;
  onStop: () => void;
  onVerify: () => void;
  onSubmitFlag: (payload: { flagId?: string; flag: string }) => Promise<void>;
  onCopy: (text: string) => void;
}

function formatElapsed(startedAt?: string, nowMs?: number): string {
  if (!startedAt || !nowMs) return "00:00";
  const start = Date.parse(startedAt);
  if (Number.isNaN(start)) return "00:00";
  const secs = Math.max(0, Math.floor((nowMs - start) / 1000));
  return `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
}

function readTerminalTheme() {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string) => s.getPropertyValue(name).trim();
  return {
    background: v("--muted") || undefined,
    foreground: v("--foreground") || undefined,
    cursor: v("--role-accent") || v("--primary") || undefined,
    selectionBackground: v("--defender-soft") || undefined,
  };
}

export function WebTerminal({
  level,
  side,
  role,
  busy,
  verdict,
  notice,
  maximized,
  visible,
  isDark,
  onToggleMaximize,
  onStart,
  onStop,
  onVerify,
  onSubmitFlag,
  onCopy,
}: WebTerminalProps) {
  const { t } = useLang();
  const disconnectedHintRef = useRef(t.disconnectedHint);
  disconnectedHintRef.current = t.disconnectedHint;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<XTerm | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [connState, setConnState] = useState<"idle" | "connecting" | "connected" | "closed">("idle");
  const [reconnectSeq, setReconnectSeq] = useState(0);
  const [showPw, setShowPw] = useState(false);
  const [copiedField, setCopiedField] = useState<"pw" | "ssh" | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [flagInput, setFlagInput] = useState("");
  const [showChecklist, setShowChecklist] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const active = level.active;
  const mine = Boolean(active && active.levelId === level.id && active.role === side);
  const totalChecks = role.checks?.length ?? 0;
  const passedChecks = verdict ? verdict.results.filter((r) => r.passed).length : 0;
  const foundFlags = new Set(role.progress?.flagsFound ?? []);
  const byName = new Map((verdict?.results ?? []).map((r) => [r.name, r]));
  const stages = role.flags ?? [];
  const activeStage = stages.find((f) => !f.locked && !f.solved && !foundFlags.has(f.id)) ?? null;
  const allStagesSolved = stages.length > 0 && stages.every((f) => f.solved || foundFlags.has(f.id));

  // Auto-open checklist drawer whenever a Verify verdict arrives.
  useEffect(() => {
    if (verdict) setShowChecklist(true);
  }, [verdict]);

  // Live timer
  useEffect(() => {
    if (!mine) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [mine, active?.startedAt]);

  // Reset confirmation timeout
  useEffect(() => {
    if (!confirmReset) return;
    const id = window.setTimeout(() => setConfirmReset(false), 3000);
    return () => window.clearTimeout(id);
  }, [confirmReset]);

  // Mount & wire xterm.js + WebSocket PTY when this lab session is running.
  useEffect(() => {
    if (!mine || !hostRef.current) {
      setConnState("idle");
      return;
    }

    const term = new XTerm({
      cursorBlink: true,
      fontFamily: '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace',
      fontSize: 13,
      lineHeight: 1.35,
      scrollback: 3000,
      theme: readTerminalTheme(),
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(hostRef.current);
    if (hostRef.current.clientWidth > 0 && hostRef.current.clientHeight > 0) {
      fit.fit();
    }
    termRef.current = term;
    fitRef.current = fit;

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}/api/terminal/ws`;
    setConnState("connecting");
    const ws = new WebSocket(wsUrl);
    ws.binaryType = "arraybuffer";
    wsRef.current = ws;

    const sendResize = () => {
      try {
        if (!hostRef.current || hostRef.current.clientWidth === 0 || hostRef.current.clientHeight === 0) {
          return;
        }
        fit.fit();
        if (ws.readyState === WebSocket.OPEN && term.cols > 0 && term.rows > 0) {
          ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
        }
      } catch {
        // Ignore transient resize errors while layout settles.
      }
    };

    ws.onopen = () => {
      setConnState("connected");
      sendResize();
      term.focus();
    };
    ws.onmessage = (ev) => {
      if (ev.data instanceof ArrayBuffer) {
        term.write(new Uint8Array(ev.data));
      } else if (typeof ev.data === "string") {
        term.write(ev.data);
      }
    };
    ws.onclose = () => {
      setConnState("closed");
      term.writeln(`\r\n\x1b[90m${disconnectedHintRef.current}\x1b[0m`);
    };
    ws.onerror = () => {
      setConnState("closed");
    };

    const dataDisp = term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    });

    const ro = new ResizeObserver(() => sendResize());
    ro.observe(hostRef.current);

    return () => {
      ro.disconnect();
      dataDisp.dispose();
      ws.close();
      term.dispose();
      wsRef.current = null;
      termRef.current = null;
      fitRef.current = null;
    };
  }, [mine, active?.startedAt, reconnectSeq]);

  // Update terminal theme cleanly when light/dark toggles.
  useEffect(() => {
    if (termRef.current) {
      termRef.current.options.theme = readTerminalTheme();
    }
  }, [isDark, side]);

  // Refit & focus terminal when maximized, checklist toggles, or returning from Notebook.
  useEffect(() => {
    if (!visible) return;
    const id = window.setTimeout(() => {
      try {
        if (!hostRef.current || hostRef.current.clientWidth === 0 || hostRef.current.clientHeight === 0) {
          return;
        }
        fitRef.current?.fit();
        const term = termRef.current;
        const ws = wsRef.current;
        if (term && ws && ws.readyState === WebSocket.OPEN && term.cols > 0 && term.rows > 0) {
          ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
        }
        term?.focus();
      } catch {
        // Ignore if not mounted.
      }
    }, 50);
    return () => window.clearTimeout(id);
  }, [maximized, showChecklist, visible]);

  const triggerCopy = (field: "pw" | "ssh", text: string) => {
    onCopy(text);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField((p) => (p === field ? null : p)), 1400);
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    setShowPw(false);
    onStart();
  };

  const handleFlagSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const val = flagInput.trim();
    if (!val) return;
    await onSubmitFlag({ flagId: activeStage?.id, flag: val });
    setFlagInput("");
  };

  return (
    <div className="game-window flex h-full min-h-0 flex-col overflow-hidden rounded-lg">
      {/* Terminal Window Chrome Bar */}
      <div className="game-window-chrome flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "size-2.5 rounded-full",
              connState === "connected"
                ? "bg-pass"
                : connState === "connecting"
                  ? "bg-draft"
                  : "bg-border",
            )}
          />
          <TerminalIcon className="size-3.5 text-role-accent" />
          <span className="font-mono text-xs font-semibold text-foreground">
            {mine ? (side === "attacker" ? t.hunterShell : t.fugitiveShell) : t.labTerminal}
          </span>
          {mine && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
              <Clock className="size-3" />
              {formatElapsed(active?.startedAt, nowMs)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {mine && active?.password && (
            <div className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px]">
              <span className="text-muted-foreground">pw:</span>
              <span className="text-foreground">
                {showPw ? active.password : "••••••••"}
              </span>
              <button
                type="button"
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((v) => !v)}
                className="p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {showPw ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
              </button>
              <button
                type="button"
                aria-label="Copy password"
                onClick={() => triggerCopy("pw", active.password!)}
                className="p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {copiedField === "pw" ? <Check className="size-3 text-pass" /> : <Copy className="size-3" />}
              </button>
            </div>
          )}

          {mine && active?.ssh && (
            <Button
              variant="ghost"
              size="sm"
              type="button"
              title={`Copy external SSH: ${active.ssh}`}
              onClick={() => triggerCopy("ssh", active.ssh!)}
            >
              {copiedField === "ssh" ? <Check className="size-3.5 text-pass" /> : <Copy className="size-3.5" />}
              SSH
            </Button>
          )}

          {mine && (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                type="button"
                title="Reconnect terminal"
                aria-label="Reconnect terminal"
                onClick={() => setReconnectSeq((n) => n + 1)}
              >
                <RefreshCw className="size-3.5" />
              </Button>
              <Button
                variant={confirmReset ? "danger" : "outline"}
                size="sm"
                type="button"
                disabled={busy}
                onClick={handleReset}
              >
                <RotateCcw className="size-3.5" />
                {confirmReset ? t.confirmReset : t.resetBtn}
              </Button>
              <Button variant="outline" size="sm" type="button" disabled={busy} onClick={onStop}>
                <Square className="size-3.5" />
                {t.stopBtn}
              </Button>
            </>
          )}

          <Button
            variant="ghost"
            size="icon-sm"
            type="button"
            aria-label={maximized ? "Restore split view" : "Maximize terminal"}
            title={maximized ? "Restore split view" : "Maximize terminal"}
            onClick={onToggleMaximize}
          >
            {maximized ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </Button>
        </div>
      </div>

      {/* Action / Scoring Bar (Verify for Defender, Flag Submit for Attacker) */}
      {mine && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-2">
          {totalChecks > 0 ? (
            <>
              <div className="flex items-center gap-2">
                <Button variant="role" size="sm" type="button" disabled={busy} onClick={onVerify}>
                  <ShieldCheck className="size-3.5" />
                  {busy ? t.verifying : t.verifyBtn}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => setShowChecklist((v) => !v)}
                >
                  {verdict ? `${passedChecks}/${totalChecks} ${t.passed}` : `${totalChecks} ${t.checks}`}
                  {showChecklist ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                </Button>
              </div>
              {verdict && (
                <div className="w-28">
                  <Progress value={passedChecks} max={totalChecks} />
                </div>
              )}
            </>
          ) : role.scored && role.flags ? (
            <div className="flex w-full flex-col gap-2">
              {activeStage?.prompt ? (
                <div className="rounded-md border border-border border-l-2 border-l-role-accent bg-muted/45 px-2.5 py-1.5 text-xs leading-snug text-foreground">
                  <span className="mr-1.5 font-mono text-[10.5px] font-bold text-role-accent uppercase">
                    {t.stageLabel} {activeStage.stage ?? 1}/{stages.length}:
                  </span>
                  {activeStage.prompt}
                </div>
              ) : allStagesSolved ? (
                <div className="rounded-md border border-pass/30 bg-pass-soft px-2.5 py-1.5 text-xs font-medium text-pass">
                  {t.allStagesDone}
                </div>
              ) : null}

              <form
                className="flex w-full flex-wrap items-center gap-2"
                onSubmit={(e) => void handleFlagSubmit(e)}
              >
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => setShowChecklist((v) => !v)}
                >
                  <Flag className="size-3.5 text-role-accent" />
                  {foundFlags.size}/{stages.length} {t.evidenceStages}
                  {showChecklist ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                </Button>
                {!allStagesSolved && (
                  <>
                    <Input
                      id="flag-input"
                      name="flag"
                      placeholder={activeStage?.placeholder || t.flagPlaceholder}
                      autoComplete="off"
                      spellCheck={false}
                      required
                      className="h-8 min-w-44 flex-1 text-xs"
                      value={flagInput}
                      onChange={(e) => setFlagInput(e.target.value)}
                    />
                    <Button variant="role" size="sm" type="submit" disabled={busy}>
                      {activeStage?.prompt ? t.verifyEvidence : t.submitFlag}
                    </Button>
                  </>
                )}
              </form>
            </div>
          ) : null}
        </div>
      )}

      {/* Status Notice */}
      {notice && (
        <div className="border-b border-border px-3 py-2">
          <Alert variant={notice.kind}>{notice.text}</Alert>
        </div>
      )}

      {/* Collapsible Checks / Flags Checklist Drawer */}
      {mine && showChecklist && (
        <div className="max-h-56 overflow-y-auto border-b border-border bg-muted/40 px-3 py-2.5">
          {totalChecks > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(["security", "service"] as const).map((kind) => (
                <div key={kind} className="space-y-1">
                  <p className="text-[10.5px] font-bold tracking-wider text-muted-foreground uppercase">
                    {kind === "security" ? t.securityObjectives : t.coverWorking}
                  </p>
                  <ul className="space-y-1">
                    {(role.checks ?? [])
                      .filter((c) => c.kind === kind)
                      .map((c) => {
                        const r = byName.get(c.name);
                        const state = r ? (r.passed ? "pass" : "fail") : "pending";
                        return (
                          <li key={c.name} className="flex items-start gap-1.5 text-xs">
                            {state === "pass" ? (
                              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-pass" />
                            ) : state === "fail" ? (
                              <XCircle className="mt-0.5 size-3.5 shrink-0 text-fail" />
                            ) : (
                              <Circle className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/50" />
                            )}
                            <div className="min-w-0">
                              <span className="text-foreground">{c.name}</span>
                              {r && !r.passed && r.detail && (
                                <p className="text-[11px] text-muted-foreground">{r.detail}</p>
                              )}
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <ul className="space-y-1.5">
              {stages.map((f, idx) => {
                const found = Boolean(f.solved || foundFlags.has(f.id));
                const locked = Boolean(f.locked && !found);
                const isCurrent = activeStage?.id === f.id;
                return (
                  <li
                    key={f.id}
                    className={cn(
                      "rounded-md border px-2.5 py-1.5 text-xs",
                      isCurrent
                        ? "border-role-accent/50 bg-role-accent-soft/40"
                        : "border-transparent",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2">
                        {found ? (
                          <CheckCircle2 className="size-3.5 shrink-0 text-pass" />
                        ) : locked ? (
                          <Lock className="size-3.5 shrink-0 text-muted-foreground/60" />
                        ) : (
                          <Flag className="size-3.5 shrink-0 text-role-accent" />
                        )}
                        <span className={cn(locked ? "text-muted-foreground" : "font-medium text-foreground")}>
                          {f.stage ? `${t.stageLabel} ${f.stage} · ` : `${idx + 1}. `}
                          {f.name}
                        </span>
                      </span>
                      <Badge variant={found ? "pass" : "outline"} className="font-mono">
                        {f.points} pts
                      </Badge>
                    </div>
                    {locked ? (
                      <p className="mt-0.5 pl-5 text-[11px] text-muted-foreground">{t.lockedStage}</p>
                    ) : f.prompt ? (
                      <p className="mt-0.5 pl-5 text-[11px] text-muted-foreground">{f.prompt}</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Terminal Body: Launch Prompt OR Live Interactive xterm.js PTY */}
      {!mine ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-muted/50 p-6 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl border border-border bg-card text-role-accent">
            <TerminalIcon className="size-6" />
          </div>
          <div className="max-w-sm space-y-1.5">
            <h3 className="text-sm font-bold text-foreground">
              {side === "attacker" ? t.bootTitleHunter : t.bootTitleFugitive}
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              <strong>{level.title}</strong> — {t.bootDesc}
            </p>
            {active && (
              <Alert variant="draft" className="mt-2 text-left">
                {t.otherLabRunning} ({active.levelId}). {t.stoppingOtherHint}
              </Alert>
            )}
          </div>
          <Button variant="role" size="lg" type="button" disabled={busy} onClick={onStart}>
            <Play className="size-4" />
            {busy ? t.booting : t.bootBtn}
          </Button>
        </div>
      ) : (
        <div
          ref={hostRef}
          className="min-h-0 flex-1 overflow-hidden bg-muted p-2"
          aria-label="Interactive Linux terminal"
        />
      )}
    </div>
  );
}
