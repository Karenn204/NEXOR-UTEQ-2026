// File: backend/src/routes/userRoutes.js
const express = require('express');
const { body, param, query } = require('express-validator');
const { 
  getAllUsers, 
  getUserById, 
  createUser, 
  updateUser, 
  deleteUser, 
  toggleUserStatus,
  changeUserPassword,
  getRoles,
  getAvailableUsersController
} = require('../controllers/userController');
const { handleValidationErrors } = require('../middlewares/validationMiddleware');
const authMiddleware = require('../middlewares/authMiddleware');
const { checkRole } = require('../middlewares/roleMiddleware');

// Crea una instancia del router de Express para definir rutas
const router = express.Router();

// 🔐 Middleware global: TODAS las rutas requieren usuario autenticado
// Verifica el token (JWT) y agrega req.user
router.use(authMiddleware);

// ❌ Antes aquí se validaban roles globalmente (bloqueaba TODO)
// Ahora se eliminó para manejar permisos por ruta
// router.use(checkRole(['Superadministrador', 'Administrador']));


// ================= VALIDACIONES =================

// 🧾 Validación para CREAR usuario
const validateUser = [
  // Valida nombre: requerido, longitud y solo letras
  body('nombre')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Nombre debe tener entre 1 y 100 caracteres')
    .matches(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/)
    .withMessage('Nombre solo puede contener letras y espacios'),

  // Valida apellido
  body('apellido')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Apellido debe tener entre 1 y 100 caracteres')
    .matches(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/)
    .withMessage('Apellido solo puede contener letras y espacios'),

  // Valida email
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Email debe ser válido'),

  // Valida teléfono (opcional)
  body('telefono')
    .optional()
    .isMobilePhone('es-MX')
    .withMessage('Teléfono debe ser un número válido'),

  // Valida rol (ID numérico)
  body('id_rol')
    .isInt({ min: 1 })
    .withMessage('Rol debe ser un número válido'),

  // Middleware que revisa errores y responde si hay fallos
  handleValidationErrors
];

// 🧾 Validación para ACTUALIZAR usuario (todos opcionales)
const validateUserUpdate = [
  body('nombre').optional().trim().isLength({ min: 1, max: 100 }),
  body('apellido').optional().trim().isLength({ min: 1, max: 100 }),
  body('email').optional().isEmail().normalizeEmail(),
  body('telefono').optional().isMobilePhone('es-MX'),
  body('id_rol').optional().isInt({ min: 1 }),
  handleValidationErrors
];


// ================= RUTAS =================

// 🔓 Ruta pública para usuarios autenticados (sin restricción de rol)
// Obtiene usuarios disponibles para asignar a proyectos
router.get('/available',
  getAvailableUsersController
);

// 🔓 Obtiene lista de roles del sistema
router.get('/roles',
  getRoles
);


// 🔒 RUTAS SOLO PARA ADMIN / SUPERADMIN

// 📄 Obtener lista de usuarios con filtros y paginación
router.get('/',
  checkRole(['Superadministrador', 'Administrador']), // valida rol
  query('page').optional().isInt({ min: 1 }), // página
  query('limit').optional().isInt({ min: 1, max: 100 }), // límite por página
  query('search').optional().trim().isLength({ max: 255 }), // búsqueda
  query('rol').optional().isInt({ min: 1 }), // filtro por rol
  query('activo').optional().isBoolean(), // filtro por estado
  handleValidationErrors,
  getAllUsers
);

// 🔍 Obtener un usuario por ID
router.get('/:id',
  checkRole(['Superadministrador', 'Administrador']),
  param('id').isInt({ min: 1 }), // valida ID
  handleValidationErrors,
  getUserById
);

// ➕ Crear nuevo usuario
router.post('/',
  checkRole(['Superadministrador', 'Administrador']),
  validateUser, // usa validaciones de creación
  createUser
);

// ✏️ Actualizar usuario existente
router.put('/:id',
  checkRole(['Superadministrador', 'Administrador']),
  param('id').isInt({ min: 1 }),
  validateUserUpdate, // validaciones opcionales
  updateUser
);

// ❌ Eliminar usuario
router.delete('/:id',
  checkRole(['Superadministrador', 'Administrador']),
  param('id').isInt({ min: 1 }),
  handleValidationErrors,
  deleteUser
);

// 🔄 Activar / desactivar usuario
router.patch('/:id/status',
  checkRole(['Superadministrador', 'Administrador']),
  param('id').isInt({ min: 1 }),
  body('activo').isBoolean(), // true o false
  handleValidationErrors,
  toggleUserStatus
);

// 🔑 Cambiar contraseña de usuario
router.patch('/:id/password',
  checkRole(['Superadministrador', 'Administrador']),
  param('id').isInt({ min: 1 }),
  body('newPassword')
    .isLength({ min: 8 }) // mínimo 8 caracteres
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/), // seguridad: mayúscula, minúscula y número
  handleValidationErrors,
  changeUserPassword
);

// Exporta el router para usarlo en app.js
module.exports = router;