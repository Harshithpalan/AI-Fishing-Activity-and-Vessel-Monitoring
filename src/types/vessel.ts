export interface Vessel {
  id: string;
  name: string;
  mmsi: string;
  type: VesselType;
  length: number;
  tonnage: number;
  flag: string;
  ownerId: string;
}

export type VesselType = 'trawler' | 'longliner' | 'purse_seine' | 'gillnet' | 'pot' | 'unknown';

export interface VesselPosition {
  vesselId: string;
  timestamp: Date;
  latitude: number;
  longitude: number;
  speed: number;
  heading: number;
  course: number;
}

export interface FishingActivity {
  id: string;
  vesselId: string;
  startTime: Date;
  endTime: Date;
  activityType: ActivityType;
  confidence: number;
  location: {
    latitude: number;
    longitude: number;
  };
  gearType?: string;
  targetSpecies?: string[];
}

export type ActivityType = 'fishing' | 'transiting' | 'anchored' | 'unknown';

export interface Alert {
  id: string;
  vesselId: string;
  type: AlertType;
  severity: AlertSeverity;
  timestamp: Date;
  message: string;
  location?: {
    latitude: number;
    longitude: number;
  };
  acknowledged: boolean;
}

export type AlertType = 
  | 'illegal_fishing' 
  | 'entry_restricted_zone' 
  | 'unusual_behavior' 
  | 'suspicious_speed' 
  | 'equipment_malfunction';

export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface AISData {
  mmsi: string;
  timestamp: Date;
  latitude: number;
  longitude: number;
  speed: number;
  heading: number;
  course: number;
  navigationalStatus: string;
}
