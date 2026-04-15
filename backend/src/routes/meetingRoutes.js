// File: backend/src/routes/meetingRoutes.js
const express = require('express');
const {
    createMeeting,
    getMyMeetings,
    getProjectMeetings,
    getMeetingById,
    updateMeeting,
    deleteMeeting,
    getProjectUsers,
    getMeetingTypes,
    confirmAttendance
} = require('../controllers/meetingController');
const authMiddleware = require('../middlewares/authMiddleware');
const { checkRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Obtener tipos de reunión
router.get('/types', authMiddleware, getMeetingTypes);

// Obtener reuniones del usuario autenticado
router.get('/my-meetings', 
    authMiddleware,
    checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador', 'Cliente']),
    getMyMeetings
);
/*
// Obtener usuarios de un proyecto específico
router.get('/project/:projectId/users',
    authMiddleware,
    checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador', 'Cliente']),
    getProjectUsers
);

// Obtener reuniones de un proyecto específico
router.get('/project/:projectId',
    authMiddleware,
    checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador', 'Cliente']),
    getProjectMeetings
);*/

//TEMPORAL
// Obtener usuarios de un proyecto específico
router.get('/project/:projectId/users',
    authMiddleware,
    getProjectUsers
);

// Obtener reuniones de un proyecto específico
router.get('/project/:projectId',
    authMiddleware,
    getProjectMeetings
);
//TEMPORAL-------------------------------------------

// Crear nueva reunión (solo administradores)
router.post('/',
    authMiddleware,
    checkRole(['Superadministrador','Administrador', 'Lider']),
    createMeeting
);

// Obtener reunión específica por ID
router.get('/:id',
    authMiddleware,
    checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador', 'Cliente']),
    getMeetingById
);

// Actualizar reunión (solo administradores)
router.put('/:id',
    authMiddleware,
    checkRole(['Superadministrador','Administrador', 'Lider']),
    updateMeeting
);

// Eliminar reunión (solo administradores)
router.delete('/:id',
    authMiddleware,
    checkRole(['Superadministrador','Administrador', 'Lider']),
    deleteMeeting
);

// Confirmar asistencia a reunión
router.patch('/:id/confirm-attendance',
    authMiddleware,
    checkRole(['Superadministrador','Administrador', 'Lider', 'Colaborador', 'Cliente']),
    confirmAttendance
);

module.exports = router;