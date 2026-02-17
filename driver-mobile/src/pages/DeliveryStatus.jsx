import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { API_URL, fetchAPI, getAuthHeaders } from '../utils/api';
import { emitParcelUpdate } from '../utils/socket';

export default function DeliveryStatus() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [parcel, setParcel] = useState(null);
  const [location, setLocation] = useState(null);
  const [signature, setSignature] = useState('');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    fetchParcelDetails();
    getLocation();
  }, [id]);

  const fetchParcelDetails = async () => {
    try {
      const response = await fetchAPI(`/api/parcels/${id}`);
      const data = await response.json();
      setParcel(data);
    } catch (err) {
      console.error('Error fetching parcel:', err);
    }
  };

  const getLocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition((position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        });
      });
    }
  };

  const startQRScan = async () => {
    setScanning(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      alert('❌ Camera access denied');
      setScanning(false);
    }
  };

  const capturePhoto = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.capture = 'environment';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          setPhoto(event.target.result);
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  };

  const submitDelivery = async () => {
    if (signature.toUpperCase() !== 'RECEIVED' || !photo) {
      alert('❌ Please type RECEIVED and add a photo');
      return;
    }

    try {
      const delivery = {
        status: 'DELIVERED',
        location,
        signature,
        notes,
        proofPhoto: photo,
        timestamp: new Date().toISOString()
      };

      const response = await fetchAPI(`/api/parcels/${id}/mark-delivered`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(delivery)
      });

      if (response.ok) {
        // Emit real-time update
        emitParcelUpdate(id, 'DELIVERED', location);

        // Show success
        alert('✅ Delivery confirmed!');
        navigate('/');
      }
    } catch (err) {
      console.error('Error submitting delivery:', err);
      alert('❌ Network error');
    }
  };

  if (!parcel) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-32">
      {/* Header */}
      <header className="bg-gradient-to-r from-slate-900 to-slate-800 text-white sticky top-0 z-50 shadow-lg">
        <div className="px-4 py-4 flex items-center gap-3">
          <button onClick={() => navigate('/')} className="text-2xl">←</button>
          <div>
            <h1 className="font-bold">#{parcel.id.slice(0, 8)}</h1>
            <p className="text-xs text-slate-300">{parcel.recipientName}</p>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="px-4 py-6 space-y-6">
        {/* Parcel Info */}
        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="font-bold text-gray-800 mb-3">Delivery Details</h2>
          <div className="space-y-2 text-sm">
            <p><strong>Recipient:</strong> {parcel.recipientName}</p>
            <p><strong>Address:</strong> {parcel.recipientAddress}</p>
            <p><strong>Phone:</strong> {parcel.recipientPhone}</p>
            <p><strong>Description:</strong> {parcel.description}</p>
          </div>
        </div>

        {/* Location */}
        {location && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
            <p className="font-semibold text-blue-900">📍 Delivery Location</p>
            <p className="text-blue-800 mt-1">
              {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
            </p>
            <p className="text-blue-700 text-xs mt-1">Accuracy: ±{location.accuracy.toFixed(0)}m</p>
          </div>
        )}

        {/* Proof Photo */}
        <div className="bg-white rounded-lg shadow p-4">
          <h3 className="font-bold text-gray-800 mb-3">📸 Delivery Proof</h3>
          {photo ? (
            <div>
              <img src={photo} alt="proof" className="w-full rounded-lg mb-3 max-h-48 object-cover" />
              <button
                onClick={capturePhoto}
                className="w-full bg-gray-200 hover:bg-gray-300 text-gray-800 py-2 rounded transition"
              >
                Retake Photo
              </button>
            </div>
          ) : (
            <button
              onClick={capturePhoto}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded font-semibold"
            >
              📸 Take Photo
            </button>
          )}
        </div>

        {/* Signature */}
        <div className="bg-white rounded-lg shadow p-4">
          <h3 className="font-bold text-gray-800 mb-2">✍️ Confirmation</h3>
          <p className="text-sm text-gray-600 mb-2">Type "RECEIVED" to confirm delivery:</p>
          <input
            type="text"
            value={signature}
            onChange={(e) => setSignature(e.target.value.toUpperCase())}
            placeholder="RECEIVED"
            className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-center"
          />
          <p className="text-xs text-gray-500 mt-2 text-center">
            {signature.length > 0 && signature === 'RECEIVED' ? '✅ Ready' : '⏳ Type RECEIVED'}
          </p>
        </div>

        {/* Notes */}
        <div className="bg-white rounded-lg shadow p-4">
          <h3 className="font-bold text-gray-800 mb-2">📝 Notes (optional)</h3>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Left at building entrance, requires signature, etc."
            className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            rows="3"
          />
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            onClick={submitDelivery}
            disabled={signature.toUpperCase() !== 'RECEIVED' || !photo}
            className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white font-bold py-3 rounded-lg transition"
          >
            ✅ Confirm Delivery
          </button>
          <button
            onClick={() => navigate('/')}
            className="w-full bg-gray-300 hover:bg-gray-400 text-gray-800 font-semibold py-2 rounded-lg transition"
          >
            ← Back
          </button>
        </div>
      </div>
    </div>
  );
}
