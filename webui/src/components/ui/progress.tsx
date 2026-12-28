import { cn } from "@/lib/utils";

export function Progress({
  value,
  max,
  className,
}: {
  value: number;
  max: number;
  className?: string;
}) {
  return (
    <progress
      value={value}
      max={max}
      className={cn(
        "block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-code-bg accent-learn [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-code-bg [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-learn [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-learn",
        className,
      )}
    />
  );
}
