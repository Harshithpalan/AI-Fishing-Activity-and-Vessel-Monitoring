import { Alert, AlertType, AlertSeverity, VesselPosition, FishingActivity } from '../types/vessel';

export class AlertService {
  private alerts: Alert[] = [];
  private restrictedZones: Array<{ name: string; latMin: number; latMax: number; lonMin: number; lonMax: number }> = [];
  private alertCallbacks: Set<(alert: Alert) => void> = new Set();

  constructor() {
    this.loadRestrictedZones();
  }

  private async loadRestrictedZones(): Promise<void> {
    try {
      const zones = await fetch('/data/restricted-zones.json').then(res => res.json());
      this.restrictedZones = zones;
    } catch (error) {
      console.log('No restricted zones file found, using defaults');
      this.restrictedZones = [
        { name: 'Marine Protected Area A', latMin: 10, latMax: 12, lonMin: -65, lonMax: -63 },
        { name: 'No-Fishing Zone B', latMin: 15, latMax: 17, lonMin: -70, lonMax: -68 },
      ];
    }
  }

  onAlert(callback: (alert: Alert) => void): () => void {
    this.alertCallbacks.add(callback);
    return () => this.alertCallbacks.delete(callback);
  }

  private notifyAlert(alert: Alert): void {
    this.alerts.push(alert);
    this.alertCallbacks.forEach(callback => callback(alert));
  }

  checkForAlerts(
    vesselId: string,
    positions: VesselPosition[],
    activities: FishingActivity[]
  ): Alert[] {
    const newAlerts: Alert[] = [];

    for (const position of positions) {
      if (this.isInRestrictedZone(position.latitude, position.longitude)) {
        const alert: Alert = {
          id: `alert-${Date.now()}-${Math.random()}`,
          vesselId,
          type: 'entry_restricted_zone',
          severity: 'high',
          timestamp: position.timestamp,
          message: `Vessel entered restricted zone at ${position.latitude.toFixed(4)}, ${position.longitude.toFixed(4)}`,
          location: {
            latitude: position.latitude,
            longitude: position.longitude,
          },
          acknowledged: false,
        };
        newAlerts.push(alert);
        this.notifyAlert(alert);
      }

      if (position.speed > 20) {
        const alert: Alert = {
          id: `alert-${Date.now()}-${Math.random()}`,
          vesselId,
          type: 'suspicious_speed',
          severity: 'medium',
          timestamp: position.timestamp,
          message: `Suspicious speed detected: ${position.speed.toFixed(1)} knots`,
          location: {
            latitude: position.latitude,
            longitude: position.longitude,
          },
          acknowledged: false,
        };
        newAlerts.push(alert);
        this.notifyAlert(alert);
      }
    }

    for (const activity of activities) {
      if (activity.activityType === 'fishing' && activity.confidence > 0.8) {
        if (this.isInRestrictedZone(activity.location.latitude, activity.location.longitude)) {
          const alert: Alert = {
            id: `alert-${Date.now()}-${Math.random()}`,
            vesselId,
            type: 'illegal_fishing',
            severity: 'critical',
            timestamp: activity.startTime,
            message: `Potential illegal fishing activity detected in restricted zone (confidence: ${(activity.confidence * 100).toFixed(0)}%)`,
            location: activity.location,
            acknowledged: false,
          };
          newAlerts.push(alert);
          this.notifyAlert(alert);
        }
      }
    }

    return newAlerts;
  }

  private isInRestrictedZone(lat: number, lon: number): boolean {
    return this.restrictedZones.some(
      zone => lat >= zone.latMin && lat <= zone.latMax && lon >= zone.lonMin && lon <= zone.lonMax
    );
  }

  checkUnusualBehavior(positions: VesselPosition[]): boolean {
    if (positions.length < 5) return false;

    const speedChanges: number[] = [];
    for (let i = 1; i < positions.length; i++) {
      speedChanges.push(Math.abs(positions[i].speed - positions[i - 1].speed));
    }

    const avgSpeedChange = speedChanges.reduce((sum, val) => sum + val, 0) / speedChanges.length;
    const maxSpeedChange = Math.max(...speedChanges);

    return maxSpeedChange > 10 || avgSpeedChange > 5;
  }

  getAlerts(): Alert[] {
    return [...this.alerts];
  }

  getAlertsByVessel(vesselId: string): Alert[] {
    return this.alerts.filter(alert => alert.vesselId === vesselId);
  }

  getUnacknowledgedAlerts(): Alert[] {
    return this.alerts.filter(alert => !alert.acknowledged);
  }

  acknowledgeAlert(alertId: string): void {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
    }
  }

  clearAlerts(): void {
    this.alerts = [];
  }

  getAlertStats(): {
    total: number;
    unacknowledged: number;
    bySeverity: Record<AlertSeverity, number>;
    byType: Record<AlertType, number>;
  } {
    const bySeverity: Record<AlertSeverity, number> = {
      low: 0,
      medium: 0,
      high: 0,
      critical: 0,
    };

    const byType: Record<AlertType, number> = {
      illegal_fishing: 0,
      entry_restricted_zone: 0,
      unusual_behavior: 0,
      suspicious_speed: 0,
      equipment_malfunction: 0,
    };

    this.alerts.forEach(alert => {
      bySeverity[alert.severity]++;
      byType[alert.type]++;
    });

    return {
      total: this.alerts.length,
      unacknowledged: this.alerts.filter(a => !a.acknowledged).length,
      bySeverity,
      byType,
    };
  }
}

export const alertService = new AlertService();
