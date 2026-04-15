import api from './axiosConfig';

// NEW: Eliminadas las líneas de creación de axios (API_BASE_URL, create, interceptor)
// NEW: Todo esto ahora se maneja desde axiosConfig.js

const projectTypeService = {
  getProjectTypes: async () => {
    // NEW: Usa api de axiosConfig (token se agrega automáticamente)
    const response = await api.get('/project-types');
    return response.data.data;
  }
};

export default projectTypeService;