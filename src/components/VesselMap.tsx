import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker } from 'react-leaflet';
import { Icon, LatLngExpression } from 'leaflet';
import { Vessel, VesselPosition, FishingActivity } from '../types/vessel';
import 'leaflet/dist/leaflet.css';

interface VesselMapProps {
  vessels: Vessel[];
  positions: VesselPosition[];
  activities: FishingActivity[];
  selectedVessel?: string;
  onVesselSelect?: (vesselId: string) => void;
}

const vesselIcon = new Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const fishingIcon = new Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export default function VesselMap({
  vessels,
  positions,
  activities,
  selectedVessel,
  onVesselSelect,
}: VesselMapProps) {
  const [mapCenter, setMapCenter] = useState<LatLngExpression>([20, -60]);
  const [mapZoom, setMapZoom] = useState(4);

  useEffect(() => {
    if (positions.length > 0) {
      const avgLat = positions.reduce((sum, p) => sum + p.latitude, 0) / positions.length;
      const avgLon = positions.reduce((sum, p) => sum + p.longitude, 0) / positions.length;
      setMapCenter([avgLat, avgLon]);
    }
  }, [positions]);

  const getVesselPositions = (vesselId: string): VesselPosition[] => {
    return positions.filter(p => p.vesselId === vesselId);
  };

  const getLatestPosition = (vesselId: string): VesselPosition | undefined => {
    const vesselPositions = getVesselPositions(vesselId);
    return vesselPositions[vesselPositions.length - 1];
  };

  const getVesselActivities = (vesselId: string): FishingActivity[] => {
    return activities.filter(a => a.vesselId === vesselId);
  };

  const isVesselFishing = (vesselId: string): boolean => {
    const latest = getLatestPosition(vesselId);
    if (!latest) return false;
    
    const recentActivities = activities.filter(
      a => a.vesselId === vesselId && 
      new Date(a.endTime).getTime() > latest.timestamp.getTime() - 3600000
    );
    return recentActivities.some(a => a.activityType === 'fishing');
  };

  return (
    <div className="vessel-map" style={{ height: '100%', width: '100%' }}>
      <MapContainer
        center={mapCenter}
        zoom={mapZoom}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {vessels.map((vessel) => {
          const latestPos = getLatestPosition(vessel.id);
          if (!latestPos) return null;

          const vesselPositions = getVesselPositions(vessel.id);
          const path = vesselPositions.map(p => [p.latitude, p.longitude] as LatLngExpression);
          const isFishing = isVesselFishing(vessel.id);
          const isSelected = selectedVessel === vessel.id;

          return (
            <div key={vessel.id}>
              <Polyline
                positions={path}
                color={isSelected ? '#ff0000' : '#0066ff'}
                weight={isSelected ? 4 : 2}
                opacity={0.7}
              />
              <Marker
                position={[latestPos.latitude, latestPos.longitude]}
                icon={isFishing ? fishingIcon : vesselIcon}
                eventHandlers={{
                  click: () => onVesselSelect?.(vessel.id),
                }}
              >
                <Popup>
                  <div>
                    <strong>{vessel.name}</strong>
                    <br />
                    MMSI: {vessel.mmsi}
                    <br />
                    Type: {vessel.type}
                    <br />
                    Speed: {latestPos.speed.toFixed(1)} knots
                    <br />
                    Course: {latestPos.course.toFixed(0)}°
                    <br />
                    Status: {isFishing ? '🎣 Fishing' : '⛵ Transiting'}
                  </div>
                </Popup>
              </Marker>
              {getVesselActivities(vessel.id).map((activity) => (
                <CircleMarker
                  key={activity.id}
                  center={[activity.location.latitude, activity.location.longitude]}
                  radius={8}
                  pathOptions={{
                    color: activity.activityType === 'fishing' ? '#ff0000' : '#00ff00',
                    fillColor: activity.activityType === 'fishing' ? '#ff0000' : '#00ff00',
                    fillOpacity: 0.5,
                  }}
                >
                  <Popup>
                    <div>
                      <strong>{activity.activityType.toUpperCase()}</strong>
                      <br />
                      Confidence: {(activity.confidence * 100).toFixed(0)}%
                      <br />
                      {new Date(activity.startTime).toLocaleString()} - {new Date(activity.endTime).toLocaleString()}
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
            </div>
          );
        })}
      </MapContainer>
    </div>
  );
}
