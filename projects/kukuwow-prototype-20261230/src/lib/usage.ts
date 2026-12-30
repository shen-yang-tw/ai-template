// usage.ts — Stage 5 AI 花費估算、上限警告與停止送出純函式
import { KEYS, readJSON, writeJSON } from './storage.ts';

export interface UsageEntry {
  ts: number;
  model: string;
  inputTokens: number;
  outputTokens: number;
  usd: number;
}

export interface UsageState {
  entries: UsageEntry[];
  limitUsd: number;
}

export const DEFAULT_LIMIT_USD = 5;

export const PRICE_TABLE: Record<string, { inPerM: number; outPerM: number }> = {
  'openrouter/auto': { inPerM: 1.0, outPerM: 3.0 },
  'nvidia/nemotron-3-ultra-550b-a55b:free': { inPerM: 0, outPerM: 0 },
  default: { inPerM: 0.5, outPerM: 1.5 },
};

function toNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const price = PRICE_TABLE[model] ?? PRICE_TABLE.default;
  const inTokens = toNonNegative(inputTokens);
  const outTokens = toNonNegative(outputTokens);
  return (inTokens / 1_000_000) * price.inPerM + (outTokens / 1_000_000) * price.outPerM;
}

function isValidEntry(value: unknown): value is UsageEntry {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.ts === 'number' &&
    Number.isFinite(v.ts) &&
    typeof v.model === 'string' &&
    typeof v.inputTokens === 'number' &&
    Number.isFinite(v.inputTokens) &&
    typeof v.outputTokens === 'number' &&
    Number.isFinite(v.outputTokens) &&
    typeof v.usd === 'number' &&
    Number.isFinite(v.usd)
  );
}

export function loadUsage(): UsageState {
  const raw = readJSON<unknown>(KEYS.usage, null);
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { entries: [], limitUsd: DEFAULT_LIMIT_USD };
  }
  const obj = raw as Record<string, unknown>;
  const entries = Array.isArray(obj.entries) ? obj.entries.filter(isValidEntry) : [];
  const limitUsd =
    typeof obj.limitUsd === 'number' && Number.isFinite(obj.limitUsd) && obj.limitUsd >= 0
      ? obj.limitUsd
      : DEFAULT_LIMIT_USD;
  return { entries, limitUsd };
}

export function saveUsage(state: UsageState): void {
  writeJSON(KEYS.usage, state);
}

export function recordUsage(
  model: string,
  inputTokens: number,
  outputTokens: number,
  nowMs?: number,
): UsageState {
  const state = loadUsage();
  const ts = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
  const entry: UsageEntry = {
    ts,
    model,
    inputTokens: toNonNegative(inputTokens),
    outputTokens: toNonNegative(outputTokens),
    usd: estimateCostUsd(model, inputTokens, outputTokens),
  };
  const entries = [...state.entries, entry].slice(-200);
  const next: UsageState = { entries, limitUsd: state.limitUsd };
  saveUsage(next);
  return next;
}

export function totalSpent(state: UsageState): number {
  return state.entries.reduce(
    (sum, e) => sum + (Number.isFinite(e.usd) ? e.usd : 0),
    0,
  );
}

export function usageRatio(state: UsageState): number {
  if (!Number.isFinite(state.limitUsd) || state.limitUsd <= 0) return 1;
  return totalSpent(state) / state.limitUsd;
}

export function shouldWarn(ratio: number): boolean {
  return Number.isFinite(ratio) && ratio >= 0.8;
}

export function shouldBlock(ratio: number): boolean {
  return Number.isFinite(ratio) && ratio >= 1;
}

export function formatUsd(n: number): string {
  const value = Number.isFinite(n) ? n : 0;
  return `US$${value.toFixed(2)}`;
}
