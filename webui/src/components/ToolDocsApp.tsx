import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookMarked,
  Check,
  Copy,
  GraduationCap,
  Maximize2,
  Minimize2,
  Search,
  Sparkles,
  Terminal,
  Wrench,
} from "lucide-react";
import type { CourseView, RoleName } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLang } from "@/i18n";
import { cn } from "@/lib/utils";
import { TOOL_DOCS, type ToolDoc } from "@/toolDocs";
import { CourseSection } from "./CourseView";

interface ToolDocsAppProps {
  levelId: string;
  course?: CourseView | null;
  lessonIdx: number;
  expanded: boolean;
  onToggleExpand: () => void;
  onSelectLesson: (idx: number) => void;
  onCompleteLesson: (lessonId: string) => Promise<void>;
  onSwitchRole: (role: RoleName) => void;
}

function RecipeCard({
  title,
  cmd,
  output,
  copyLabel,
  copiedLabel,
}: {
  title: string;
  cmd: string;
  output?: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(cmd).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    });
  };

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-muted/40">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-chrome px-3 py-1.5">
        <span className="text-xs font-medium text-foreground">{title}</span>
        <Button
          variant="ghost"
          size="sm"
          type="button"
          onClick={handleCopy}
          className="h-6 px-2 font-mono text-[11px]"
        >
          {copied ? (
            <>
              <Check className="size-3 text-pass" />
              <span className="text-pass">{copiedLabel}</span>
            </>
          ) : (
            <>
              <Copy className="size-3" />
              <span>{copyLabel}</span>
            </>
          )}
        </Button>
      </div>
      <pre className="overflow-x-auto bg-code-bg px-3.5 py-2.5 font-mono text-xs leading-relaxed text-foreground">
        <code>{cmd}</code>
      </pre>
      {output && (
        <div className="border-t border-border bg-background/60 px-3.5 py-2">
          <p className="mb-1 font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Sample output
          </p>
          <pre className="overflow-x-auto font-mono text-[11.5px] leading-snug text-pass">
            <code>{output}</code>
          </pre>
        </div>
      )}
    </div>
  );
}

