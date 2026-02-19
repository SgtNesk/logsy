// utils/socket.js - Real-time communication
import { io } from 'socket.io-client';
import { API_URL } from './api';

let socket = null;

export const initSocket = () => {
  if (socket?.connected) return socket;

  const token = localStorage.getItem('token');
  socket = io(API_URL || window.location.origin, {
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 5,
    auth: { token },
  });

  socket.on('connect', () => {
    console.log('✅ Socket.io connected');
    // L3: join personal room for targeted notifications
    const userId = localStorage.getItem('userId');
    if (userId) socket.emit('authenticate', userId);
  });

  socket.on('disconnect', () => console.log('❌ Socket.io disconnected'));

  socket.on('parcelStatusChanged', (data) => {
    console.log('📦 Parcel status changed:', data);
    window.dispatchEvent(new CustomEvent('parcelStatusChanged', { detail: data }));
  });

  // L3: real-time notification
  socket.on('notification', (data) => {
    console.log('🔔 Notification:', data);
    window.dispatchEvent(new CustomEvent('newNotification', { detail: data }));
  });

  socket.on('parcelsAutoAssigned', (data) => {
    window.dispatchEvent(new CustomEvent('parcelsAutoAssigned', { detail: data }));
  });

  return socket;
};

export const getSocket = () => socket;

export const emitParcelUpdate = (parcelId, status) => {
  socket?.emit('parcelStatusUpdate', { parcelId, status });
};
