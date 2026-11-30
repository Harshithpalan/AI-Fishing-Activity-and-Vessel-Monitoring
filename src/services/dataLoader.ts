import Papa from 'papaparse';
import { Vessel, VesselPosition, FishingActivity } from '../types/vessel';

export class DataLoader {
  static async loadVessels(filePath: string): Promise<Vessel[]> {
    const response = await fetch(filePath);
    const text = await response.text();
    
    const result = Papa.parse<Vessel>(text, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
    });

    return result.data;
  }

  static async loadVesselPositions(filePath: string): Promise<VesselPosition[]> {
    const response = await fetch(filePath);
    const text = await response.text();
    
    const result = Papa.parse<any>(text, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
    });

    return result.data.map((row: any) => ({
      vesselId: row.vesselId,
      timestamp: new Date(row.timestamp),
      latitude: parseFloat(row.latitude),
      longitude: parseFloat(row.longitude),
      speed: parseFloat(row.speed),
      heading: parseFloat(row.heading),
      course: parseFloat(row.course),
    }));
  }

  static async loadFishingActivities(filePath: string): Promise<FishingActivity[]> {
    const response = await fetch(filePath);
    const text = await response.text();
    
    const result = Papa.parse<any>(text, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
    });

    return result.data.map((row: any) => ({
      id: row.id,
      vesselId: row.vesselId,
      startTime: new Date(row.startTime),
      endTime: new Date(row.endTime),
      activityType: row.activityType,
      confidence: parseFloat(row.confidence),
      location: {
        latitude: parseFloat(row.latitude),
        longitude: parseFloat(row.longitude),
      },
      gearType: row.gearType,
      targetSpecies: row.targetSpecies ? row.targetSpecies.split(',') : undefined,
    }));
  }

  static async loadJSON<T>(filePath: string): Promise<T> {
    const response = await fetch(filePath);
    return response.json();
  }
}
