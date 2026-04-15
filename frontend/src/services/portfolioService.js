// File: frontend/src/services/portfolioService.js
import api from './axiosConfig';

// NEW: Eliminadas las líneas de creación de axios (API_BASE_URL, create, interceptor)
// NEW: Todo esto ahora se maneja desde axiosConfig.js

const portfolioService = {
    // Obtener todos los portafolios con paginación y filtros
    getPortfolios: async (page = 1, limit = 10, filters = {}) => {
        try {
            const params = new URLSearchParams({
                page: page.toString(),
                limit: limit.toString(),
                ...filters
            });

            // NEW: Usa api de axiosConfig (token se agrega automáticamente)
            const response = await api.get(`/portfolios?${params}`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al obtener portafolios';
            throw new Error(message);
        }
    },

    // Obtener portafolio por ID
    getPortfolioById: async (id) => {
        try {
            const response = await api.get(`/portfolios/${id}`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al obtener portafolio';
            throw new Error(message);
        }
    },

    // Crear nuevo portafolio
    createPortfolio: async (portfolioData) => {
        try {
            const response = await api.post('/portfolios', portfolioData);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al crear portafolio';
            throw new Error(message);
        }
    },

    // Actualizar portafolio
    updatePortfolio: async (id, portfolioData) => {
        try {
            const response = await api.put(`/portfolios/${id}`, portfolioData);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al actualizar portafolio';
            throw new Error(message);
        }
    },

    // Eliminar portafolio
    deletePortfolio: async (id) => {
        try {
            const response = await api.delete(`/portfolios/${id}`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Error al eliminar portafolio';
            throw new Error(message);
        }
    }
};

export default portfolioService;