import { estimateModelCredits } from './model-catalog';
import { pollMediaTask, submitMediaTask } from './media-engine';

export type NanoBananaModel = string;

export function estimateVisualCredits(
  model: string,
  resolution = '2K',
  durationSec?: number
): number {
  return estimateModelCredits(model, resolution, durationSec);
}

export const submitNanoBananaTask = submitMediaTask;
export const pollNanoBananaTask = pollMediaTask;
