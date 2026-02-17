import React, { useState, useEffect, useRef } from 'react';
import Layout from '../components/Layout';
import { API_URL, getCSRFToken } from '../utils/api';
import { emitParcelUpdate } from '../utils/socket';
import './DriverApp.css';

export default function DriverApp() {
  const [mode, setMode] = useState('delivery'); // delivery, qr, route
  const [assignments, setAssignments] = useState([]);
  const [selectedParcel, setSelectedParcel] = useState(null);
  const [location, setLocation] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [scannedCode, setScannedCode] = useState('');
  const [signature, setSignature] = useState('');
  const [notes, setNotes] = useState('');
  const [deliveryProof, setDeliveryProof] = useState(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    fetchMyDeliveries();
    requestLocationAccess();
  }, []);

  const fetchMyDeliveries = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/my-deliveries`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      setAssignments(data.parcels || []);
    } catch (err) {
      console.error('Error fetching deliveries:', err);
    }
  };

  const requestLocationAccess = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.watchPosition(
        (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          setLocation({ latitude, longitude, accuracy });
          console.log(`📍 Location: ${latitude}, ${longitude} (±${accuracy}m)`);
        },
        (error) => console.warn('⚠️ Location access denied:', error),
        { enableHighAccuracy: true, maximumAge: 5000 }
      );
    }
  };

  const startQRScan = async () => {
    setScanning(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      alert('❌ Camera access denied');
      setScanning(false);
    }
  };

  const captureQRCode = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      context.drawImage(videoRef.current, 0, 0, 300, 300);
      const code = canvasRef.current.toDataURL();
      setScannedCode(code);
      setScanning(false);
      if (videoRef.current.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      }
    }
  };

  const submitDelivery = async () => {
    if (!selectedParcel) return;

    const delivery = {
      parcelId: selectedParcel.id,
      status: 'DELIVERED',
      location,
      signature,
      notes,
      proofPhoto: deliveryProof,
      timestamp: new Date().toISOString(),
    };

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/parcels/${selectedParcel.id}/mark-delivered`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'X-CSRF-Token': getCSRFToken(),
        },
        body: JSON.stringify(delivery),
      });

      if (response.ok) {
        // Emit real-time update
        emitParcelUpdate(selectedParcel.id, 'DELIVERED');

        // Update local state
        setAssignments(prev =>
          prev.map(p =>
            p.id === selectedParcel.id ? { ...p, status: 'DELIVERED' } : p
          )
        );

        // Show success
        alert('✅ Delivery confirmed!');
        resetDeliveryForm();
        setMode('delivery');
      } else {
        alert('❌ Failed to mark delivery');
      }
    } catch (err) {
      console.error('Error submitting delivery:', err);
      alert('❌ Network error');
    }
  };

  const resetDeliveryForm = () => {
    setSelectedParcel(null);
    setSignature('');
    setNotes('');
    setDeliveryProof(null);
    setScannedCode('');
  };

  const handlePhotoCapture = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setDeliveryProof(event.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <Layout>
      <div className="driver-app">
        <div className="driver-header">
          <h1>🚗 Driver Delivery App</h1>
          <div className="location-badge">
            {location ? (
              <span>📍 {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}</span>
            ) : (
              <span>📍 Locating...</span>
            )}
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="mode-tabs">
          <button
            className={`tab ${mode === 'delivery' ? 'active' : ''}`}
            onClick={() => setMode('delivery')}
          >
            📦 My Deliveries ({assignments.length})
          </button>
          <button
            className={`tab ${mode === 'qr' ? 'active' : ''}`}
            onClick={() => setMode('qr')}
          >
            📱 QR Scanner
          </button>
          <button
            className={`tab ${mode === 'route' ? 'active' : ''}`}
            onClick={() => setMode('route')}
          >
            🗺️ Route
          </button>
        </div>

        {/* Delivery List */}
        {mode === 'delivery' && (
          <div className="delivery-list">
            {assignments.length === 0 ? (
              <div className="empty-state">
                <p>No deliveries assigned</p>
              </div>
            ) : (
              assignments.map((parcel) => (
                <div
                  key={parcel.id}
                  className={`delivery-card ${parcel.status === 'DELIVERED' ? 'delivered' : ''}`}
                  onClick={() => {
                    if (parcel.status !== 'DELIVERED') {
                      setSelectedParcel(parcel);
                      setMode('qr');
                    }
                  }}
                >
                  <div className="delivery-header">
                    <span className="parcel-id">#{parcel.id.slice(0, 8)}</span>
                    <span className={`status-badge ${parcel.status.toLowerCase()}`}>
                      {parcel.status}
                    </span>
                  </div>
                  <div className="delivery-details">
                    <p className="recipient">📍 {parcel.recipientName}</p>
                    <p className="address">{parcel.address}</p>
                    <p className="phone">📞 {parcel.recipientPhone}</p>
                  </div>
                  <div className="delivery-time">
                    <small>Expected: {new Date(parcel.expectedDeliveryDate).toLocaleString()}</small>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* QR Scanner & Delivery Form */}
        {mode === 'qr' && selectedParcel && (
          <div className="delivery-form">
            <div className="form-section">
              <h2>📦 {selectedParcel.recipientName}</h2>
              <p className="address">{selectedParcel.address}</p>

              {!scanning ? (
                <button className="btn-primary" onClick={startQRScan}>
                  📱 Scan QR Code
                </button>
              ) : (
                <div className="qr-scanner">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    style={{ width: '100%', maxWidth: '300px' }}
                  />
                  <canvas
                    ref={canvasRef}
                    width="300"
                    height="300"
                    style={{ display: 'none' }}
                  />
                  <button className="btn-secondary" onClick={captureQRCode}>
                    📸 Capture
                  </button>
                </div>
              )}

              {scannedCode && (
                <div className="scanned-code">
                  <img src={scannedCode} alt="scanned qr" style={{ maxWidth: '150px' }} />
                  <p>✅ QR Captured</p>
                </div>
              )}

              {/* Signature */}
              <div className="form-group">
                <label>✍️ Signature / Recipient Confirmation</label>
                <input
                  type="text"
                  placeholder="Type 'RECEIVED' to confirm delivery"
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  className="input-field"
                />
              </div>

              {/* Proof Photo */}
              <div className="form-group">
                <label>📸 Delivery Proof Photo</label>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoCapture}
                  className="input-field"
                />
                {deliveryProof && (
                  <img src={deliveryProof} alt="proof" style={{ maxWidth: '200px', marginTop: '10px' }} />
                )}
              </div>

              {/* Notes */}
              <div className="form-group">
                <label>📝 Delivery Notes</label>
                <textarea
                  placeholder="Any special notes (left at door, requires signature, etc.)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input-field"
                  rows="3"
                />
              </div>

              {/* Location */}
              {location && (
                <div className="location-info">
                  <p>📍 Delivered at: {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}</p>
                  <p>Accuracy: ±{location.accuracy.toFixed(1)}m</p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="form-actions">
                <button
                  className="btn-success"
                  onClick={submitDelivery}
                  disabled={signature.toUpperCase() !== 'RECEIVED' || !deliveryProof}
                >
                  ✅ Confirm Delivery
                </button>
                <button className="btn-danger" onClick={resetDeliveryForm}>
                  ❌ Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Route Map */}
        {mode === 'route' && (
          <div className="route-view">
            <h2>🗺️ Delivery Route</h2>
            <p>Optimized delivery sequence:</p>
            <ol className="route-list">
              {assignments.map((parcel, idx) => (
                <li key={parcel.id} className={parcel.status === 'DELIVERED' ? 'completed' : ''}>
                  {idx + 1}. {parcel.recipientName} ({parcel.status})
                </li>
              ))}
            </ol>
            <div className="route-stats">
              <div className="stat">
                <span>Total Deliveries:</span>
                <strong>{assignments.length}</strong>
              </div>
              <div className="stat">
                <span>Completed:</span>
                <strong>{assignments.filter(p => p.status === 'DELIVERED').length}</strong>
              </div>
              <div className="stat">
                <span>Remaining:</span>
                <strong>{assignments.filter(p => p.status !== 'DELIVERED').length}</strong>
              </div>
            </div>
          </div>
        )}

        {/* Offline Indicator */}
        {!navigator.onLine && (
          <div className="offline-banner">
            📡 Offline Mode - Changes will sync when online
          </div>
        )}
      </div>
    </Layout>
  );
}
