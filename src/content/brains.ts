// The AI players' brains, tuned by self-play (scripts/train-bots.ts writes this file). Easy, medium and hard are
// brains from early, middle and late in that training: later brains have beaten more of the earlier ones.
// Then checked in test games: here the middle brain won most (it takes more risk with its AGIs) and is hard, and
// the late one, careful to a fault, is medium.
// Last trained: 10 generations of 16 brains, 4 labs a game.
import type { Brain } from "../engine/bot";

export type BrainLevel = "easy" | "medium" | "hard";

export const BRAIN_LEVELS: BrainLevel[] = ["easy", "medium", "hard"];

export const BRAINS: Record<BrainLevel, Brain> = {
  "easy": {
    "reserveMonths": 11.368,
    "gpuShare": 0.497,
    "mix": {
      "ml": 1.338,
      "training": 0.528,
      "data": 0.492,
      "alignment": 0.309,
      "pr": 0.726,
      "fundraising": 0.2,
      "security": 0.245
    },
    "trainDays": 70.597,
    "dataBuy": 0.358,
    "releaseMargin": 0.252,
    "postTrain": 0.47,
    "focus": 0.37,
    "aiResearch": 0.472,
    "marketing": 0.631,
    "safety": 0.702,
    "thinkEvery": 1.032
  },
  "hard": {
    "reserveMonths": 8.457,
    "gpuShare": 0.525,
    "trainDays": 48.393,
    "dataBuy": 0.456,
    "releaseMargin": 0.109,
    "postTrain": 0.71,
    "focus": 0.578,
    "aiResearch": 0.416,
    "marketing": 0.374,
    "safety": 0.814,
    "thinkEvery": 1.032,
    "mix": {
      "ml": 1.107,
      "training": 0.528,
      "data": 0.572,
      "alignment": 0.309,
      "pr": 0.485,
      "fundraising": 0.045,
      "security": 0.463
    }
  },
  "medium": {
    "reserveMonths": 8.654,
    "gpuShare": 0.392,
    "trainDays": 99.019,
    "dataBuy": 0.654,
    "releaseMargin": 0.134,
    "postTrain": 0.71,
    "focus": 0.491,
    "aiResearch": 0.393,
    "marketing": 0.374,
    "safety": 0.943,
    "thinkEvery": 1.032,
    "mix": {
      "ml": 1.562,
      "training": 0.355,
      "data": 0.572,
      "alignment": 0.507,
      "pr": 1.154,
      "fundraising": 0.343,
      "security": 0.463
    }
  }
};
