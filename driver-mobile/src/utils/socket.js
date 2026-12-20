import { io } from 'socket.io-client';
import { API_URL } from './api';

let socket = null;

export const initSocket = () => {
  if (socket && socket.auth.token === localStorage.getItem('token')) return socket;
  if (socket) closeSocket();

  // Se API_URL è vuoto usa window.location.origin (stesso host, stessa porta)
  const token = localStorage.getItem('token');
  socket = io(API_URL || window.location.origin, {
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 5,
    transports: ['websocket', 'polling'],
    auth: { token },
  });

  socket.on('connect', () => {
    console.log('✅ Socket connected');
    const userId = localStorage.getItem('userId');
    if (userId) {
      socket.emit('authenticate', userId); // join personal room (L3)
      socket.emit('joinFleet', { userId, role: 'driver' });
    }
  });

  socket.on('parcelStatusChanged', (data) => {
    console.log('📦 Parcel status changed:', data);
    document.dispatchEvent(new CustomEvent('parcelStatusChanged', { detail: data }));
  });

  // L3: targeted notification from server
  socket.on('notification', (data) => {
    console.log('🔔 Notification received:', data);
    document.dispatchEvent(new CustomEvent('newNotification', { detail: data }));
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(data.title, { body: data.message, icon: '/logsy-icon-192.png' });
    }
  });

  socket.on('disconnect', () => {
    console.log('❌ Socket disconnected');
  });

  return socket;
};

export const getSocket = () => {
  if (!socket) initSocket();
  return socket;
};

export const emitParcelUpdate = (parcelId, status, location = null) => {
  const s = getSocket();
  s?.emit('parcelStatusUpdate', { parcelId, status, location, timestamp: new Date().toISOString() });
};

export const closeSocket = () => {
  if (socket) { socket.disconnect(); socket = null; }
};
