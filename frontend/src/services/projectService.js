// File: frontend/src/services/projectService.js
import api from './axiosConfig';

// NEW: Todo esto ahora se maneja desde axiosConfig.js

const projectService = {
    // Obtener todos los proyectos con paginación y filtros
    getProjects: async (page = 1, limit = 10, filters = {}) => {
        try {
            const params = new URLSearchParams({
                page: page.toString(),
                limit: limit.toString(),
                ...filters
            });

            // NEW: Usa api de axiosConfig (token se agrega automáticamente)
            const response = await api.get(`/projects?${params}`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al obtener proyectos';
            throw new Error(message);
        }
    },

    // Obtener proyecto por ID
    getProjectById: async (id) => {
        try {
            const response = await api.get(`/projects/${id}`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al obtener proyecto';
            throw new Error(message);
        }
    },

    // Obtener proyectos por programa
    getProjectsByProgram: async (programId, page = 1, limit = 10) => {
        try {
            const params = new URLSearchParams({
                page: page.toString(),
                limit: limit.toString(),
                programa: programId.toString()
            });

            const response = await api.get(`/projects?${params}`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al obtener proyectos del programa';
            throw new Error(message);
        }
    },

    // Crear nuevo proyecto
    createProject: async (projectData) => {
        try {
            const response = await api.post('/projects', projectData);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al crear proyecto';
            throw new Error(message);
        }
    },

    // Actualizar proyecto
    updateProject: async (id, projectData) => {
        try {
            const response = await api.put(`/projects/${id}`, projectData);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al actualizar proyecto';
            throw new Error(message);
        }
    },

    // Eliminar proyecto
    deleteProject: async (id) => {
        try {
            const response = await api.delete(`/projects/${id}`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al eliminar proyecto';
            throw new Error(message);
        }
    },

    // Funciones para asignar usuarios a proyectos

    // Asignar usuario a proyecto
    assignUserToProject: async (projectId, userId, roleId) => {
        try {
            const response = await api.post(`/projects/${projectId}/members`, {
                userId,
                roleId
            });
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al asignar usuario al proyecto';
            throw new Error(message);
        }
    },

    // Remover usuario de proyecto
    removeUserFromProject: async (projectId, userId) => {
        try {
            const response = await api.delete(`/projects/${projectId}/members/${userId}`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al remover usuario del proyecto';
            throw new Error(message);
        }
    },

    // Actualizar getProjectUsers para usar la estructura correcta:
    getProjectUsers: async (projectId) => {
        try {
            const response = await api.get(`/projects/${projectId}/members`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al obtener usuarios del proyecto';
            throw new Error(message);
        }
    },

    // Obtener usuarios disponibles para asignar al proyecto
    getAvailableUsers: async () => {
        try {
            const response = await api.get('/users/available');
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al obtener usuarios disponibles';
            throw new Error(message);
        }
    },

    // ==================== NEW: FUNCIONES PARA RIESGO POR FECHAS ====================

    // NEW: Obtener análisis de riesgo por fechas de tareas
    getProjectsRiskAnalysis: async () => {
        try {
            const response = await api.get('/projects/risk-analysis');
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al obtener análisis de riesgo';
            throw new Error(message);
        }
    },

    // NEW: Obtener datos de riesgo para dashboard (versión resumida)
    getProjectsRiskForDashboard: async () => {
        try {
            console.log('📊 Llamando a API: /projects/risk-dashboard');
            const response = await api.get('/projects/risk-dashboard');
            console.log('✅ Respuesta recibida:', response.data);
            return response.data;
        } catch (error) {
            console.error('❌ Error en getProjectsRiskForDashboard:', error);
            const message = error.response?.data?.message || error.message || 'Error al obtener datos de riesgo para dashboard';
            throw new Error(message);
        }
    }
};

export default projectService;