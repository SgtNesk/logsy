import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchAPI } from '../utils/api';
import { initSocket, getSocket } from '../utils/socket';

const STATUS_LABELS = {
  PENDING: 'In attesa', ASSIGNED: 'Assegnato', PICKED_UP: 'Ritirato',
  IN_TRANSIT: 'In transito', DELIVERED: 'Consegnato', FAILED: 'Fallito', RETURNED: 'Reso',
};
const STATUS_COLORS = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  ASSIGNED: 'bg-purple-100 text-purple-800',
  PICKED_UP: 'bg-orange-100 text-orange-800',
  IN_TRANSIT: 'bg-blue-100 text-blue-800',
  DELIVERED: 'bg-green-100 text-green-800',
  FAILED: 'bg-red-100 text-red-800',
  RETURNED: 'bg-gray-100 text-gray-700',
};

export default function DeliveryApp() {
  const [parcels, setParcels] = useState([]);
  const [location, setLocation] = useState(null);
  const [onlineStatus, setOnlineStatus] = useState(navigator.onLine);
  const navigate = useNavigate();

  useEffect(() => {
    initSocket();
    fetchMyParcels();
    startLocationTracking();

    // Listen for online/offline changes
    const handleOnline = () => setOnlineStatus(true);
    const handleOffline = () => setOnlineStatus(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const fetchMyParcels = async () => {
    try {
      const response = await fetchAPI('/api/parcels/my-deliveries');
      const data = await response.json();
      setParcels(data.parcels || []);
    } catch (err) {
      console.error('Error fetching parcels:', err);
    }
  };

  const startLocationTracking = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.watchPosition(
        (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          setLocation({ latitude, longitude, accuracy });

          // Send location to backend every 30 seconds
          const socket = getSocket();
          if (socket?.connected) {
            socket.emit('locationUpdate', {
              latitude,
              longitude,
              accuracy,
              timestamp: new Date().toISOString()
            });
          }
        },
        (error) => console.warn('Location access denied:', error),
        { enableHighAccuracy: true, maximumAge: 5000 }
      );
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <header className="bg-gradient-to-r from-slate-900 to-slate-800 text-white sticky top-0 z-50 shadow-lg">
        <div className="px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">My Deliveries</h1>
            {location && (
              <p className="text-xs text-slate-300">
                📍 {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
              </p>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full ${onlineStatus ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`}></div>
            <button
              onClick={handleLogout}
              className="text-sm bg-red-600 hover:bg-red-700 px-3 py-1.5 rounded transition"
            >
              Exit
            </button>
          </div>
        </div>
      </header>

      {/* Parcels List */}
      <div className="px-4 py-6 space-y-4">
        {parcels.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-3xl mb-2">📭</p>
            <p className="text-gray-500">No deliveries assigned</p>
          </div>
        ) : (
          parcels.map((parcel) => (
            <div
              key={parcel.id}
              onClick={() => navigate(`/delivery/${parcel.id}`)}
              className={`bg-white rounded-lg shadow p-4 cursor-pointer transition ${
                parcel.status === 'DELIVERED' ? 'opacity-60' : 'hover:shadow-lg'
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-bold text-gray-800">#{parcel.code}</h3>
                <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${STATUS_COLORS[parcel.status] || 'bg-gray-100 text-gray-800'}`}>
                  {STATUS_LABELS[parcel.status] || parcel.status}
                </span>
              </div>

              <p className="text-sm font-medium text-gray-700">{parcel.recipientName}</p>
              <p className="text-xs text-gray-600 mt-1">{parcel.recipientAddress}, {parcel.recipientCity}</p>
              <p className="text-xs text-gray-500 mt-2">📞 {parcel.recipientPhone}</p>

              {parcel.status !== 'DELIVERED' && parcel.status !== 'RETURNED' && (
                <button
                  onClick={(e) => { e.stopPropagation(); navigate(`/delivery/${parcel.id}`); }}
                  className="mt-3 w-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold py-2 rounded transition">
                  📦 Gestisci consegna
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex justify-around">
        <button className="flex-1 py-3 text-center hover:bg-gray-50 font-semibold text-blue-600">
          📦 Deliveries
        </button>
        <button
          onClick={() => navigate('/route')}
          className="flex-1 py-3 text-center hover:bg-gray-50 font-semibold"
        >
          🗺️ Route
        </button>
      </nav>

      {!onlineStatus && (
        <div className="fixed bottom-20 left-0 right-0 bg-orange-500 text-white px-4 py-2 text-center text-sm font-semibold">
          📡 Offline - Changes will sync when online
        </div>
      )}
    </div>
  );
}
