//File: frontend/src/services/notificationService.js
import api from './axiosConfig';

// NEW: Eliminadas las líneas de creación de axios (API_BASE_URL, create, interceptor)
// NEW: Todo esto ahora se maneja desde axiosConfig.js

const notificationService = {
  // Obtener todas las notificaciones del usuario autenticado
  getNotifications: async () => {
    try {
      // NEW: Usa api de axiosConfig (token se agrega automáticamente)
      const response = await api.get('/notifications');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener notificaciones';
      throw new Error(message);
    }
  },

  // Obtener solo notificaciones no leídas
  getUnreadNotifications: async () => {
    try {
      const response = await api.get('/notifications/unread');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener notificaciones no leídas';
      throw new Error(message);
    }
  },

  // Marcar una notificación específica como leída
  markAsRead: async (notificationId) => {
    try {
      const response = await api.put(`/notifications/${notificationId}/read`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al marcar notificación como leída';
      throw new Error(message);
    }
  },

  // Marcar todas las notificaciones como leídas
  markAllAsRead: async () => {
    try {
      const response = await api.put('/notifications/read-all');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al marcar todas las notificaciones como leídas';
      throw new Error(message);
    }
  },

  // Obtener el conteo de notificaciones no leídas
  getUnreadCount: async () => {
    try {
      const response = await api.get('/notifications/unread/count');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener conteo de notificaciones';
      throw new Error(message);
    }
  },
};

export default notificationService;