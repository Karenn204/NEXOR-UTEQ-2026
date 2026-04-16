import api from './axiosConfig';

// NEW: Eliminadas las líneas de creación de axios (API_BASE_URL, create, interceptor)
// NEW: Todo esto ahora se maneja desde axiosConfig.js

const userService = {
  // Obtener todos los usuarios con paginación y filtros
  getUsers: async (page = 1, limit = 10, filters = {}) => {
    try {
      const cleanFilters = (filters) => {
        const cleaned = {};
        if (filters.search) cleaned.search = filters.search;
        if (typeof filters.rol === 'number') cleaned.rol = filters.rol;
        if (typeof filters.activo === 'boolean') cleaned.activo = filters.activo;
        return cleaned;
      };

      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...cleanFilters(filters)
      });

      // NEW: Usa api de axiosConfig (token se agrega automáticamente)
      const response = await api.get(`/users?${params}`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener usuarios';
      throw new Error(message);
    }
  },

  // Obtener usuario por ID
  getUserById: async (id) => {
    try {
      const response = await api.get(`/users/${id}`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener usuario';
      throw new Error(message);
    }
  },

  // Crear nuevo usuario
  createUser: async (userData) => {
    try {
      const response = await api.post('/users', userData);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al crear usuario';
      throw new Error(message);
    }
  },

  // Actualizar usuario
  updateUser: async (id, userData) => {
    try {
      const response = await api.put(`/users/${id}`, userData);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al actualizar usuario';
      throw new Error(message);
    }
  },

  // Eliminar usuario (soft delete)
  deleteUser: async (id) => {
    try {
      const response = await api.delete(`/users/${id}`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al eliminar usuario';
      throw new Error(message);
    }
  },

  // Activar/desactivar usuario
  toggleUserStatus: async (id, activo) => {
    try {
      const response = await api.patch(`/users/${id}/status`, { activo });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al cambiar estado del usuario';
      throw new Error(message);
    }
  },

  // Obtener todos los roles disponibles
  getRoles: async () => {
    try {
      const response = await api.get('/users/roles');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener roles';
      throw new Error(message);
    }
  },

  // Cambiar contraseña de usuario
  changeUserPassword: async (id, newPassword) => {
    try {
      const response = await api.patch(`/users/${id}/password`, { newPassword });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al cambiar contraseña';
      throw new Error(message);
    }
  },

  // NEW: Obtener usuarios disponibles
  getAvailableUsers: async () => {
    try {
      const response = await api.get('/users/available');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener usuarios disponibles';
      throw new Error(message);
    }
  },

  // NEW: Obtener usuarios por rol
  getUsersByRole: async (roleId) => {
    try {
      const response = await api.get(`/users/rol/${roleId}`);
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener usuarios por rol';
      throw new Error(message);
    }
  }
};

export default userService;