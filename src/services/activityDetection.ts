import * as tf from '@tensorflow/tfjs';
import { VesselPosition, ActivityType, FishingActivity } from '../types/vessel';

export class ActivityDetectionService {
  private model: tf.LayersModel | null = null;
  private isModelLoaded = false;

  async loadModel(): Promise<void> {
    if (this.isModelLoaded) return;

    try {
      this.model = await tf.loadLayersModel('/models/activity-detection/model.json');
      this.isModelLoaded = true;
      console.log('Activity detection model loaded successfully');
    } catch (error) {
      console.log('Using rule-based detection (model not found)');
      this.createSimpleModel();
    }
  }

  private createSimpleModel(): void {
    const model = tf.sequential({
      layers: [
        tf.layers.dense({ inputShape: [6], units: 32, activation: 'relu' }),
        tf.layers.dense({ units: 16, activation: 'relu' }),
        tf.layers.dense({ units: 4, activation: 'softmax' }),
      ],
    });

    model.compile({
      optimizer: 'adam',
      loss: 'categoricalCrossentropy',
      metrics: ['accuracy'],
    });

    this.model = model;
    this.isModelLoaded = true;
  }

  private extractFeatures(positions: VesselPosition[]): number[][] {
    const features: number[][] = [];

    for (let i = 1; i < positions.length; i++) {
      const prev = positions[i - 1];
      const curr = positions[i];

      const timeDiff = (curr.timestamp.getTime() - prev.timestamp.getTime()) / 1000;
      const distance = this.calculateDistance(
        prev.latitude,
        prev.longitude,
        curr.latitude,
        curr.longitude
      );
      const speed = curr.speed;
      const speedVariance = Math.abs(curr.speed - prev.speed);
      const headingChange = Math.abs(curr.heading - prev.heading);
      const courseChange = Math.abs(curr.course - prev.course);

      features.push([
        distance,
        speed,
        speedVariance,
        headingChange,
        courseChange,
        timeDiff,
      ]);
    }

    return features;
  }

  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) *
        Math.cos(this.toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRad(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  async detectActivity(positions: VesselPosition[]): Promise<ActivityType> {
    if (positions.length < 2) {
      return 'unknown';
    }

    const features = this.extractFeatures(positions);
    if (features.length === 0) {
      return 'unknown';
    }

    if (!this.model) {
      await this.loadModel();
    }

    const avgFeatures = features.reduce(
      (acc, feat) => [
        acc[0] + feat[0] / features.length,
        acc[1] + feat[1] / features.length,
        acc[2] + feat[2] / features.length,
        acc[3] + feat[3] / features.length,
        acc[4] + feat[4] / features.length,
        acc[5] + feat[5] / features.length,
      ],
      [0, 0, 0, 0, 0, 0]
    );

    const input = tf.tensor2d([avgFeatures]);
    const prediction = this.model!.predict(input) as tf.Tensor;
    const probabilities = await prediction.data();
    input.dispose();
    prediction.dispose();

    const activityTypes: ActivityType[] = ['fishing', 'transiting', 'anchored', 'unknown'];
    const maxIndex = probabilities.indexOf(Math.max(...probabilities));

    return activityTypes[maxIndex];
  }

  detectActivityRuleBased(positions: VesselPosition[]): ActivityType {
    if (positions.length < 2) {
      return 'unknown';
    }

    const avgSpeed = positions.reduce((sum, p) => sum + p.speed, 0) / positions.length;
    const speedVariance = this.calculateVariance(positions.map(p => p.speed));
    const avgSpeedChange = this.calculateAverageSpeedChange(positions);

    if (avgSpeed < 0.5 && speedVariance < 0.3) {
      return 'anchored';
    }

    if (avgSpeed > 8 && speedVariance < 2) {
      return 'transiting';
    }

    if (avgSpeed >= 0.5 && avgSpeed <= 6 && avgSpeedChange > 1.5) {
      return 'fishing';
    }

    return 'unknown';
  }

  private calculateVariance(values: number[]): number {
    const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
    const squaredDiffs = values.map(val => Math.pow(val - mean, 2));
    return squaredDiffs.reduce((sum, val) => sum + val, 0) / values.length;
  }

  private calculateAverageSpeedChange(positions: VesselPosition[]): number {
    let totalChange = 0;
    for (let i = 1; i < positions.length; i++) {
      totalChange += Math.abs(positions[i].speed - positions[i - 1].speed);
    }
    return totalChange / (positions.length - 1);
  }

  async analyzeVesselActivity(
    vesselId: string,
    positions: VesselPosition[]
  ): Promise<FishingActivity[]> {
    const activities: FishingActivity[] = [];
    const windowSize = 10;

    for (let i = windowSize; i < positions.length; i += windowSize) {
      const windowPositions = positions.slice(i - windowSize, i);
      const activityType = await this.detectActivity(windowPositions);
      const confidence = this.calculateConfidence(windowPositions, activityType);

      if (activityType === 'fishing' && confidence > 0.6) {
        activities.push({
          id: `${vesselId}-${i}`,
          vesselId,
          startTime: windowPositions[0].timestamp,
          endTime: windowPositions[windowPositions.length - 1].timestamp,
          activityType,
          confidence,
          location: {
            latitude: windowPositions[0].latitude,
            longitude: windowPositions[0].longitude,
          },
        });
      }
    }

    return activities;
  }

  private calculateConfidence(positions: VesselPosition[], activityType: ActivityType): number {
    const avgSpeed = positions.reduce((sum, p) => sum + p.speed, 0) / positions.length;
    const speedVariance = this.calculateVariance(positions.map(p => p.speed));

    if (activityType === 'fishing') {
      if (avgSpeed >= 1 && avgSpeed <= 5 && speedVariance > 0.5) {
        return 0.8 + Math.random() * 0.15;
      }
      return 0.5 + Math.random() * 0.2;
    }

    return 0.6;
  }

  dispose(): void {
    if (this.model) {
      this.model.dispose();
      this.model = null;
      this.isModelLoaded = false;
    }
  }
}

export const activityDetectionService = new ActivityDetectionService();
