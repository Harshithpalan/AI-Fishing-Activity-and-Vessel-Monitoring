import { useState, useEffect } from 'react';
import { Vessel, VesselPosition, FishingActivity, Alert } from '../types/vessel';
import { DataLoader } from '../services/dataLoader';
import { activityDetectionService } from '../services/activityDetection';
import { alertService } from '../services/alertService';
import VesselMap from './VesselMap';
import AlertPanel from './AlertPanel';
import { Activity, Ship, AlertTriangle, BarChart3, Menu, X } from 'lucide-react';

export default function Dashboard() {
  const [vessels, setVessels] = useState<Vessel[]>([]);
  const [positions, setPositions] = useState<VesselPosition[]>([]);
  const [activities, setActivities] = useState<FishingActivity[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [selectedVessel, setSelectedVessel] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'map' | 'vessels' | 'analytics'>('map');

  useEffect(() => {
    loadData();
    activityDetectionService.loadModel();

    const unsubscribe = alertService.onAlert((alert) => {
      setAlerts(prev => [...prev, alert]);
    });

    return () => unsubscribe();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [vesselsData, positionsData] = await Promise.all([
        DataLoader.loadVessels('/data/vessels.csv'),
        DataLoader.loadVesselPositions('/data/positions.csv'),
      ]);

      setVessels(vesselsData);
      setPositions(positionsData);

      for (const vessel of vesselsData) {
        const vesselPositions = positionsData.filter(p => p.vesselId === vessel.id);
        if (vesselPositions.length > 0) {
          const detectedActivities = await activityDetectionService.analyzeVesselActivity(
            vessel.id,
            vesselPositions
          );
          setActivities(prev => [...prev, ...detectedActivities]);

          const newAlerts = alertService.checkForAlerts(vessel.id, vesselPositions, detectedActivities);
          setAlerts(prev => [...prev, ...newAlerts]);
        }
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAcknowledgeAlert = (alertId: string) => {
    alertService.acknowledgeAlert(alertId);
    setAlerts(alertService.getAlerts());
  };

  const handleClearAlerts = () => {
    alertService.clearAlerts();
    setAlerts([]);
  };

  const getVesselStats = () => {
    return {
      total: vessels.length,
      fishing: activities.filter(a => a.activityType === 'fishing').length,
      alerts: alerts.filter(a => !a.acknowledged).length,
    };
  };

  const stats = getVesselStats();

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading vessel data...</p>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-left">
          <button
            className="menu-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
          <h1>AI Fishing Activity & Vessel Monitoring</h1>
        </div>
        <div className="header-stats">
          <div className="stat-item">
            <Ship size={20} />
            <span>{stats.total} Vessels</span>
          </div>
          <div className="stat-item">
            <Activity size={20} />
            <span>{stats.fishing} Active</span>
          </div>
          <div className="stat-item alert">
            <AlertTriangle size={20} />
            <span>{stats.alerts} Alerts</span>
          </div>
        </div>
      </header>

      <div className="dashboard-content">
        <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
          <nav className="sidebar-nav">
            <button
              className={`nav-item ${activeTab === 'map' ? 'active' : ''}`}
              onClick={() => setActiveTab('map')}
            >
              <Activity size={20} />
              <span>Live Map</span>
            </button>
            <button
              className={`nav-item ${activeTab === 'vessels' ? 'active' : ''}`}
              onClick={() => setActiveTab('vessels')}
            >
              <Ship size={20} />
              <span>Vessels</span>
            </button>
            <button
              className={`nav-item ${activeTab === 'analytics' ? 'active' : ''}`}
              onClick={() => setActiveTab('analytics')}
            >
              <BarChart3 size={20} />
              <span>Analytics</span>
            </button>
          </nav>

          <div className="sidebar-alerts">
            <AlertPanel
              alerts={alerts}
              onAcknowledge={handleAcknowledgeAlert}
              onClearAll={handleClearAlerts}
            />
          </div>
        </aside>

        <main className="main-content">
          {activeTab === 'map' && (
            <div className="map-container">
              <VesselMap
                vessels={vessels}
                positions={positions}
                activities={activities}
                selectedVessel={selectedVessel}
                onVesselSelect={setSelectedVessel}
              />
            </div>
          )}

          {activeTab === 'vessels' && (
            <div className="vessels-container">
              <h2>Vessel List</h2>
              <div className="vessel-grid">
                {vessels.map((vessel) => {
                  const vesselActivities = activities.filter(a => a.vesselId === vessel.id);
                  const isFishing = vesselActivities.some(
                    a => a.activityType === 'fishing' && !a.acknowledged
                  );

                  return (
                    <div
                      key={vessel.id}
                      className={`vessel-card ${selectedVessel === vessel.id ? 'selected' : ''}`}
                      onClick={() => setSelectedVessel(vessel.id)}
                    >
                      <div className="vessel-card-header">
                        <h3>{vessel.name}</h3>
                        {isFishing && <span className="fishing-badge">🎣 Fishing</span>}
                      </div>
                      <div className="vessel-card-details">
                        <p><strong>MMSI:</strong> {vessel.mmsi}</p>
                        <p><strong>Type:</strong> {vessel.type}</p>
                        <p><strong>Length:</strong> {vessel.length}m</p>
                        <p><strong>Flag:</strong> {vessel.flag}</p>
                        <p><strong>Activities:</strong> {vesselActivities.length}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="analytics-container">
              <h2>Analytics</h2>
              <div className="analytics-grid">
                <div className="analytics-card">
                  <h3>Fishing Activity Summary</h3>
                  <div className="analytics-value">
                    {activities.filter(a => a.activityType === 'fishing').length}
                  </div>
                  <p>Total fishing events detected</p>
                </div>
                <div className="analytics-card">
                  <h3>Average Confidence</h3>
                  <div className="analytics-value">
                    {activities.length > 0
                      ? (activities.reduce((sum, a) => sum + a.confidence, 0) / activities.length * 100).toFixed(1)
                      : '0'}%
                  </div>
                  <p>AI detection confidence</p>
                </div>
                <div className="analytics-card">
                  <h3>Alerts by Severity</h3>
                  <div className="severity-breakdown">
                    <div>Critical: {alerts.filter(a => a.severity === 'critical').length}</div>
                    <div>High: {alerts.filter(a => a.severity === 'high').length}</div>
                    <div>Medium: {alerts.filter(a => a.severity === 'medium').length}</div>
                    <div>Low: {alerts.filter(a => a.severity === 'low').length}</div>
                  </div>
                </div>
                <div className="analytics-card">
                  <h3>Data Points</h3>
                  <div className="analytics-value">{positions.length}</div>
                  <p>Total vessel positions tracked</p>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
