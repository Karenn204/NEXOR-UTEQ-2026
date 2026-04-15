// File: frontend/src/services/meetingService.js

const API_BASE_URL = 'http://localhost:3000/api/v1';

// ✅ Función auxiliar para manejar respuestas
const handleResponse = async (response, url) => {
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error(`❌ [MEETINGS] Error ${response.status} en ${url}:`, errorData);
        throw new Error(errorData.message || `Error HTTP ${response.status}`);
    }
    return response.json();
};

// ✅ Función para obtener headers (acepta token opcional)
const getAuthHeaders = (providedToken = null) => {
    // Priorizar token proporcionado
    let token = providedToken;
    
    if (!token) {
        // Si no, buscar en storages
        token = localStorage.getItem('token');
        if (!token) {
            token = sessionStorage.getItem('token');
        }
    }
    
    console.log('🔑 [MEETINGS] Token usado:', token ? 'SÍ' : 'NO');
    if (token) {
        console.log('🔑 [MEETINGS] Token:', token.substring(0, 50) + '...');
    }
    
    return {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : ''
    };
};

const meetingService = {
    // Obtener reuniones de un proyecto específico
    getProjectMeetings: async (projectId, cachedToken = null) => {
        try {
            console.log(`🔄 [MEETINGS] Obteniendo reuniones para proyecto: ${projectId}`);
            const response = await fetch(`${API_BASE_URL}/meetings/project/${projectId}`, {
                method: 'GET',
                headers: getAuthHeaders(cachedToken)
            });
            return await handleResponse(response, `getProjectMeetings/${projectId}`);
        } catch (error) {
            console.error(`❌ [MEETINGS] Error:`, error);
            throw new Error(error.message || 'Error al obtener reuniones del proyecto');
        }
    },

    // Obtener usuarios involucrados en un proyecto
    getProjectUsers: async (projectId, cachedToken = null) => {
        try {
            console.log(`👥 [MEETINGS] Obteniendo usuarios para proyecto: ${projectId}`);
            const response = await fetch(`${API_BASE_URL}/meetings/project/${projectId}/users`, {
                method: 'GET',
                headers: getAuthHeaders(cachedToken)
            });
            return await handleResponse(response, `getProjectUsers/${projectId}`);
        } catch (error) {
            console.error(`❌ [MEETINGS] Error:`, error);
            throw new Error(error.message || 'Error al obtener usuarios del proyecto');
        }
    },

    // Crear nueva reunión
    createMeeting: async (meetingData, cachedToken = null) => {
        try {
            console.log('📝 [MEETINGS] Creando reunión...');
            const response = await fetch(`${API_BASE_URL}/meetings`, {
                method: 'POST',
                headers: getAuthHeaders(cachedToken),
                body: JSON.stringify(meetingData)
            });
            return await handleResponse(response, 'createMeeting');
        } catch (error) {
            console.error('❌ [MEETINGS] Error al crear reunión:', error);
            throw new Error(error.message || 'Error al crear reunión');
        }
    },

    // Obtener reuniones del usuario
    getMyMeetings: async (cachedToken = null) => {
        try {
            console.log('📋 [MEETINGS] Obteniendo mis reuniones...');
            const response = await fetch(`${API_BASE_URL}/meetings/my-meetings`, {
                method: 'GET',
                headers: getAuthHeaders(cachedToken)
            });
            return await handleResponse(response, 'getMyMeetings');
        } catch (error) {
            console.error('❌ [MEETINGS] Error al obtener reuniones:', error);
            throw new Error(error.message || 'Error al obtener reuniones');
        }
    },

    // Obtener una reunión específica por ID
    getMeetingById: async (meetingId, cachedToken = null) => {
        try {
            console.log(`🔍 [MEETINGS] Obteniendo reunión: ${meetingId}`);
            const response = await fetch(`${API_BASE_URL}/meetings/${meetingId}`, {
                method: 'GET',
                headers: getAuthHeaders(cachedToken)
            });
            return await handleResponse(response, `getMeetingById/${meetingId}`);
        } catch (error) {
            console.error(`❌ [MEETINGS] Error al obtener reunión ${meetingId}:`, error);
            throw new Error(error.message || 'Error al obtener reunión');
        }
    },

    // Actualizar reunión
    updateMeeting: async (meetingId, meetingData, cachedToken = null) => {
        try {
            console.log(`✏️ [MEETINGS] Actualizando reunión: ${meetingId}`);
            const response = await fetch(`${API_BASE_URL}/meetings/${meetingId}`, {
                method: 'PUT',
                headers: getAuthHeaders(cachedToken),
                body: JSON.stringify(meetingData)
            });
            return await handleResponse(response, `updateMeeting/${meetingId}`);
        } catch (error) {
            console.error(`❌ [MEETINGS] Error al actualizar reunión ${meetingId}:`, error);
            throw new Error(error.message || 'Error al actualizar reunión');
        }
    },

    // Eliminar reunión
    deleteMeeting: async (meetingId, cachedToken = null) => {
        try {
            console.log(`🗑️ [MEETINGS] Eliminando reunión: ${meetingId}`);
            const response = await fetch(`${API_BASE_URL}/meetings/${meetingId}`, {
                method: 'DELETE',
                headers: getAuthHeaders(cachedToken)
            });
            return await handleResponse(response, `deleteMeeting/${meetingId}`);
        } catch (error) {
            console.error(`❌ [MEETINGS] Error al eliminar reunión ${meetingId}:`, error);
            throw new Error(error.message || 'Error al eliminar reunión');
        }
    },

    // Obtener tipos de reunión
    getMeetingTypes: async (cachedToken = null) => {
        try {
            console.log('📚 [MEETINGS] Obteniendo tipos de reunión...');
            const response = await fetch(`${API_BASE_URL}/meetings/types`, {
                method: 'GET',
                headers: getAuthHeaders(cachedToken)
            });
            return await handleResponse(response, 'getMeetingTypes');
        } catch (error) {
            console.error('❌ [MEETINGS] Error al obtener tipos de reunión:', error);
            throw new Error(error.message || 'Error al obtener tipos de reunión');
        }
    },

    // Confirmar asistencia a reunión
    confirmAttendance: async (meetingId, cachedToken = null) => {
        try {
            console.log(`✅ [MEETINGS] Confirmando asistencia a reunión: ${meetingId}`);
            const response = await fetch(`${API_BASE_URL}/meetings/${meetingId}/confirm-attendance`, {
                method: 'PATCH',
                headers: getAuthHeaders(cachedToken)
            });
            return await handleResponse(response, `confirmAttendance/${meetingId}`);
        } catch (error) {
            console.error(`❌ [MEETINGS] Error al confirmar asistencia a reunión ${meetingId}:`, error);
            throw new Error(error.message || 'Error al confirmar asistencia');
        }
    },
};

export default meetingService;