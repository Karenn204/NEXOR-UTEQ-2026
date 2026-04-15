// File: frontend/src/services/axiosConfig.js
import axios from 'axios';  // ✅ IMPORTANTE: Importar axios

const axiosInstance = axios.create({  // ✅ Crear la instancia
  baseURL: 'http://localhost:3000/api/v1',
  timeout: 30000,  // Puedes ajustar el timeout según necesites
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptor de request - Agrega token automáticamente
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token && token !== 'undefined' && token !== 'null') {
      config.headers.Authorization = `Bearer ${token}`;
      console.log('🔐 Token agregado a:', config.url);
    } else {
      console.warn('⚠️ No hay token disponible para:', config.url);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor de response - Maneja errores globales
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.warn('⚠️ Token expirado o inválido');
      // Opcional: Redirigir al login
      // window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;