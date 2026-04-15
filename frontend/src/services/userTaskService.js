// File: frontend/src/services/userTaskService.js
import api from './axiosConfig';

// NEW: Eliminadas las líneas de creación de axios (API_BASE_URL, create, interceptor)
// NEW: Todo esto ahora se maneja desde axiosConfig.js

const userTaskService = {
    // Obtener todas las tareas de un proyecto
    getProjectTasks: async (projectId) => {
        try {
            // NEW: Usa api de axiosConfig (token se agrega automáticamente)
            const response = await api.get(`/user-tasks/project/${projectId}`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al obtener tareas';
            throw new Error(message);
        }
    },
    // Cambiar estatus de la tarea (solo si pertenece al usuario logueado)
    changeTaskStatus: async (taskId, status) => {
        try {
            const response = await api.patch(`/user-tasks/${taskId}/status`, { estatus: status });
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al actualizar estatus';
            throw new Error(message);
        }
    }
};

export default userTaskService;