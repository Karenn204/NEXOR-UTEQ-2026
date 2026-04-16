// File: backend/src/routes/documentRoutes.js
const express = require('express');
const multer = require('multer');
const {
  getProjectUsers,
  uploadDocument,
  uploadNewVersion,
  getDocumentsByProject,
  getFirmantesByVersion,
  updateVersionFirmantes,
  signDocument,
  rejectDocument,
  getVersionHistory,
  deleteDocument,
  getListaMaestra
} = require('../controllers/documentController');
const authMiddleware = require('../middlewares/authMiddleware');
const { checkRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Configuración de multer para archivos temporales
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos PDF e imágenes'), false);
    }
  }
});

// ==================== RUTAS DE USUARIOS ====================
router.get('/project-users/:projectId',
  authMiddleware,
  checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador', 'Cliente']),
  getProjectUsers
);

// ==================== RUTAS DE DOCUMENTOS ====================
// Subir nuevo documento
router.post('/upload',
  authMiddleware,
  checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador']),
  upload.single('documento'),
  uploadDocument
);

// Subir nueva versión
router.post('/upload-version',
  authMiddleware,
  checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador']),
  upload.single('documento'),
  uploadNewVersion
);

// Obtener documentos de un proyecto
router.get('/project/:id',
  authMiddleware,
  checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador', 'Cliente']),
  getDocumentsByProject
);

// Eliminar documento (soft delete)
router.delete('/:id',
  authMiddleware,
  checkRole(['Administrador', 'Lider']),
  deleteDocument
);

// ==================== RUTAS DE VERSIONES ====================
// Obtener historial de versiones
router.get('/versiones/:documentId',
  authMiddleware,
  checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador', 'Cliente']),
  getVersionHistory
);

// ==================== RUTAS DE FIRMANTES ====================
// Obtener firmantes de una versión (GET) - USANDO PLURAL para consistencia
router.get('/versions/:id/firmantes',
  authMiddleware,
  checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador', 'Cliente']),
  getFirmantesByVersion
);

// NEW: Actualizar firmantes de una versión (PUT)
router.put('/versions/:id/firmantes',
  authMiddleware,
  checkRole(['Superadministrador','Administrador', 'Lider']), // Solo admins y líderes
  updateVersionFirmantes
);

// ==================== RUTAS DE FIRMA Y RECHAZO ====================
// Firmar documento
router.post('/sign/:id',
  authMiddleware,
  checkRole(['Superadministrador','Administrador', 'Cliente', 'Colaborador']),
  upload.single('firma'),
  signDocument
);

// Rechazar documento
router.post('/reject/:id',
  authMiddleware,
  checkRole(['Superadministrador','Administrador', 'Cliente', 'Colaborador']),
  rejectDocument
);

// ==================== RUTAS DE LISTA MAESTRA ====================
router.get('/lista-maestra/:projectId',
  authMiddleware,
  checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador', 'Cliente']),
  getListaMaestra
);

module.exports = router;