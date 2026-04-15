// File: backend/src/middlewares/validationMiddleware.js
const { body, validationResult } = require('express-validator');
const { AppError } = require('../utils/errorHandler');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => error.msg);
    return next(new AppError(errorMessages.join(', '), 400));
  }
  next();
};

// NEW: Esta función valida que el correo tenga el dominio permitido
const isValidUteqEmail = (email) => {
  // Verifica que el email termine con @uteq.edu.mx
  return email && email.toLowerCase().endsWith('@uteq.edu.mx');
};

// NEW: Middleware personalizado para validar correo UTEQ
const validateUteqEmail = (field = 'email') => {
  return body(field)
    .isEmail()
    .withMessage('Formato de email no válido') // ✅ PUNTO 2: Validar formato correcto de email
    .normalizeEmail()
    .custom((value) => {
      if (!isValidUteqEmail(value)) {
        throw new Error('Solo se permiten correos institucionales @uteq.edu.mx'); // ✅ PUNTO 1: Validar que solo correos @uteq.edu.mx
      }
      return true;
    });
};

const validateLogin = [
  validateUteqEmail('email'), // ✅ PUNTO 1 y 2: Validación de correo UTEQ
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password debe tener al menos 6 caracteres'),
  handleValidationErrors
];

const validateRegister = [
  body('nombre')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Nombre debe tener entre 1 y 100 caracteres')
    .matches(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/)
    .withMessage('Nombre solo puede contener letras y espacios'),
  body('apellido')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Apellido debe tener entre 1 y 100 caracteres')
    .matches(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/)
    .withMessage('Apellido solo puede contener letras y espacios'),
  validateUteqEmail('email'), // NEW: Validación de correo UTEQ
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password debe tener al menos 8 caracteres')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password debe contener al menos una mayúscula, una minúscula y un número'),
  body('telefono')
    .optional()
    .isMobilePhone('es-MX')
    .withMessage('Teléfono debe ser un número válido'),
  body('id_rol')
    .isInt({ min: 1 })
    .withMessage('Rol debe ser un número válido'),
  handleValidationErrors
];

const validateVerifyEmail = [
    validateUteqEmail('email'), // ✅ PUNTO 1 y 2: Validación de correo UTEQ
  body('codigo')
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('Código debe ser de 6 dígitos'),
  handleValidationErrors
];

const validateResetPassword = [
    validateUteqEmail('email'), // ✅ PUNTO 1 y 2: Validación de correo UTEQ
  body('codigo')
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('Código debe ser de 6 dígitos'),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('Password debe tener al menos 8 caracteres')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password debe contener al menos una mayúscula, una minúscula y un número'),
  handleValidationErrors
];

// ✅ NUEVA VALIDACIÓN: Para endpoints que solo necesitan el email UTEQ
const validateEmailOnly = [
  validateUteqEmail('email'), // ✅ PUNTO 1 y 2: Validación de correo UTEQ
  handleValidationErrors
];

module.exports = {
  validateLogin,
  handleValidationErrors,
  validateRegister,
  validateVerifyEmail,
  validateResetPassword,
  validateEmailOnly, // ✅ Exportamos la nueva validación
  isValidUteqEmail // ✅ Exportamos la función por si se necesita en otros lugares
};