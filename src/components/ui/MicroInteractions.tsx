import React, { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Copy, Plus, Send } from 'lucide-react';

/**
 * 1. AnimatedCount: Smooth micro-pop whenever a numeric badge or quantity changes.
 */
export const AnimatedCount: React.FC<{
  value: number | string;
  className?: string;
}> = ({ value, className = '' }) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <span className={`tabular-nums ${className}`}>{value}</span>;
  }

  return (
    <span className={`inline-flex items-center justify-center overflow-hidden tabular-nums ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={String(value)}
          initial={{ y: -8, opacity: 0, scale: 0.85 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 8, opacity: 0, scale: 0.85 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

/**
 * 2. AddBurstButton: Tactile add-to-cart button with expanding burst ring & brief confirmation morph.
 */
interface AddBurstButtonProps {
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  label: string;
  addedLabel?: string;
  className?: string;
  title?: string;
  disabled?: boolean;
  iconOnly?: boolean;
}

export const AddBurstButton: React.FC<AddBurstButtonProps> = ({
  onClick,
  label,
  addedLabel = 'تمت الإضافة',
  className = '',
  title,
  disabled = false,
  iconOnly = false,
}) => {
  const prefersReduced = useReducedMotion();
  const [burstKey, setBurstKey] = useState(0);
  const [justAdded, setJustAdded] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handlePress = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    onClick(e);
    setBurstKey((k) => k + 1);
    setJustAdded(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setJustAdded(false), 750);
  };

  return (
    <motion.button
      type="button"
      disabled={disabled}
      title={title || label}
      onClick={handlePress}
      whileTap={prefersReduced ? undefined : { scale: 0.93 }}
      transition={{ type: 'spring', stiffness: 520, damping: 28 }}
      className={`relative overflow-visible select-none ${className}`}
    >
      {!prefersReduced && burstKey > 0 && (
        <motion.span
          key={burstKey}
          initial={{ scale: 0.85, opacity: 0.65 }}
          animate={{ scale: 1.45, opacity: 0 }}
          transition={{ duration: 0.42, ease: 'easeOut' }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-inherit border-2 border-amber-400"
          style={{ borderRadius: 'inherit' }}
        />
      )}

      <span className="relative z-10 inline-flex items-center justify-center gap-1 whitespace-nowrap">
        <AnimatePresence mode="wait" initial={false}>
          {justAdded ? (
            <motion.span
              key="added"
              initial={prefersReduced ? false : { scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={prefersReduced ? undefined : { scale: 0.7, opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="inline-flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5 stroke-[3] shrink-0" />
              {!iconOnly && <span>{addedLabel}</span>}
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              initial={prefersReduced ? false : { scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={prefersReduced ? undefined : { scale: 0.85, opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              {!iconOnly && <span>{label}</span>}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </motion.button>
  );
};

/**
 * 3. PaperPlaneSendButton: Smooth send-flight micro-interaction for checkout & WhatsApp CTAs.
 */
interface PaperPlaneSendButtonProps {
  onClick: () => void;
  label: string;
  sentLabel?: string;
  icon?: React.ReactNode;
  className?: string;
  disabled?: boolean;
}

export const PaperPlaneSendButton: React.FC<PaperPlaneSendButtonProps> = ({
  onClick,
  label,
  sentLabel = 'تم الإرسال...',
  icon,
  className = '',
  disabled = false,
}) => {
  const prefersReduced = useReducedMotion();
  const [launched, setLaunched] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = () => {
    if (disabled) return;
    setLaunched(true);
    onClick();
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setLaunched(false), 1100);
  };

  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={handleClick}
      whileTap={prefersReduced ? undefined : { scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 450, damping: 28 }}
      className={`relative overflow-hidden ${className}`}
    >
      <span className="relative z-10 inline-flex items-center justify-center gap-2 whitespace-nowrap">
        <motion.span
          animate={
            launched && !prefersReduced
              ? { x: [0, 14, -4, 0], y: [0, -10, 2, 0], scale: [1, 1.15, 0.95, 1] }
              : { x: 0, y: 0, scale: 1 }
          }
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="inline-flex items-center justify-center shrink-0"
        >
          {icon || <Send className="w-4 h-4" />}
        </motion.span>
        <span>{launched ? sentLabel : label}</span>
      </span>
    </motion.button>
  );
};

/**
 * 4. CopyMomentButton: Morphing Copy -> Check micro-interaction for links & codes.
 */
interface CopyMomentButtonProps {
  copied: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  label?: string;
  copiedLabel?: string;
  className?: string;
  title?: string;
}

export const CopyMomentButton: React.FC<CopyMomentButtonProps> = ({
  copied,
  onClick,
  label = 'نسخ الرابط',
  copiedLabel = 'تم النسخ',
  className = '',
  title = 'نسخ للحافظة',
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={onClick}
      title={title}
      whileTap={prefersReduced ? undefined : { scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 500, damping: 26 }}
      className={`relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-200 cursor-pointer ${
        copied
          ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
          : 'bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 border-slate-200'
      } ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span
            key="check"
            initial={prefersReduced ? false : { scale: 0.5, rotate: -20, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            exit={prefersReduced ? undefined : { scale: 0.5, opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5 text-white stroke-[2.8] shrink-0" />
            <span>{copiedLabel}</span>
          </motion.span>
        ) : (
          <motion.span
            key="copy"
            initial={prefersReduced ? false : { scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={prefersReduced ? undefined : { scale: 0.8, opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="inline-flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5 text-slate-600 shrink-0" />
            <span>{label}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
};

/**
 * 5. BloomSwitch: Tactile spring toggle with clear accessible label & status text.
 */
interface BloomSwitchProps {
  checked: boolean;
  onChange: () => void;
  activeLabel: string;
  inactiveLabel: string;
  ariaLabel?: string;
  compact?: boolean;
  tone?: 'emerald' | 'amber';
}

export const BloomSwitch: React.FC<BloomSwitchProps> = ({
  checked,
  onChange,
  activeLabel,
  inactiveLabel,
  ariaLabel,
  compact = false,
  tone = 'emerald',
}) => {
  const prefersReduced = useReducedMotion();
  const activeWrapper =
    tone === 'amber'
      ? 'bg-amber-50/90 border-amber-200 text-amber-900 hover:bg-amber-100/80'
      : 'bg-emerald-50/90 border-emerald-200 text-emerald-800 hover:bg-emerald-100/80';
  const activeTrack = tone === 'amber' ? 'bg-amber-500' : 'bg-emerald-600';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel || (checked ? activeLabel : inactiveLabel)}
      onClick={onChange}
      className={`group inline-flex items-center gap-2.5 rounded-xl border transition-colors duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
        compact ? 'px-2.5 py-1.5 min-h-[36px]' : 'px-3 py-2 min-h-[42px]'
      } ${
        checked
          ? activeWrapper
          : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200/70'
      }`}
    >
      <span
        dir="ltr"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
          checked ? activeTrack : 'bg-slate-400'
        }`}
      >
        <motion.span
          layout={!prefersReduced}
          transition={{ type: 'spring', stiffness: 550, damping: 32 }}
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
      <span className="text-[11px] font-bold whitespace-nowrap">
        {checked ? activeLabel : inactiveLabel}
      </span>
    </button>
  );
};

/**
 * 6. HoldToConfirmButton: Press-and-hold guard for critical or destructive actions.
 */
interface HoldToConfirmButtonProps {
  onConfirm: () => void;
  label: string;
  holdingLabel?: string;
  durationMs?: number;
  className?: string;
  icon?: React.ReactNode;
}

export const HoldToConfirmButton: React.FC<HoldToConfirmButtonProps> = ({
  onConfirm,
  label,
  holdingLabel = 'استمر بالضغط للتأكيد...',
  durationMs = 650,
  className = '',
  icon,
}) => {
  const prefersReduced = useReducedMotion();
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const completedRef = useRef(false);

  const stopHold = () => {
    setHolding(false);
    setProgress(0);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => () => stopHold(), []);

  const startHold = () => {
    if (prefersReduced) {
      onConfirm();
      return;
    }
    completedRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(1, elapsed / durationMs);
      setProgress(pct);
      if (pct >= 1) {
        completedRef.current = true;
        stopHold();
        onConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <button
      type="button"
      onPointerDown={startHold}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      onPointerCancel={stopHold}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !holding) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          stopHold();
        }
      }}
      className={`relative overflow-hidden select-none cursor-pointer ${className}`}
      title={holdingLabel}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 bg-white/25 transition-none"
        style={{ width: `${Math.round(progress * 100)}%` }}
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
        {icon}
        <span>{holding ? holdingLabel : label}</span>
      </span>
    </button>
  );
};

/**
 * 7. LiveStepTrack: High-contrast 4-stage live order tracker with spring stage indicators.
 */
interface LiveStepTrackProps {
  orderId: string | number;
  status?: string;
  isRtl?: boolean;
}

export const LiveStepTrack: React.FC<LiveStepTrackProps> = ({
  orderId,
  status,
  isRtl = true,
}) => {
  const prefersReduced = useReducedMotion();

  let currentStep = 1;
  if (status === 'delivered' || status === 'served') {
    currentStep = 4;
  } else if (status === 'ready') {
    currentStep = 3;
  } else if (status === 'preparing') {
    currentStep = 2;
  }

  const steps = [
    { num: 1, label: 'تم الاستلام', icon: '⏳' },
    { num: 2, label: 'قيد التحضير', icon: '🍳' },
    { num: 3, label: 'جاهز ويصلك', icon: '🔔' },
    { num: 4, label: 'بالهناء والشفاء', icon: '✅' },
  ];

  const progressRatio = Math.min(1, Math.max(0, (currentStep - 1) / 3));

  return (
    <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3.5">
      <div className="flex justify-between items-center text-xs gap-2">
        <div className="flex items-center gap-2 text-slate-900 font-extrabold">
          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
            {!prefersReduced && currentStep < 4 && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            )}
            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${currentStep === 4 ? 'bg-emerald-600' : 'bg-emerald-500'}`} />
          </span>
          <span>متابعة حالة الطلب المباشرة</span>
        </div>
        <span className="font-mono text-slate-600 text-[11px] font-bold tabular-nums">
          #{orderId}
        </span>
      </div>

      <div className="relative flex items-start justify-between px-2 pt-1">
        {/* Track background */}
        <div className="absolute top-5 left-6 right-6 h-1 rounded-full bg-slate-200 -translate-y-1/2 z-0" />
        {/* Animated active track */}
        <div
          className={`absolute top-5 ${isRtl ? 'right-6' : 'left-6'} h-1 rounded-full bg-gradient-to-l from-amber-500 to-emerald-500 -translate-y-1/2 z-0 transition-all duration-500 ease-out`}
          style={{ width: `calc((100% - 3rem) * ${progressRatio})` }}
        />

        {steps.map((s) => {
          const isDone = currentStep > s.num;
          const isCurrent = currentStep === s.num;

          return (
            <div key={s.num} className="relative z-10 flex flex-col items-center flex-1">
              <motion.div
                initial={false}
                animate={
                  prefersReduced
                    ? undefined
                    : isCurrent
                    ? { scale: 1.1 }
                    : { scale: 1 }
                }
                transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black transition-colors ${
                  isCurrent
                    ? 'bg-amber-500 text-slate-950 ring-4 ring-amber-400/35 shadow-md'
                    : isDone
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-slate-500 border-2 border-slate-200'
                }`}
              >
                {s.icon}
              </motion.div>
              <span
                className={`text-[10px] sm:text-[11px] mt-1.5 font-bold text-center leading-tight ${
                  isCurrent
                    ? 'text-amber-700 font-black'
                    : isDone
                    ? 'text-emerald-700'
                    : 'text-slate-500'
                }`}
              >
                {s.label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="text-center py-2 px-3 rounded-xl bg-slate-900 text-amber-200 border border-slate-800 text-[11px] font-bold">
        {currentStep === 1 && '⏳ تم تأكيد استلام طلبك، يتم توجيهه للشيف المسؤول...'}
        {currentStep === 2 && '🍳 أطباقك اللذيذة قيد التحضير والطهي حالياً في المطبخ...'}
        {currentStep === 3 && '🔔 الطلب جاهز تماماً وساخن! النادل في طريقه إلى طاولتك الآن.'}
        {currentStep === 4 && '✨ نرجو لك وجبة شهية! يسعدنا تقييمك للخدمة.'}
      </div>
    </div>
  );
};
