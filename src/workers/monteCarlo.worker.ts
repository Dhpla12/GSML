import { runMonteCarloBatch } from "../physics/monteCarlo";
import type { MonteCarloRequest, MonteCarloResult } from "../physics/types";

export interface MonteCarloWorkerMessage {
  type: "run";
  payload: MonteCarloRequest;
}

self.onmessage = (event: MessageEvent<MonteCarloWorkerMessage>) => {
  if (event.data.type !== "run") return;
  const request = event.data.payload;
  const chunkSize = request.runs >= 100_000 ? 10_000 : request.runs >= 10_000 ? 2_500 : request.runs;
  if (request.runs <= chunkSize) {
    const result = runMonteCarloBatch(request);
    self.postMessage({ type: "complete", result });
    return;
  }

  let completed = 0;
  const partials: MonteCarloResult[] = [];
  while (completed < request.runs) {
    const runs = Math.min(chunkSize, request.runs - completed);
    partials.push(runMonteCarloBatch({ ...request, runs, seed: request.seed + completed }));
    completed += runs;
    self.postMessage({ type: "progress", completed, total: request.runs });
  }

  const weighted = (key: "meanEnergyChange" | "meanDeltaV") =>
    partials.reduce((sum, result) => sum + result[key] * result.runs, 0) / request.runs;
  const result = {
    runs: request.runs,
    meanEnergyChange: weighted("meanEnergyChange"),
    stdEnergyChange: Math.sqrt(partials.reduce((sum, part) => sum + part.stdEnergyChange ** 2 * part.runs, 0) / request.runs),
    meanDeltaV: weighted("meanDeltaV"),
    stdDeltaV: Math.sqrt(partials.reduce((sum, part) => sum + part.stdDeltaV ** 2 * part.runs, 0) / request.runs),
    successProbability: partials.reduce((sum, part) => sum + part.successProbability * part.runs, 0) / request.runs,
    confidenceInterval95: [
      Math.min(...partials.map((part) => part.confidenceInterval95[0])),
      Math.max(...partials.map((part) => part.confidenceInterval95[1]))
    ] as [number, number],
    histogram: partials[0]?.histogram ?? [],
    sensitivities: partials[0]?.sensitivities ?? [],
    bestCase: partials.reduce((best, part) => (part.bestCase.energyChange > (best.energyChange ?? -Infinity) ? part.bestCase : best), partials[0]?.bestCase ?? {}),
    worstCase: partials.reduce((worst, part) => (part.worstCase.energyChange < (worst.energyChange ?? Infinity) ? part.worstCase : worst), partials[0]?.worstCase ?? {})
  };
  self.postMessage({ type: "complete", result });
};
