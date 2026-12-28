import { useMemo, useState } from "react";
import { FileText, FolderOpen, Search } from "lucide-react";
import type { DocEntry, RoleName } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useLang } from "@/i18n";
import { cn } from "@/lib/utils";
import { Markdown } from "@/markdown";
import { CommandCheatSheet } from "./CommandCheatSheet";

interface FilesAppProps {
  levelId: string;
  side: RoleName;
  docs: DocEntry[];
}

export function FilesApp({ levelId, side, docs }: FilesAppProps) {
  const { t } = useLang();
  const [selectedId, setSelectedId] = useState<string>(docs[0]?.id ?? "");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.body.toLowerCase().includes(q),
    );
  }, [docs, query]);

  const activeDoc = filtered.find((d) => d.id === selectedId) ?? filtered[0] ?? null;

  return (
    <div className="game-window flex h-full min-h-0 flex-col overflow-hidden rounded-lg">
      <div className="game-window-chrome flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-2">
          <FolderOpen className="size-3.5 text-learn" />
          <span className="font-mono text-xs font-semibold text-foreground">
            /case-files/manual
          </span>
        </div>
        <div className="relative w-48">
          <Search className="pointer-events-none absolute top-2 left-2 size-3 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.filterDocs}
            className="h-7 pl-7 font-sans text-xs"
          />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3 space-y-3">
        {/* File selector strip */}
        {filtered.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {filtered.map((d) => {
              const active = d.id === activeDoc?.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedId(d.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition-colors cursor-pointer",
                    active
                      ? "border-learn bg-learn-soft font-medium text-learn"
                      : "border-border bg-muted/50 text-foreground hover:bg-muted",
                  )}
                >
                  <FileText className="size-3.5" />
                  <span>{d.title}</span>
                  <Badge variant="outline" className="text-[10px]">
                    {d.category}
                  </Badge>
                </button>
              );
            })}
          </div>
        )}

        {activeDoc ? (
          <div className="rounded-md border border-border bg-muted/25 p-3.5">
            <Markdown src={activeDoc.body} />
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-muted-foreground">
            {t.noFilesMatch} &ldquo;{query}&rdquo;.
          </p>
        )}

        <CommandCheatSheet levelId={levelId} role={side} />
      </div>
    </div>
  );
}
