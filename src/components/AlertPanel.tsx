import { useState, useEffect } from 'react';
import { Alert, AlertSeverity } from '../types/vessel';
import { AlertTriangle, CheckCircle, XCircle, Info, Bell } from 'lucide-react';

interface AlertPanelProps {
  alerts: Alert[];
  onAcknowledge?: (alertId: string) => void;
  onClearAll?: () => void;
}

const severityColors: Record<AlertSeverity, string> = {
  low: 'bg-blue-100 text-blue-800 border-blue-300',
  medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  high: 'bg-orange-100 text-orange-800 border-orange-300',
  critical: 'bg-red-100 text-red-800 border-red-300',
};

const severityIcons: Record<AlertSeverity, React.ReactNode> = {
  low: <Info size={16} />,
  medium: <AlertTriangle size={16} />,
  high: <AlertTriangle size={16} />,
  critical: <XCircle size={16} />,
};

export default function AlertPanel({ alerts, onAcknowledge, onClearAll }: AlertPanelProps) {
  const [filter, setFilter] = useState<'all' | 'unacknowledged'>('all');
  const [expandedAlert, setExpandedAlert] = useState<string | null>(null);

  const filteredAlerts = alerts.filter(alert =>
    filter === 'all' ? true : !alert.acknowledged
  );

  const unacknowledgedCount = alerts.filter(a => !a.acknowledged).length;

  const handleAcknowledge = (alertId: string) => {
    onAcknowledge?.(alertId);
  };

  return (
    <div className="alert-panel">
      <div className="alert-header">
        <div className="alert-title">
          <Bell size={20} />
          <h3>Alerts</h3>
          {unacknowledgedCount > 0 && (
            <span className="alert-badge">{unacknowledgedCount}</span>
          )}
        </div>
        <div className="alert-controls">
          <button
            className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({alerts.length})
          </button>
          <button
            className={`filter-btn ${filter === 'unacknowledged' ? 'active' : ''}`}
            onClick={() => setFilter('unacknowledged')}
          >
            Unacknowledged ({unacknowledgedCount})
          </button>
          {alerts.length > 0 && (
            <button className="clear-btn" onClick={onClearAll}>
              Clear All
            </button>
          )}
        </div>
      </div>

      <div className="alert-list">
        {filteredAlerts.length === 0 ? (
          <div className="no-alerts">
            <CheckCircle size={48} className="no-alerts-icon" />
            <p>No alerts</p>
          </div>
        ) : (
          filteredAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`alert-item ${alert.acknowledged ? 'acknowledged' : ''} ${severityColors[alert.severity]}`}
              onClick={() => setExpandedAlert(expandedAlert === alert.id ? null : alert.id)}
            >
              <div className="alert-item-header">
                <div className="alert-item-info">
                  {severityIcons[alert.severity]}
                  <span className="alert-type">{alert.type.replace(/_/g, ' ').toUpperCase()}</span>
                  <span className="alert-vessel">Vessel: {alert.vesselId}</span>
                </div>
                <div className="alert-item-meta">
                  <span className="alert-time">
                    {new Date(alert.timestamp).toLocaleString()}
                  </span>
                  {alert.acknowledged && (
                    <CheckCircle size={16} className="acknowledged-icon" />
                  )}
                </div>
              </div>
              <div className="alert-message">{alert.message}</div>
              {expandedAlert === alert.id && (
                <div className="alert-details">
                  {alert.location && (
                    <div className="alert-location">
                      <strong>Location:</strong> {alert.location.latitude.toFixed(4)},{' '}
                      {alert.location.longitude.toFixed(4)}
                    </div>
                  )}
                  <div className="alert-severity">
                    <strong>Severity:</strong> {alert.severity.toUpperCase()}
                  </div>
                  {!alert.acknowledged && (
                    <button
                      className="acknowledge-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAcknowledge(alert.id);
                      }}
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
