// File: frontend/src/services/taskService.js
import api from './axiosConfig';

// NEW: Eliminadas las líneas de creación de axios (API_BASE_URL, create, interceptor)
// NEW: Todo esto ahora se maneja desde axiosConfig.js

const taskService = {
    // Obtener todas las tareas de un proyecto
    getTasksByProject: async (projectId) => {
        try {
            // NEW: Usa api de axiosConfig (token se agrega automáticamente)
            const response = await api.get(`/projects/${projectId}/tasks`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al obtener tareas';
            throw new Error(message);
        }
    },

    // Crear nueva tarea
    createTask: async (projectId, taskData) => {
        try {
            const response = await api.post(`/projects/${projectId}/tasks`, taskData);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al crear tarea';
            throw new Error(message);
        }
    },

    // Actualizar tarea
    updateTask: async (projectId, taskId, taskData) => {
        try {
            const response = await api.put(`/projects/${projectId}/tasks/${taskId}`, taskData);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al actualizar tarea';
            throw new Error(message);
        }
    },

    // Eliminar tarea
    deleteTask: async (projectId, taskId) => {
        try {
            const response = await api.delete(`/projects/${projectId}/tasks/${taskId}`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al eliminar tarea';
            throw new Error(message);
        }
    },

    // Actualizar estatus de tarea (drag and drop)
    updateTaskStatus: async (taskId, newStatus) => {
        try {
            const response = await api.put(`/tasks/${taskId}/status`, { estatus: newStatus });
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al actualizar estado de tarea';
            throw new Error(message);
        }
    }
};

export default taskService;