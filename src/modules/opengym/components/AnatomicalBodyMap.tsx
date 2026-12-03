import { useEffect, useState } from 'react';
import { AnatomicalMuscleSlug, BodyPathsData, BodyPathsView } from '../types';
import { ANATOMICAL_MUSCLE_LABELS } from '../data/laddersData';

const INERT_PARTS = ['head', 'hair', 'neck', 'hands', 'feet', 'knees', 'ankles'];

// Map SVG region keys in openGym's body-paths.json to canonical AnatomicalMuscleSlug(s)
const FRONT_SVG_REGIONS: Array<{
  svgKey: string;
  primarySlug: AnatomicalMuscleSlug;
  matchSlugs: AnatomicalMuscleSlug[];
}> = [
  { svgKey: 'trapezius', primarySlug: 'trapezius', matchSlugs: ['trapezius'] },
  { svgKey: 'deltoids', primarySlug: 'front-delts', matchSlugs: ['front-delts', 'side-delts'] },
  { svgKey: 'chest', primarySlug: 'chest', matchSlugs: ['chest'] },
  { svgKey: 'serratus', primarySlug: 'serratus', matchSlugs: ['serratus'] },
  { svgKey: 'biceps', primarySlug: 'biceps', matchSlugs: ['biceps'] },
  { svgKey: 'triceps', primarySlug: 'triceps', matchSlugs: ['triceps'] },
  { svgKey: 'forearm', primarySlug: 'forearm', matchSlugs: ['forearm'] },
  { svgKey: 'abs', primarySlug: 'abs', matchSlugs: ['abs'] },
  { svgKey: 'obliques', primarySlug: 'obliques', matchSlugs: ['obliques'] },
  { svgKey: 'hip-flexors', primarySlug: 'hip-flexors', matchSlugs: ['hip-flexors'] },
  { svgKey: 'quadriceps', primarySlug: 'quadriceps', matchSlugs: ['quadriceps'] },
  { svgKey: 'adductors', primarySlug: 'adductors', matchSlugs: ['adductors'] },
  { svgKey: 'calves', primarySlug: 'calves', matchSlugs: ['calves'] },
  { svgKey: 'tibialis', primarySlug: 'tibialis', matchSlugs: ['tibialis'] },
];

const BACK_SVG_REGIONS: Array<{
  svgKey: string;
  primarySlug: AnatomicalMuscleSlug;
  matchSlugs: AnatomicalMuscleSlug[];
}> = [
  { svgKey: 'trapezius', primarySlug: 'trapezius', matchSlugs: ['trapezius'] },
  { svgKey: 'deltoids', primarySlug: 'rear-delts', matchSlugs: ['rear-delts', 'side-delts'] },
  { svgKey: 'upper-back', primarySlug: 'lats', matchSlugs: ['lats', 'upper-back'] },
  { svgKey: 'triceps', primarySlug: 'triceps', matchSlugs: ['triceps'] },
  { svgKey: 'forearm', primarySlug: 'forearm', matchSlugs: ['forearm'] },
  { svgKey: 'lower-back', primarySlug: 'lower-back', matchSlugs: ['lower-back'] },
  { svgKey: 'gluteal', primarySlug: 'gluteal', matchSlugs: ['gluteal'] },
  { svgKey: 'adductors', primarySlug: 'adductors', matchSlugs: ['adductors'] },
  { svgKey: 'hamstring', primarySlug: 'hamstring', matchSlugs: ['hamstring'] },
  { svgKey: 'calves', primarySlug: 'calves', matchSlugs: ['calves'] },
];

let cachedPaths: BodyPathsData | null = null;
let pathsPromise: Promise<BodyPathsData | null> | null = null;

function loadBodyPaths(): Promise<BodyPathsData | null> {
  if (cachedPaths) return Promise.resolve(cachedPaths);
  if (!pathsPromise) {
    pathsPromise = fetch('/data/opengym-body-paths.json')
      .then((res) => (res.ok ? (res.json() as Promise<BodyPathsData>) : null))
      .then((data) => {
        if (data) cachedPaths = data;
        return data;
      })
      .catch(() => null);
  }
  return pathsPromise;
}

interface AnatomicalBodyMapProps {
  body?: 'male' | 'female';
  selected?: AnatomicalMuscleSlug[];
  load?: Partial<Record<AnatomicalMuscleSlug, number>>;
  onToggleMuscle?: (slug: AnatomicalMuscleSlug) => void;
  compact?: boolean;
  className?: string;
}

function getHeatFill(level: number, isSelected: boolean): string {
  if (isSelected) return 'fill-lime-400 dark:fill-lime-400';
  if (level >= 4) return 'fill-lime-500 dark:fill-lime-400';
  if (level === 3) return 'fill-cyan-500 dark:fill-cyan-400';
  if (level === 2) return 'fill-cyan-500/70 dark:fill-cyan-500/65';
  if (level === 1) return 'fill-cyan-500/35 dark:fill-cyan-500/35';
  return 'fill-slate-300/75 dark:fill-slate-700/80';
}

