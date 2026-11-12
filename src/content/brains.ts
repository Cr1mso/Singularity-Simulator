// The AI players' brains, tuned by self-play (scripts/train-bots.ts writes this file). Easy, medium and hard are
// brains from early, middle and late in that training: later brains have beaten more of the earlier ones.
import type { Brain } from "../engine/bot";

export type BrainLevel = "easy" | "medium" | "hard";

export const BRAIN_LEVELS: BrainLevel[] = ["easy", "medium", "hard"];

export const BRAINS: Record<BrainLevel, Brain> = {
  easy: { reserveMonths: 18, gpuShare: 0.5, mix: { ml: 1, training: 1, data: 1, alignment: 1, pr: 0.3, fundraising: 0.2, security: 0.1 }, trainDays: 120, dataBuy: 0.3, releaseMargin: 0.2, postTrain: 0.5, focus: 0.5, aiResearch: 0.3, marketing: 0.3, safety: 0.5, thinkEvery: 10 },
  medium: { reserveMonths: 14, gpuShare: 0.55, mix: { ml: 1.2, training: 1, data: 0.8, alignment: 0.6, pr: 0.3, fundraising: 0.2, security: 0.1 }, trainDays: 90, dataBuy: 0.5, releaseMargin: 0.1, postTrain: 0.8, focus: 0.6, aiResearch: 0.5, marketing: 0.4, safety: 0.6, thinkEvery: 5 },
  hard: { reserveMonths: 12, gpuShare: 0.6, mix: { ml: 1.4, training: 1, data: 0.8, alignment: 0.6, pr: 0.3, fundraising: 0.2, security: 0.1 }, trainDays: 75, dataBuy: 0.6, releaseMargin: 0.05, postTrain: 0.9, focus: 0.65, aiResearch: 0.6, marketing: 0.5, safety: 0.7, thinkEvery: 2 },
};
