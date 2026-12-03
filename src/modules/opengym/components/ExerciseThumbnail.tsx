import { useState } from 'react';
import { Dumbbell, Pause, Play } from 'lucide-react';
import { getExerciseClipUrl, getExerciseStillUrl } from '../data/laddersData';

interface ExerciseThumbnailProps {
  exerciseId: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function ExerciseThumbnail({
  exerciseId,
  name,
  size = 'md',
  className = '',
}: ExerciseThumbnailProps) {
  const [failed, setFailed] = useState(false);
  const stillUrl = getExerciseStillUrl(exerciseId);

  const dims =
    size === 'sm'
      ? 'w-11 h-11 rounded-xl'
      : size === 'lg'
      ? 'w-16 h-16 rounded-2xl'
      : 'w-14 h-14 rounded-xl';

  if (!stillUrl || failed) {
    return (
      <div
        className={`${dims} bg-slate-200/80 dark:bg-white/[0.06] border border-slate-300/60 dark:border-white/10 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 ${className}`}
      >
        <Dumbbell className={size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} />
      </div>
    );
  }

  return (
    <div
      className={`${dims} bg-white border border-slate-200/90 dark:border-white/15 overflow-hidden flex items-center justify-center shrink-0 shadow-sm ${className}`}
    >
      <img
        src={stillUrl}
        alt={name}
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain p-0.5"
      />
    </div>
  );
}

interface ExerciseAnimationPlayerProps {
  exerciseId: string;
  name: string;
}

export function ExerciseAnimationPlayer({
  exerciseId,
  name,
}: ExerciseAnimationPlayerProps) {
  const stillUrl = getExerciseStillUrl(exerciseId);
  const clipUrl = getExerciseClipUrl(exerciseId);
  const [videoFailed, setVideoFailed] = useState(false);
  const [stillFailed, setStillFailed] = useState(false);
  const [paused, setPaused] = useState(false);

  if (!clipUrl || (videoFailed && (!stillUrl || stillFailed))) {
    return (
      <div className="w-full h-48 rounded-2xl bg-slate-100/80 dark:bg-black/40 border border-slate-200/80 dark:border-white/[0.08] flex flex-col items-center justify-center gap-2 text-slate-400">
        <Dumbbell className="w-8 h-8 text-cyan-500/60" />
        <span className="text-xs">Vista animada no disponible para ejercicio personalizado</span>
      </div>
    );
  }

  if (videoFailed && stillUrl) {
    return (
      <div className="w-full h-52 rounded-2xl bg-white border border-slate-200/80 dark:border-white/15 overflow-hidden flex items-center justify-center p-2">
        <img
          src={stillUrl}
          alt={name}
          onError={() => setStillFailed(true)}
          className="max-h-full max-w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div className="relative w-full h-52 sm:h-56 rounded-2xl bg-white border border-slate-200/80 dark:border-white/15 overflow-hidden flex items-center justify-center shadow-inner">
      <video
        key={clipUrl}
        src={clipUrl}
        poster={stillUrl ?? undefined}
        autoPlay={!paused}
        loop
        muted
        playsInline
        ref={(el) => {
          if (!el) return;
          if (paused) el.pause();
          else el.play().catch(() => {});
        }}
        onError={() => setVideoFailed(true)}
        className="w-full h-full object-contain p-1"
      />
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? 'Reproducir animación' : 'Pausar animación'}
        className="absolute bottom-2.5 right-2.5 px-2.5 py-1.5 rounded-xl bg-slate-900/75 hover:bg-slate-900/90 text-white text-[11px] font-semibold backdrop-blur-md inline-flex items-center gap-1 cursor-pointer transition-colors"
      >
        {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
        {paused ? 'Reproducir' : 'Pausar'}
      </button>
      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-slate-900/70 text-white text-[10px] font-semibold backdrop-blur-md">
        Animación openGym
      </span>
    </div>
  );
}
