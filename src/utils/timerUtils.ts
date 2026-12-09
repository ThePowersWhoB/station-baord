import { CardItem } from '../types';

export const parseTimeToMinutes = (t?: string): number => {
  if (!t || !t.includes(':')) return -1;
  const [h, m] = t.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return -1;
  return h * 60 + m;
};

export const formatMinutesToTime = (mins: number): string => {
  const clamped = Math.max(0, Math.min(1439, mins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

export const formatSecondsToMMSS = (totalSeconds: number): string => {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export interface CardBurstInfo {
  totalDurationMins: number;
  totalBursts: number;
  currentBurstIndex: number;
  sessionDurationMins: number;
  durationFormatted: string;
}

export const calculateCardBurstInfo = (card: CardItem): CardBurstInfo => {
  const startMins = parseTimeToMinutes(card.startTime);
  const endMins = parseTimeToMinutes(card.endTime);
  const hasValidTimes = startMins >= 0 && endMins > startMins;

  // Derive duration in minutes: prefer timeline slot, fallback to estimated bursts
  let totalDurationMins = hasValidTimes 
    ? (endMins - startMins) 
    : Math.round((card.bursts || 1) * 45);

  if (totalDurationMins < 15) {
    totalDurationMins = 15;
  }

  // Each burst is up to 45 minutes
  const totalBursts = Math.max(1, Math.ceil(totalDurationMins / 45));

  // Determine current burst index based on burstsSpent
  const spentBursts = Math.floor(card.burstsSpent || 0);
  const currentBurstIndex = Math.min(totalBursts, spentBursts + 1);

  // Remaining minutes for this burst session
  const priorCompletedMins = (currentBurstIndex - 1) * 45;
  const remainingTotalMins = Math.max(15, totalDurationMins - priorCompletedMins);
  const sessionDurationMins = Math.min(45, remainingTotalMins);

  const durationFormatted = totalDurationMins >= 60
    ? `${Math.floor(totalDurationMins / 60)}h${totalDurationMins % 60 ? ` ${totalDurationMins % 60}m` : ''}`
    : `${totalDurationMins}m`;

  return {
    totalDurationMins,
    totalBursts,
    currentBurstIndex,
    sessionDurationMins,
    durationFormatted,
  };
};
