import { io } from 'socket.io-client';
import { API_URL } from './api';

let socket = null;

export const initSocket = () => {
  if (socket?.connected) return socket;

  socket = io(API_URL, {
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 5,
    transports: ['websocket', 'polling']
  });

  socket.on('connect', () => {
    console.log('✅ Socket connected');
    // Join user room for notifications
    const userId = localStorage.getItem('userId');
    if (userId) {
      socket.emit('joinFleet', { userId, role: 'driver' });
    }
  });

  socket.on('parcelStatusChanged', (data) => {
    console.log('📦 Parcel status:', data);
    document.dispatchEvent(new CustomEvent('parcelStatusChanged', { detail: data }));
  });

  socket.on('notificationAlert', (data) => {
    console.log('🔔 Notification:', data);
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(data.title, {
        body: data.message,
        icon: '/logsy-icon-192.png',
        badge: '/logsy-icon-192.png'
      });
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
  const socket = getSocket();
  socket?.emit('parcelStatusUpdate', {
    parcelId,
    status,
    location,
    timestamp: new Date().toISOString()
  });
};

export const closeSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