function computeLevels(
  load?: Partial<Record<AnatomicalMuscleSlug, number>>
): Partial<Record<AnatomicalMuscleSlug, number>> {
  if (!load) return {};
  const values = Object.values(load).filter((v): v is number => typeof v === 'number' && v > 0);
  if (values.length === 0) return {};
  const max = Math.max(...values);
  const out: Partial<Record<AnatomicalMuscleSlug, number>> = {};
  for (const [k, v] of Object.entries(load)) {
    if (!v || v <= 0) continue;
    const ratio = v / max;
    if (ratio >= 0.85) out[k as AnatomicalMuscleSlug] = 4;
    else if (ratio >= 0.55) out[k as AnatomicalMuscleSlug] = 3;
    else if (ratio >= 0.25) out[k as AnatomicalMuscleSlug] = 2;
    else out[k as AnatomicalMuscleSlug] = 1;
  }
  return out;
}

function BodySilhouetteSvg({
  view,
  regions,
  label,
  selectedSet,
  levels,
  onToggleMuscle,
  compact,
}: {
  view: BodyPathsView;
  regions: typeof FRONT_SVG_REGIONS;
  label: string;
  selectedSet: Set<AnatomicalMuscleSlug>;
  levels: Partial<Record<AnatomicalMuscleSlug, number>>;
  onToggleMuscle?: (slug: AnatomicalMuscleSlug) => void;
  compact?: boolean;
}) {
  return (
    <svg
      viewBox={view.vb}
      role={onToggleMuscle ? 'group' : 'img'}
      aria-label={label}
      className={
        compact
          ? 'h-16 w-auto shrink-0'
          : 'h-[250px] sm:h-[295px] w-auto shrink-0 select-none'
      }
    >
      {INERT_PARTS.map((part) =>
        (view.p[part] ?? []).map((d, idx) => (
          <path
            key={`${part}-${idx}`}
            d={d}
            className="fill-slate-300/50 dark:fill-slate-800/80 stroke-slate-400/35 dark:stroke-white/[0.08]"
            strokeWidth={compact ? 4 : 2.5}
          />
        ))
      )}
      {regions.map(({ svgKey, primarySlug, matchSlugs }) => {
        const paths = view.p[svgKey];
        if (!paths || paths.length === 0) return null;
        const isSel = matchSlugs.some((s) => selectedSet.has(s));
        const level = Math.max(0, ...matchSlugs.map((s) => levels[s] ?? 0));
        const fillClass = getHeatFill(level, isSel);
        const interactive = Boolean(onToggleMuscle);
        const regionLabel = ANATOMICAL_MUSCLE_LABELS[primarySlug];

        return paths.map((d, idx) => (
          <path
            key={`${svgKey}-${idx}`}
            d={d}
            onClick={interactive ? () => onToggleMuscle?.(primarySlug) : undefined}
            onKeyDown={
              interactive && idx === 0
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onToggleMuscle?.(primarySlug);
                    }
                  }
                : undefined
            }
            role={interactive && idx === 0 ? 'button' : undefined}
            tabIndex={interactive && idx === 0 ? 0 : undefined}
            aria-label={interactive && idx === 0 ? regionLabel : undefined}
            aria-pressed={interactive && idx === 0 ? isSel : undefined}
            strokeWidth={isSel ? (compact ? 7 : 5) : compact ? 3.5 : 2}
            className={`${fillClass} transition-colors duration-150 ${
              isSel
                ? 'stroke-slate-900 dark:stroke-white'
                : 'stroke-slate-500/40 dark:stroke-slate-950/80'
            } ${
              interactive
                ? 'cursor-pointer hover:fill-cyan-400 dark:hover:fill-cyan-400 focus:outline-none'
                : ''
            }`}
          >
            <title>{regionLabel}</title>
          </path>
        ));
      })}
    </svg>
  );
}

export function AnatomicalBodyMap({
  body = 'male',
  selected = [],
  load,
  onToggleMuscle,
  compact = false,
  className = '',
}: AnatomicalBodyMapProps) {
  const [paths, setPaths] = useState<BodyPathsData | null>(cachedPaths);

  useEffect(() => {
    if (paths) return;
    let cancelled = false;
    loadBodyPaths().then((data) => {
      if (!cancelled && data) setPaths(data);
    });
    return () => {
      cancelled = true;
    };
  }, [paths]);

  const selectedSet = new Set<AnatomicalMuscleSlug>(selected);
  const levels = computeLevels(load);
  const model = paths ? paths[body] ?? paths.male : null;

  if (!model) {
    return (
      <div
        className={`flex items-center justify-center ${
          compact ? 'h-16 w-20' : 'h-[260px] w-full'
        } ${className}`}
        aria-hidden="true"
      >
        <div className="w-7 h-7 rounded-full border-2 border-cyan-500/30 border-t-cyan-500 animate-spin" />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center ${
        compact ? 'gap-2' : 'gap-6 sm:gap-10'
      } ${className}`}
    >
      <BodySilhouetteSvg
        view={model.front}
        regions={FRONT_SVG_REGIONS}
        label="Vista frontal del mapa muscular"
        selectedSet={selectedSet}
        levels={levels}
        onToggleMuscle={onToggleMuscle}
        compact={compact}
      />
      <BodySilhouetteSvg
        view={model.back}
        regions={BACK_SVG_REGIONS}
        label="Vista posterior del mapa muscular"
        selectedSet={selectedSet}
        levels={levels}
        onToggleMuscle={onToggleMuscle}
        compact={compact}
      />
    </div>
  );
}
