//File: frontend/src/services/programService.js
import api from './axiosConfig';

// NEW: Eliminadas las líneas de creación de axios (API_BASE_URL, create, interceptor)
// NEW: Todo esto ahora se maneja desde axiosConfig.js

const programService = {
  // Obtener todos los programas con paginación y filtros
  getPrograms: async (page = 1, limit = 10, filters = {}) => {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...filters
      });

      // NEW: Usa api de axiosConfig (token se agrega automáticamente)
      const response = await api.get(`/programs?${params}`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener programas';
      throw new Error(message);
    }
  },

  // Obtener programa por ID
  getProgramById: async (id) => {
    try {
      const response = await api.get(`/programs/${id}`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener programa';
      throw new Error(message);
    }
  },

  // Obtener programas por portafolio
  getProgramsByPortfolio: async (portfolioId, page = 1, limit = 10) => {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        portafolio: portfolioId.toString()
      });

      const response = await api.get(`/programs?${params}`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener programas del portafolio';
      throw new Error(message);
    }
  },

  // Crear nuevo programa
  createProgram: async (programData) => {
    try {
      const response = await api.post('/programs', programData);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al crear programa';
      throw new Error(message);
    }
  },

  // Actualizar programa
  updateProgram: async (id, programData) => {
    try {
      const response = await api.put(`/programs/${id}`, programData);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al actualizar programa';
      throw new Error(message);
    }
  },

  // Eliminar programa
  deleteProgram: async (id) => {
    try {
      const response = await api.delete(`/programs/${id}`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al eliminar programa';
      throw new Error(message);
    }
  },

  // NEW: Obtener programas por ID de usuario
  getProgramsByUserId: async (userId) => {
    try {
      const response = await api.get(`/programs/user/${userId}`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener programas del usuario';
      throw new Error(message);
    }
  },

  // NEW: Obtener programas del usuario autenticado
  getMyPrograms: async () => {
    try {
      const response = await api.get('/programs/my-programs');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener tus programas';
      throw new Error(message);
    }
  },
  
  // NEW: Obtener líderes de un programa
  getProgramLideres: async (programId) => {
    try {
      const response = await api.get(`/programs/${programId}/lideres`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener líderes del programa';
      throw new Error(message);
    }
  },

  // NEW: Obtener clientes de un programa
  getProgramClientes: async (programId) => {
    try {
      const response = await api.get(`/programs/${programId}/clientes`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener clientes del programa';
      throw new Error(message);
    }
  }
};

export default programService;