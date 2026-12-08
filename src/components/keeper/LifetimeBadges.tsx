import { Flag, Flame, Leaf, Recycle, Rocket, Sparkles, Trash2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { badgeProgress, type Badge } from "@/lib/keeper/badges";
import { formatBytes, type Tally } from "@/lib/keeper/stats";

const ICONS: Record<Badge["symbol"], LucideIcon> = {
  recycle: Recycle,
  trash: Trash2,
  flame: Flame,
  leaf: Leaf,
  rocket: Rocket,
  sparkles: Sparkles,
};

function nextGoal(badge: Badge): string {
  return badge.track === "photos"
    ? `${badge.threshold} ${badge.threshold === 1 ? "photo" : "photos"}`
    : formatBytes(badge.threshold);
}

function Track({
  title,
  track,
  lifetime,
  highlighted,
}: {
  title: string;
  track: Badge["track"];
  lifetime: Tally;
  highlighted: boolean;
}) {
  const { current, next } = badgeProgress(lifetime, track);
  const Icon = current ? ICONS[current.symbol] : Flag;

  return (
    <section
      className={`rounded-xl border p-5 ${highlighted ? "border-badge-gold/50 bg-badge-gold/10" : "border-border bg-card"}`}
      aria-label={title}
    >
      <div className="flex items-center gap-4">
        <div
          className={`grid size-16 shrink-0 place-items-center rounded-full border-2 ${
            current
              ? `${track === "photos" ? "text-success" : "text-badge-sky"} border-current bg-secondary`
              : "border-border text-muted-foreground"
          }`}
        >
          <Icon className="size-7" strokeWidth={1.7} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {title}
          </p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight">
            {current ? current.name : "Your first badge awaits"}
          </h3>
          {current && <p className="mt-1 text-xs text-success">Current badge</p>}
        </div>
      </div>
      <p className="mt-5 border-t border-border/70 pt-4 text-sm text-muted-foreground">
        {next
          ? `Next achievement unlocks at ${nextGoal(next)}. Keep going!`
          : "You’ve unlocked the top badge in this track. Nicely done!"}
      </p>
    </section>
  );
}

export function LifetimeBadges({
  lifetime,
  newlyEarned,
}: {
  lifetime: Tally;
  newlyEarned: Badge[];
}) {
  return (
    <section className="mt-8 border-t border-border pt-6" aria-labelledby="badges-title">
      <h2 id="badges-title" className="text-xl font-semibold">
        Your achievements
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Built from your lifetime cleanup.</p>
      {newlyEarned.length > 0 && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-badge-gold/50 bg-badge-gold/10 p-4"
        >
          <p className="flex items-center gap-2 text-sm font-semibold text-badge-gold">
            <Sparkles className="size-4 shrink-0" aria-hidden="true" />
            Milestone unlocked!
          </p>
          <p className="mt-1 text-sm">
            Your new {newlyEarned.length === 1 ? "badge" : "badges"}:{" "}
            {newlyEarned.map((badge) => badge.name).join(" and ")}. Keep going!
          </p>
        </div>
      )}
      <div className="mt-4 space-y-3">
        <Track
          title="Photos cleared"
          track="photos"
          lifetime={lifetime}
          highlighted={newlyEarned.some((badge) => badge.track === "photos")}
        />
        <Track
          title="Space saved"
          track="bytes"
          lifetime={lifetime}
          highlighted={newlyEarned.some((badge) => badge.track === "bytes")}
        />
      </div>
    </section>
  );
}
