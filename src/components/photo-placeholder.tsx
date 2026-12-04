import { cn } from "@/lib/utils";

export function PhotoPlaceholder({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-neutral-950 text-white", className)}>
      <div className="grain absolute inset-0 opacity-70" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(12,82,112,0.45),transparent_42%),linear-gradient(160deg,#1a1a1a,#050505)]" />
      <div className="relative flex h-full min-h-48 items-end p-4">
        <span className="border border-white/50 bg-black/40 px-2 py-1 text-[10px] tracking-[0.16em] uppercase">
          {label}
        </span>
      </div>
    </div>
  );
}
