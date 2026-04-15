// File: frontend/src/services/userProjectService.js
import api from './axiosConfig';

// NEW: Eliminadas las líneas de creación de axios (API_BASE_URL, create, interceptor)
// NEW: Todo esto ahora se maneja desde axiosConfig.js

const userProjectService = {
  // Obtener proyectos del usuario autenticado
  getMyProjects: async () => {
    try {
      // NEW: Usa api de axiosConfig (token se agrega automáticamente)
      const response = await api.get('/user-projects');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener proyectos';
      throw new Error(message);
    }
  },
};

export default userProjectService;