export function ToolDocsApp({
  levelId,
  course,
  lessonIdx,
  expanded,
  onToggleExpand,
  onSelectLesson,
  onCompleteLesson,
  onSwitchRole,
}: ToolDocsAppProps) {
  const { lang } = useLang();
  const [mode, setMode] = useState<"docs" | "primer">("docs");
  const [query, setQuery] = useState("");
  const [onlyChapter, setOnlyChapter] = useState(true);

  const chapterTools = useMemo(
    () => TOOL_DOCS.filter((d) => d.chapters.includes(levelId)),
    [levelId],
  );

  const [selectedId, setSelectedId] = useState<string>(
    () => chapterTools[0]?.id ?? TOOL_DOCS[0].id,
  );

  const filteredTools = useMemo(() => {
    const base = onlyChapter ? chapterTools : TOOL_DOCS;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.tagline[lang].toLowerCase().includes(q) ||
        d.category[lang].toLowerCase().includes(q) ||
        d.whenToUse[lang].toLowerCase().includes(q) ||
        d.flags.some((f) => f.flag.toLowerCase().includes(q) || f.desc[lang].toLowerCase().includes(q)),
    );
  }, [onlyChapter, chapterTools, query, lang]);

  const activeDoc: ToolDoc | null =
    filteredTools.find((d) => d.id === selectedId) ?? filteredTools[0] ?? null;

  // Group sidebar tools by category for clean docs navigation
  const grouped = useMemo(() => {
    const map = new Map<string, ToolDoc[]>();
    for (const doc of filteredTools) {
      const cat = doc.category[lang];
      const list = map.get(cat) ?? [];
      list.push(doc);
      map.set(cat, list);
    }
    return Array.from(map.entries());
  }, [filteredTools, lang]);

  const isID = lang === "id";
  const courseDone = course?.lessonsDone?.length ?? 0;
  const courseTotal = course?.lessons.length ?? 0;

  return (
    <div className="game-window flex h-full min-h-0 flex-col overflow-hidden rounded-lg">
      {/* Window Header Bar */}
      <div className="game-window-chrome flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-2">
          <BookMarked className="size-3.5 text-learn" />
          <span className="font-mono text-xs font-bold tracking-wide text-foreground">
            {isID ? "DOKUMENTASI & BELAJAR" : "LEARNING & TOOL DOCS"}
          </span>
          {/* Segmented mode switch: Tool Docs vs Interactive Primer */}
          <div className="inline-flex rounded-md border border-border bg-background/70 p-0.5">
            <button
              type="button"
              onClick={() => setMode("docs")}
              className={cn(
                "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                mode === "docs"
                  ? "bg-learn-soft text-learn"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Wrench className="size-3" />
              {isID ? "Panduan Tools" : "Tool Docs"}
            </button>
            {course && (
              <button
                type="button"
                onClick={() => setMode("primer")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                  mode === "primer"
                    ? "bg-learn-soft text-learn"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <GraduationCap className="size-3" />
                {isID ? `Visual (${courseDone}/${courseTotal})` : `Primer (${courseDone}/${courseTotal})`}
              </button>
            )}
          </div>
        </div>

        <Button
          variant="ghost"
          size="sm"
          type="button"
          onClick={onToggleExpand}
          title={expanded ? (isID ? "Kembali split layar" : "Restore split view") : (isID ? "Perluas area baca" : "Expand reading pane")}
          className="h-7 gap-1 px-2 text-[11px]"
        >
          {expanded ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          <span className="hidden sm:inline">{expanded ? (isID ? "Split" : "Split") : (isID ? "Perluas" : "Expand")}</span>
        </Button>
      </div>

      {/* Body */}
      {mode === "primer" && course ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <CourseSection
            compact={!expanded}
            course={course}
            lessonIdx={lessonIdx}
            onSelectLesson={onSelectLesson}
            onCompleteLesson={onCompleteLesson}
            onSwitchRole={onSwitchRole}
          />
        </div>
      ) : (
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col overflow-hidden",
            expanded && "md:flex-row",
          )}
        >
          {/* Docs Navigation Rail (left sidebar when expanded, clean filter strip when split) */}
          <aside
            className={cn(
              "shrink-0 border-b border-border bg-muted/45 p-2.5 space-y-2.5",
              expanded && "md:w-60 md:overflow-y-auto md:border-r md:border-b-0 md:p-3",
            )}
          >
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isID ? "Cari tool atau flag (jq, -p, JOIN)..." : "Search tool or flag..."}
                  className="h-7.5 pl-8 font-sans text-xs"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOnlyChapter(true)}
                className={cn(
                  "rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                  onlyChapter
                    ? "border-learn bg-learn-soft text-learn"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {isID ? `Bab ini (${chapterTools.length})` : `This chapter (${chapterTools.length})`}
              </button>
              <button
                type="button"
                onClick={() => setOnlyChapter(false)}
                className={cn(
                  "rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
                  !onlyChapter
                    ? "border-learn bg-learn-soft text-learn"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {isID ? `Semua (${TOOL_DOCS.length})` : `All (${TOOL_DOCS.length})`}
              </button>
            </div>

            {expanded ? (
              <nav className="space-y-3 pt-1" aria-label="Tool documentation sidebar">
                {grouped.map(([cat, docs]) => (
                  <div key={cat} className="space-y-1">
                    <p className="px-2 font-mono text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                      {cat}
                    </p>
                    {docs.map((doc) => {
                      const active = doc.id === activeDoc?.id;
                      const inChapter = doc.chapters.includes(levelId);
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => setSelectedId(doc.id)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-md border-l-2 px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                            active
                              ? "border-l-learn bg-learn-soft font-semibold text-learn"
                              : "border-l-transparent text-foreground hover:bg-card",
                          )}
                        >
                          <span className="font-mono">{doc.name}</span>
                          {inChapter && !onlyChapter && (
                            <Sparkles className="size-3 shrink-0 text-learn" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </nav>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {filteredTools.map((doc) => {
                  const active = doc.id === activeDoc?.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setSelectedId(doc.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer",
                        active
                          ? "border-learn bg-learn-soft font-semibold text-learn"
                          : "border-border bg-card text-foreground hover:bg-muted",
                      )}
                    >
                      <Terminal className="size-3" />
                      {doc.name}
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Main Documentation Article */}
          <article className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
            {!activeDoc ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                {isID ? `Tidak ada tool yang cocok dengan "${query}".` : `No tool matches "${query}".`}
              </p>
            ) : (
              <div className="mx-auto max-w-2xl space-y-5">
                {/* Tool Header */}
                <header className="space-y-2 border-b border-border pb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="learn" className="font-mono">
                      {activeDoc.category[lang]}
                    </Badge>
                    {activeDoc.chapters.includes(levelId) && (
                      <Badge variant="pass">
                        {isID ? "Dipakai di bab ini" : "Used in this chapter"}
                      </Badge>
                    )}
                  </div>
                  <h1 className="font-mono text-xl font-bold tracking-tight text-foreground">
                    {activeDoc.name}
                  </h1>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {activeDoc.tagline[lang]}
                  </p>
                </header>

                {/* When to use */}
                <section className="space-y-1.5">
                  <h2 className="font-mono text-[11px] font-bold tracking-wider text-learn uppercase">
                    {isID ? "Kapan & Kenapa Dipakai" : "When & Why to Use It"}
                  </h2>
                  <p className="text-sm leading-relaxed text-foreground">
                    {activeDoc.whenToUse[lang]}
                  </p>
                </section>

                {/* Syntax Pattern */}
                <section className="space-y-1.5">
                  <h2 className="font-mono text-[11px] font-bold tracking-wider text-learn uppercase">
                    {isID ? "Pola Sintaks" : "Syntax"}
                  </h2>
                  <div className="rounded-md border border-border bg-code-bg px-3.5 py-2.5 font-mono text-xs font-medium text-foreground">
                    {activeDoc.syntax}
                  </div>
                </section>

                {/* Flags & Options Breakdown Table */}
                <section className="space-y-2">
                  <h2 className="font-mono text-[11px] font-bold tracking-wider text-learn uppercase">
                    {isID ? "Opsi & Flag Penting" : "Key Flags & Options"}
                  </h2>
                  <div className="overflow-hidden rounded-lg border border-border">
                    <table className="w-full border-collapse text-left text-xs">
                      <tbody className="divide-y divide-border">
                        {activeDoc.flags.map((f) => (
                          <tr key={f.flag} className="bg-card odd:bg-muted/35">
                            <td className="w-36 px-3 py-2 align-top font-mono font-semibold text-learn">
                              {f.flag}
                            </td>
                            <td className="px-3 py-2 leading-relaxed text-foreground">
                              {f.desc[lang]}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Copyable Practical Recipes */}
                <section className="space-y-2.5">
                  <h2 className="font-mono text-[11px] font-bold tracking-wider text-learn uppercase">
                    {isID ? "Contoh Praktis Siap Pakai" : "Practical Recipes"}
                  </h2>
                  <div className="space-y-3">
                    {activeDoc.recipes.map((r, idx) => (
                      <RecipeCard
                        key={idx}
                        title={r.title[lang]}
                        cmd={r.cmd}
                        output={r.output}
                        copyLabel={isID ? "Salin" : "Copy"}
                        copiedLabel={isID ? "Tersalin" : "Copied"}
                      />
                    ))}
                  </div>
                </section>

                {/* Common Pitfall Callout */}
                <section className="rounded-lg border border-draft/40 border-l-3 border-l-draft bg-draft-soft p-3.5">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-draft" />
                    <div className="space-y-0.5 text-xs leading-relaxed text-foreground">
                      <p className="font-mono text-[10.5px] font-bold tracking-wider text-draft uppercase">
                        {isID ? "Jebakan Umum" : "Common Pitfall"}
                      </p>
                      <p>{activeDoc.pitfall[lang]}</p>
                    </div>
                  </div>
                </section>
              </div>
            )}
          </article>
        </div>
      )}
    </div>
  );
}
