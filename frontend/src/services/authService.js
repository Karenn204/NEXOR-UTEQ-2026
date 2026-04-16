// File: frontend/src/services/authService.js
import api from './axiosConfig';

const authService = {

  // Funciones de autenticación

  login: async (credentials) => {
    try {
      const response = await api.post('/auth/login', credentials);
      const data = response.data;

      // Guardar token en localStorage Y sessionStorage
      if (data.data.token) {
        // ✅ Guardar en localStorage
        localStorage.setItem('token', data.data.token);
        localStorage.setItem('user', JSON.stringify(data.data.user));
        
        // ✅ NUEVO: Guardar también en sessionStorage como respaldo
        sessionStorage.setItem('token', data.data.token);
        sessionStorage.setItem('user', JSON.stringify(data.data.user));

        console.log('✅ Token guardado en localStorage y sessionStorage');
        console.log('Token:', data.data.token);
        console.log('User:', data.data.user);
         
            // ✅ VER EL TOKEN AQUÍ
            console.log('🔑 TOKEN RECIBIDO:', data.data.token);
            console.log('📦 TOKEN COMPLETO:', data.data.token);
            console.log('👤 USUARIO:', data.data.user);
            
            localStorage.setItem('token', data.data.token);
            localStorage.setItem('user', JSON.stringify(data.data.user));
            
            // ✅ VERIFICAR QUE SE GUARDÓ
            console.log('💾 Token guardado en localStorage:', localStorage.getItem('token'));
      
      }

      return data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error de conexión';
      throw new Error(message);
    }
  },

  logout: () => {
    // ✅ Limpiar ambos storages
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
  },

  getToken: () => {
    // ✅ Intentar obtener de localStorage, si no, de sessionStorage
    let token = localStorage.getItem('token');
    if (!token) {
      token = sessionStorage.getItem('token');
      if (token) {
        console.log('🔄 Token recuperado de sessionStorage');
        // Restaurar en localStorage
        localStorage.setItem('token', token);
      }
    }
    return token;
  },

  getUser: () => {
    // ✅ Intentar obtener de localStorage, si no, de sessionStorage
    let user = localStorage.getItem('user');
    if (!user) {
      user = sessionStorage.getItem('user');
      if (user) {
        console.log('🔄 User recuperado de sessionStorage');
        localStorage.setItem('user', user);
      }
    }
    return user ? JSON.parse(user) : null;
  },

  isAuthenticated: () => {
    const token = authService.getToken();
    return !!token;
  },

  //Funciones para registro y verificación de email

  register: async (userData) => {
    try {
        const response = await api.post('/auth/register', userData);
        return response.data;
    } catch (error) {
        const message = error.response?.data?.message || error.message || 'Error en registro';
        throw new Error(message);
    }
},

  verifyEmail: async (email, codigo) => {
    try {
      const response = await api.post('/auth/verify-email', { email, codigo });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error en verificación';
      throw new Error(message);
    }
  },

  sendVerificationCode: async (data) => {
    try {
        const response = await api.post('/auth/send-verification-code', data);
        return response.data;
    } catch (error) {
        const message = error.response?.data?.message || error.message || 'Error al enviar código';
        throw new Error(message);
    }
},

  resendVerificationCode: async (email) => {
    try {
      const response = await api.post('/auth/resend-verification', { email });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al reenviar código';
      throw new Error(message);
    }
  },

  // Funciones para recuperación de contraseña

  forgotPassword: async (email) => {
    try {
      const response = await api.post('/auth/forgot-password', { email });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al solicitar recuperación';
      throw new Error(message);
    }
  },

  verifyResetCode: async (email, codigo) => {
    try {
      const response = await api.post('/auth/verify-reset-code', { email, codigo });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al verificar código';
      throw new Error(message);
    }
  },

  resetPassword: async (email, codigo, newPassword) => {
    try {
      const response = await api.post('/auth/reset-password', {
        email,
        codigo,
        newPassword
      });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Error al restablecer contraseña';
      throw new Error(message);
    }
  }

};

export default authService;