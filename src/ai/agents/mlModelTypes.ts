export interface LinearModelWeights {
  name: string;
  task: 'ridge-value' | 'logistic-winprob';
  featureKeys: string[];
  means: number[];
  stds: number[];
  weights: number[];
  bias: number;
  metrics: {
    trainSize: number;
    valSize: number;
    r2?: number;
    mse?: number;
    mae?: number;
    accuracy?: number;
    logLoss?: number;
    brierScore?: number;
  };
}

export interface TrainedModelBundle {
  generatedAt: string;
  totalGames: number;
  totalStates: number;
  ridge: LinearModelWeights;
  logistic: LinearModelWeights;
  learningCurve: Array<{
    samples: number;
    ridgeTrainR2: number;
    ridgeValR2: number;
    ridgeValMse: number;
    logisticValAcc: number;
  }>;
  calibration: Array<{
    bin: string;
    predicted: number;
    actual: number;
    count: number;
  }>;
  featureImportance: Array<{
    key: string;
    label: string;
    ridgeWeight: number;
    logisticWeight: number;
  }>;
}

export function predictLinear(model: LinearModelWeights, features: number[]): number {
  let z = model.bias;
  for (let i = 0; i < features.length; i++) {
    const std = model.stds[i] > 1e-8 ? model.stds[i] : 1;
    const x = (features[i] - model.means[i]) / std;
    z += model.weights[i] * x;
  }
  return z;
}

export function predictSigmoid(model: LinearModelWeights, features: number[]): number {
  const z = predictLinear(model, features);
  if (z > 30) return 1;
  if (z < -30) return 0;
  return 1 / (1 + Math.exp(-z));
}
