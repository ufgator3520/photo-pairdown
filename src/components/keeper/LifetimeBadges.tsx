import { Check, Flame, Leaf, LockKeyhole, Recycle, Rocket, Sparkles, Trash2 } from "lucide-react";

import { BADGES, earnedBadges, type Badge } from "@/lib/keeper/badges";
import { formatBytes, type Tally } from "@/lib/keeper/stats";

const ICONS = {
  recycle: Recycle,
  trash: Trash2,
  flame: Flame,
  leaf: Leaf,
  rocket: Rocket,
  sparkles: Sparkles,
};
const TONES = ["text-success", "text-badge-sky", "text-badge-gold"] as const;

function Track({
  title,
  track,
  lifetime,
}: {
  title: string;
  track: Badge["track"];
  lifetime: Tally;
}) {
  const badges = BADGES.filter((badge) => badge.track === track);
  const next = badges.find((badge) => lifetime[track] < badge.threshold);
  const remaining = next ? next.threshold - lifetime[track] : 0;

  return (
    <section className="mt-6" aria-label={title}>
      <h3 className="text-sm font-medium">{title}</h3>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {badges.map((badge, index) => {
          const earned = lifetime[track] >= badge.threshold;
          const Icon = ICONS[badge.symbol];
          return (
            <li
              key={badge.id}
              className={`flex min-w-0 flex-col items-center rounded-lg border px-1 py-4 text-center ${earned ? "border-border bg-card" : "border-border/50"}`}
            >
              <div
                className={`relative grid size-14 shrink-0 place-items-center rounded-full border-2 ${earned ? `${TONES[index] ?? "text-success"} border-current bg-secondary` : "border-border text-muted-foreground"}`}
              >
                <Icon className="size-6" strokeWidth={1.7} aria-hidden="true" />
                {earned && (
                  <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-success text-background">
                    <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                  </span>
                )}
              </div>
              <p
                className={`mt-3 flex min-h-10 items-center justify-center text-xs font-semibold ${earned ? "text-foreground" : "text-muted-foreground"}`}
              >
                {badge.name}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{badge.goal}</p>
              <p
                className={`mt-2 flex items-center gap-1 text-[11px] ${earned ? "text-success" : "text-muted-foreground"}`}
              >
                {!earned && <LockKeyhole className="size-3" aria-hidden="true" />}
                {earned ? "Earned" : "Locked"}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        {next
          ? `${track === "photos" ? `${remaining} ${remaining === 1 ? "photo" : "photos"}` : formatBytes(remaining)} to ${next.name}`
          : "All three earned. Nicely done."}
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
  const earned = earnedBadges(lifetime);
  return (
    <section className="mt-8 border-t border-border pt-6" aria-labelledby="badges-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="badges-title" className="text-xl font-semibold">
          Your badges
        </h2>
        <span className="text-xs text-muted-foreground">{earned.length} of 6 earned</span>
      </div>
      {newlyEarned.length > 0 && (
        <p role="status" className="mt-3 flex items-start gap-2 text-sm text-success">
          <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Newly earned: {newlyEarned.map((badge) => badge.name).join(", ")}. Nice cleanup!
          </span>
        </p>
      )}
      <Track title="Photos cleared · lifetime" track="photos" lifetime={lifetime} />
      <Track title="Space saved · lifetime" track="bytes" lifetime={lifetime} />
    </section>
  );
}
