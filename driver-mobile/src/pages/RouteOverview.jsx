import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchAPI } from '../utils/api';

export default function RouteOverview() {
  const [parcels, setParcels] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    fetchMyParcels();
  }, []);

  const fetchMyParcels = async () => {
    try {
      const response = await fetchAPI('/api/parcels/my-deliveries');
      const data = await response.json();
      setParcels(data.parcels || []);
    } catch (err) {
      console.error('Error:', err);
    }
  };

  const completed = parcels.filter(p => p.status === 'DELIVERED').length;
  const remaining = parcels.length - completed;

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <header className="bg-gradient-to-r from-slate-900 to-slate-800 text-white sticky top-0 z-50 shadow-lg">
        <div className="px-4 py-4 flex items-center gap-3">
          <button onClick={() => navigate('/')} className="text-2xl">←</button>
          <h1 className="font-bold text-lg">Route Overview</h1>
        </div>
      </header>

      {/* Stats */}
      <div className="px-4 py-6 grid grid-cols-3 gap-3">
        <div className="bg-white rounded-lg shadow p-4 text-center">
          <p className="text-3xl font-bold text-blue-600">{parcels.length}</p>
          <p className="text-xs text-gray-600 mt-1">Total</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4 text-center">
          <p className="text-3xl font-bold text-green-600">{completed}</p>
          <p className="text-xs text-gray-600 mt-1">Completed</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4 text-center">
          <p className="text-3xl font-bold text-orange-600">{remaining}</p>
          <p className="text-xs text-gray-600 mt-1">Remaining</p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="px-4 mb-6">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex justify-between mb-2 text-sm">
            <span className="font-semibold">Progress</span>
            <span className="text-gray-600">{Math.round((completed / parcels.length) * 100 || 0)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
            <div
              className="bg-gradient-to-r from-green-500 to-green-600 h-full rounded-full transition-all"
              style={{ width: `${(completed / parcels.length) * 100 || 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Route List */}
      <div className="px-4 space-y-2">
        <h2 className="font-bold text-gray-800 mb-3">Delivery Sequence</h2>
        {parcels.map((parcel, idx) => (
          <div
            key={parcel.id}
            className={`bg-white rounded-lg shadow p-3 ${
              parcel.status === 'DELIVERED' ? 'opacity-50' : ''
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="text-lg font-bold text-gray-400 min-w-fit">
                {String(idx + 1).padStart(2, '0')}
              </div>
              <div className="flex-1">
                <p className="font-semibold text-gray-800">
                  {parcel.status === 'DELIVERED' ? '✅' : '⏳'} {parcel.recipientName}
                </p>
                <p className="text-xs text-gray-600">{parcel.recipientAddress}</p>
                <span className={`inline-block mt-1 text-xs px-2 py-1 rounded font-semibold ${
                  parcel.status === 'DELIVERED' ? 'bg-green-100 text-green-800' :
                  parcel.status === 'IN_TRANSIT' ? 'bg-blue-100 text-blue-800' :
                  'bg-yellow-100 text-yellow-800'
                }`}>
                  {parcel.status}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex justify-around">
        <button
          onClick={() => navigate('/')}
          className="flex-1 py-3 text-center hover:bg-gray-50 font-semibold"
        >
          📦 Deliveries
        </button>
        <button className="flex-1 py-3 text-center hover:bg-gray-50 font-semibold text-blue-600">
          🗺️ Route
        </button>
      </nav>
    </div>
  );
}
