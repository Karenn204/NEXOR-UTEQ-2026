// File: frontend/src/services/dashboardService.js
import api from './axiosConfig';

// NEW: Eliminadas las líneas de creación de axios (API_BASE_URL, create, interceptor)
// NEW: Todo esto ahora se maneja desde axiosConfig.js

const dashboardService = {
  // Obtener resumen general del administrador
  getGeneralSummary: async () => {
    try {
      // NEW: Usa api de axiosConfig (token se agrega automáticamente)
      const response = await api.get('/dashboard/summary');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener resumen general';
      throw new Error(message);
    }
  },

  // Obtener distribución de estados de proyectos
  getProjectsStatusDistribution: async () => {
    try {
      const response = await api.get('/dashboard/projects-status');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener estados de proyectos';
      throw new Error(message);
    }
  },

  // Obtener distribución de riesgo de proyectos
  getProjectsRiskDistribution: async () => {
    try {
      const response = await api.get('/dashboard/projects-risk');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener riesgos de proyectos';
      throw new Error(message);
    }
  },

  // Obtener proyectos por portafolio
  getProjectsByPortfolio: async () => {
    try {
      const response = await api.get('/dashboard/projects-by-portfolio');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener proyectos por portafolio';
      throw new Error(message);
    }
  },

  // Obtener distribución de estados de tareas
  getTasksStatusDistribution: async (projectId = null) => {
    try {
      const params = projectId ? { projectId } : {};
      const response = await api.get('/dashboard/tasks-status', { params });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener estados de tareas';
      throw new Error(message);
    }
  },

  // Obtener distribución de prioridad de tareas
  getTasksPriorityDistribution: async () => {
    try {
      const response = await api.get('/dashboard/tasks-priority');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener prioridades de tareas';
      throw new Error(message);
    }
  },

  // Obtener proyectos con más tareas pendientes
  getProjectsWithPendingTasks: async () => {
    try {
      const response = await api.get('/dashboard/projects-pending-tasks');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener proyectos con tareas pendientes';
      throw new Error(message);
    }
  },

  // Obtener documentos pendientes de firma
  getPendingDocuments: async () => {
    try {
      const response = await api.get('/dashboard/pending-documents');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener documentos pendientes';
      throw new Error(message);
    }
  },

  // Obtener reuniones agendadas
  getScheduledMeetings: async (period = 'today') => {
    try {
      const response = await api.get('/dashboard/scheduled-meetings', { 
        params: { period } 
      });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener reuniones agendadas';
      throw new Error(message);
    }
  },

  // Obtener KPIs por período
  getKPIsByPeriod: async (days = 30) => {
    try {
      const response = await api.get('/dashboard/kpis', { 
        params: { days } 
      });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener KPIs';
      throw new Error(message);
    }
  }
};

export default dashboardService;