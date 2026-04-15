// File: frontend/src/services/superadminMetricsService.js
import api from './axiosConfig';

// NEW: Todo esto ahora se maneja desde axiosConfig.js

const superadminMetricsService = {
  // Obtener resumen general global
  getGeneralSummary: async () => {
    try {
      // NEW: Usa api de axiosConfig (token se agrega automáticamente)
      const response = await api.get('/superadmin-metrics/summary');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener resumen general global';
      throw new Error(message);
    }
  },

  // Obtener distribución de estados de proyectos (global)
  getProjectsStatusDistribution: async () => {
    try {
      const response = await api.get('/superadmin-metrics/projects-status');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener estados globales de proyectos';
      throw new Error(message);
    }
  },

  // Obtener distribución de riesgo de proyectos (global)
  getProjectsRiskDistribution: async () => {
    try {
      const response = await api.get('/superadmin-metrics/projects-risk');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener riesgos globales de proyectos';
      throw new Error(message);
    }
  },

  // Obtener proyectos por portafolio (global)
  getProjectsByPortfolio: async () => {
    try {
      const response = await api.get('/superadmin-metrics/projects-by-portfolio');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener proyectos por portafolio globales';
      throw new Error(message);
    }
  },

  // Obtener distribución de estados de tareas (global)
  getTasksStatusDistribution: async () => {
    try {
      const response = await api.get('/superadmin-metrics/tasks-status');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener estados globales de tareas';
      throw new Error(message);
    }
  },

  // Obtener distribución de prioridad de tareas (global)
  getTasksPriorityDistribution: async () => {
    try {
      const response = await api.get('/superadmin-metrics/tasks-priority');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener prioridades globales de tareas';
      throw new Error(message);
    }
  },

  // Obtener proyectos con más tareas pendientes (global)
  getProjectsWithPendingTasks: async () => {
    try {
      const response = await api.get('/superadmin-metrics/projects-pending-tasks');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener proyectos globales con tareas pendientes';
      throw new Error(message);
    }
  },

  // Obtener documentos pendientes de firma (global)
  getPendingDocuments: async () => {
    try {
      const response = await api.get('/superadmin-metrics/pending-documents');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener documentos pendientes globales';
      throw new Error(message);
    }
  },

  // Obtener reuniones agendadas (global)
  getScheduledMeetings: async (period = 'today') => {
    try {
      const response = await api.get('/superadmin-metrics/scheduled-meetings', {
        params: { period }
      });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener reuniones agendadas globales';
      throw new Error(message);
    }
  },

  // Obtener KPIs por período (global)
  getKPIsByPeriod: async (days = 30) => {
    try {
      const response = await api.get('/superadmin-metrics/kpis', {
        params: { days }
      });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener KPIs globales';
      throw new Error(message);
    }
  },

  // NEW: Función para obtener el avance por portafolio (para la tabla adicional)
  getProjectsProgress: async () => {
    try {
      const response = await api.get('/superadmin-metrics/projects-progress');
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al obtener avance de proyectos';
      throw new Error(message);
    }
  }

};



export default superadminMetricsService;