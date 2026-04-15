// File: backend/src/routes/authRoutes.js
const express = require('express');
const { body } = require('express-validator');
const { loginUser, registerUser, verifyEmail, sendVerificationCode, resendVerificationCode, forgotPassword, verifyResetCode, resetPassword,  } = require('../controllers/authController');
const { 
  validateLogin,
  validateRegister,
  validateVerifyEmail,
  handleValidationErrors,
  validateResetPassword,
  validateEmailOnly  // NEW: Importar el nuevo middleware
 } = require('../middlewares/validationMiddleware');

const router = express.Router();

// Ruta para login de usuario
router.post('/login', validateLogin, loginUser);
// Ruta para registro de usuario
router.post('/register', validateRegister, registerUser);
router.post('/verify-email', validateVerifyEmail, verifyEmail);

// NEW: Ruta para reenviar código de verificación - AHORA CON VALIDACIÓN UTEQ
router.post('/resend-verification',
    validateEmailOnly,  // NEW: Reemplaza la validación manual
    resendVerificationCode
);

// NEW: Ruta para recuperación de contraseña - AHORA CON VALIDACIÓN UTEQ
router.post('/forgot-password',
    validateEmailOnly,  // NEW: Reemplaza la validación manual
    forgotPassword
);

// NEW: Ruta para verificar código de recuperación - AHORA CON VALIDACIÓN UTEQ
router.post('/verify-reset-code',
    validateEmailOnly,  // NEW: Reemplaza la validación manual
    body('codigo').isLength({ min: 6, max: 6 }).isNumeric().withMessage('Código debe ser de 6 dígitos'),
    handleValidationErrors,
    verifyResetCode
);

router.post('/reset-password', validateResetPassword, resetPassword);

// NEW: Ruta para enviar código de verificación - AHORA CON VALIDACIÓN UTEQ
router.post('/send-verification-code',
    validateEmailOnly,  // NEW: Reemplaza la validación manual
    body('nombre').trim().isLength({min: 2}).withMessage('Nombre requerido'),
    handleValidationErrors,
    sendVerificationCode
);

module.exports = router;