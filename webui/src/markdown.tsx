import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    });
  };

  return (
    <div className="code-block">
      <div className="code-block-header">
        <span>{lang || "shell"}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? "Copied command" : "Copy command"}
          className="inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[10.5px] font-medium text-muted-foreground transition-colors cursor-pointer hover:bg-accent hover:text-foreground"
        >
          {copied ? (
            <>
              <Check className="size-3 text-pass" />
              <span className="text-pass">Copied</span>
            </>
          ) : (
            <>
              <Copy className="size-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function renderInline(src: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRe = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let k = 0;
  while ((match = tokenRe.exec(src)) !== null) {
    if (match.index > last) {
      nodes.push(src.slice(last, match.index));
    }
    if (match[1] !== undefined) {
      nodes.push(<code key={k++}>{match[1]}</code>);
    } else if (match[2] !== undefined) {
      nodes.push(<strong key={k++}>{renderInline(match[2])}</strong>);
    } else if (match[3] !== undefined) {
      nodes.push(<em key={k++}>{renderInline(match[3])}</em>);
    }
    last = tokenRe.lastIndex;
  }
  if (last < src.length) {
    nodes.push(src.slice(last));
  }
  return nodes;
}

// Renders clean documentation-grade Markdown: h1/h2/h3, callout blockquotes,
// horizontal rules, ordered/unordered lists, and copyable labeled code blocks.
export function Markdown({ src, className = "prose" }: { src: string; className?: string }) {
  const lines = src.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.startsWith("```")) {
      const lang = line.slice(3).trim();
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) {
        code.push(lines[i]);
      }
      i++;
      blocks.push(<CodeBlock key={key++} code={code.join("\n")} lang={lang} />);
      continue;
    }

    if (/^---+\s*$/.test(line)) {
      blocks.push(<hr key={key++} />);
      i++;
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.*)/);
    if (heading) {
      const depth = heading[1].length;
      if (depth === 1) blocks.push(<h1 key={key++}>{renderInline(heading[2])}</h1>);
      else if (depth === 2) blocks.push(<h2 key={key++}>{renderInline(heading[2])}</h2>);
      else blocks.push(<h3 key={key++}>{renderInline(heading[2])}</h3>);
      i++;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <div key={key++} className="prose-callout">
          {renderInline(quoteLines.join(" "))}
        </div>,
      );
      continue;
    }

    const list = line.match(/^(\s*)([-*]|\d+\.)\s+/);
    if (list) {
      const ordered = /\d/.test(list[2]);
      const items: ReactNode[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        const text = lines[i].replace(/^\s*([-*]|\d+\.)\s+/, "");
        items.push(<li key={items.length}>{renderInline(text)}</li>);
        i++;
      }
      blocks.push(ordered ? <ol key={key++}>{items}</ol> : <ul key={key++}>{items}</ul>);
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(```|#{1,3}\s|>\s?|---+\s*$|\s*([-*]|\d+\.)\s)/.test(lines[i])
    ) {
      para.push(lines[i]);
      i++;
    }
    blocks.push(<p key={key++}>{renderInline(para.join(" "))}</p>);
  }

  return <div className={className}>{blocks}</div>;
}
