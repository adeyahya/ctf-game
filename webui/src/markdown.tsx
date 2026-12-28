import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    });
  };

  return (
    <div className="code-block group">
      <pre>
        <code>{code}</code>
      </pre>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Copied command" : "Copy command"}
        title={copied ? "Copied" : "Copy"}
        className="absolute top-1.5 right-1.5 inline-flex size-7 items-center justify-center rounded-sm border border-border bg-card/90 text-muted-foreground opacity-80 transition-all cursor-pointer hover:bg-card hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {copied ? <Check className="size-3.5 text-pass" /> : <Copy className="size-3.5" />}
      </button>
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

// Renders the small Markdown subset level authors use (headings, lists, copyable
// code fences, paragraphs, inline code, bold, italic) directly as React elements.
export function Markdown({ src, className = "prose" }: { src: string; className?: string }) {
  const lines = src.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("```")) {
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) {
        code.push(lines[i]);
      }
      i++;
      blocks.push(<CodeBlock key={key++} code={code.join("\n")} />);
      continue;
    }

    const heading = line.match(/^(#{2,3})\s+(.*)/);
    if (heading) {
      blocks.push(<h2 key={key++}>{renderInline(heading[2])}</h2>);
      i++;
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
    while (i < lines.length && lines[i].trim() && !/^(```|#{2,3}\s|\s*([-*]|\d+\.)\s)/.test(lines[i])) {
      para.push(lines[i]);
      i++;
    }
    blocks.push(<p key={key++}>{renderInline(para.join(" "))}</p>);
  }

  return <div className={className}>{blocks}</div>;
}
