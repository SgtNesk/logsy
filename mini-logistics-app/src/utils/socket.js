// utils/socket.js - Real-time communication
import { io } from 'socket.io-client';
import { API_URL } from './api';

let socket = null;

export const initSocket = () => {
  if (socket) return socket;
  
  socket = io(API_URL, {
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 5,
  });

  socket.on('connect', () => {
    console.log('✅ Socket.io connected');
  });

  socket.on('disconnect', () => {
    console.log('❌ Socket.io disconnected');
  });

  socket.on('parcelStatusChanged', (data) => {
    console.log('📦 Parcel status changed:', data);
    // Dispatch custom event for Vue/React to listen
    window.dispatchEvent(new CustomEvent('parcelStatusChanged', { detail: data }));
  });

  socket.on('notificationAlert', (data) => {
    console.log('🔔 Alert received:', data);
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(data.title, { body: data.message, icon: '/logsy-icon.png' });
    }
  });

  return socket;
};

export const getSocket = () => socket;

export const emitParcelUpdate = (parcelId, status) => {
  if (socket) {
    socket.emit('parcelStatusUpdate', { parcelId, status });
  }
};
