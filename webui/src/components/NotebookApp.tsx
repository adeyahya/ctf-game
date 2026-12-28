import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, NotebookPen, Pin, Plus, Trash2 } from "lucide-react";
import type { Clue, RoleName } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useLang } from "@/i18n";
import { notebookQueryOptions, useSaveNotebookMutation } from "@/queries";

interface NotebookAppProps {
  side: RoleName;
  chapterLabel: string;
}

export function NotebookApp({ side, chapterLabel }: NotebookAppProps) {
  const { t } = useLang();
  const { data } = useQuery(notebookQueryOptions(side));
  const saveMut = useSaveNotebookMutation(side);

  const [content, setContent] = useState("");
  const [clues, setClues] = useState<Clue[]>([]);
  const [label, setLabel] = useState("");
  const [value, setValue] = useState("");
  const [savedFlag, setSavedFlag] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const hydratedSideRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!data) return;
    if (hydratedSideRef.current !== side) {
      setContent(data.content ?? "");
      setClues(data.clues ?? []);
      hydratedSideRef.current = side;
    }
  }, [data, side]);

  const persist = (nextContent: string, nextClues: Clue[]) => {
    saveMut.mutate(
      { content: nextContent, clues: nextClues },
      {
        onSuccess: () => {
          setSavedFlag(true);
          window.setTimeout(() => setSavedFlag(false), 1200);
        },
      },
    );
  };

  const handleTextChange = (nextText: string) => {
    setContent(nextText);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => persist(nextText, clues), 600);
  };

  const handleAddClue = (e: FormEvent) => {
    e.preventDefault();
    const l = label.trim();
    const v = value.trim();
    if (!l || !v) return;
    const nextClues: Clue[] = [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, label: l, value: v, chapter: chapterLabel },
      ...clues,
    ];
    setClues(nextClues);
    setLabel("");
    setValue("");
    persist(content, nextClues);
  };

  const handleDeleteClue = (id: string) => {
    const nextClues = clues.filter((c) => c.id !== id);
    setClues(nextClues);
    persist(content, nextClues);
  };

  const copyClue = (c: Clue) => {
    navigator.clipboard?.writeText(c.value).then(() => {
      setCopiedId(c.id);
      window.setTimeout(() => setCopiedId((p) => (p === c.id ? null : p)), 1200);
    });
  };

  return (
    <div className="game-window flex h-full min-h-0 flex-col overflow-hidden rounded-lg">
      <div className="game-window-chrome flex items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-2">
          <NotebookPen className="size-3.5 text-role-accent" />
          <span className="font-mono text-xs font-semibold text-foreground">
            {side === "attacker" ? t.notesTitleHunter : t.notesTitleFugitive}
          </span>
          <Badge variant="outline" className="text-[10.5px]">
            {t.notesPersist}
          </Badge>
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">
          {saveMut.isPending ? t.saving : savedFlag ? t.saved : `${clues.length} ${t.cluesCount}`}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        {/* Pinned Clues Evidence Board */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
              <Pin className="size-3" /> {t.pinnedClues}
            </span>
          </div>

          <form className="grid grid-cols-1 gap-1.5 sm:grid-cols-[8.5rem_1fr_auto]" onSubmit={handleAddClue}>
            <Input
              placeholder={t.clueLabelPlaceholder}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="h-8 font-sans text-xs"
            />
            <Input
              placeholder={t.clueValuePlaceholder}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="h-8 text-xs"
            />
            <Button variant="role" size="sm" type="submit">
              <Plus className="size-3.5" />
              {t.pinBtn}
            </Button>
          </form>

          {clues.length === 0 ? (
            <p className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
              {t.noClues}
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border bg-muted/35">
              {clues.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-foreground">{c.label}</span>
                      {c.chapter && (
                        <span className="font-mono text-[10px] text-muted-foreground">{c.chapter}</span>
                      )}
                    </div>
                    <code className="block truncate font-mono text-[11.5px] text-role-accent">{c.value}</code>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      type="button"
                      aria-label={`Copy ${c.label}`}
                      onClick={() => copyClue(c)}
                    >
                      {copiedId === c.id ? <Check className="size-3 text-pass" /> : <Copy className="size-3" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      type="button"
                      aria-label={`Delete ${c.label}`}
                      onClick={() => handleDeleteClue(c.id)}
                    >
                      <Trash2 className="size-3 text-muted-foreground" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Separator />

        {/* Freeform Notes */}
        <div className="flex min-h-40 flex-1 flex-col space-y-1.5">
          <label
            htmlFor="os-notebook-notes"
            className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase"
          >
            {t.manualNotesLabel}
          </label>
          <textarea
            id="os-notebook-notes"
            value={content}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder={t.manualNotesPlaceholder}
            className="min-h-40 w-full flex-1 resize-none rounded-md border border-input bg-muted p-3 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>
    </div>
  );
}
