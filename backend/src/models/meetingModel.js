// File: backend/src/models/meetingModel.js
const { executeQuery } = require('../config/database');

// Crear nueva reunión
const createMeeting = async (meetingData) => {
    const { titulo, descripcion, fecha_hora_inicio, fecha_hora_fin, enlace_reunion, 
            id_creador, id_proyecto, id_tipo_reunion, modo, ubicacion } = meetingData;
    
    const query = `
        INSERT INTO Reuniones 
        (titulo, descripcion, fecha_hora_inicio, fecha_hora_fin, enlace_reunion, 
         id_creador, id_proyecto, id_tipo_reunion, modo, ubicacion)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const result = await executeQuery(query, [
        titulo, descripcion, fecha_hora_inicio, fecha_hora_fin, enlace_reunion,
        id_creador, id_proyecto, id_tipo_reunion, modo, ubicacion
    ]);
    
    return result.insertId;
};

// Agregar participantes a la reunión
const addMeetingParticipants = async (meetingId, participantIds) => {
    const values = participantIds.map(userId => [meetingId, userId]);
    const placeholders = values.map(() => '(?, ?)').join(', ');
    
    const query = `
        INSERT INTO Reunion_Participantes (id_reunion, id_usuario)
        VALUES ${placeholders}
    `;
    
    const flatValues = values.flat();
    return await executeQuery(query, flatValues);
};

// Obtener reuniones donde el usuario está involucrado
const getUserMeetings = async (userId) => {
    const query = `
        SELECT DISTINCT
            r.id,
            r.titulo,
            r.descripcion,
            r.fecha_hora_inicio,
            r.fecha_hora_fin,
            r.enlace_reunion,
            r.estatus,
            r.modo,
            r.ubicacion,
            p.nombre as proyecto_nombre,
            CONCAT(u.nombre, ' ', u.apellido) as creador,
            tr.nombre_tipo as tipo_reunion,
            rp.asistencia_confirmada
        FROM Reuniones r
        LEFT JOIN Reunion_Participantes rp ON r.id = rp.id_reunion
        LEFT JOIN Proyectos p ON r.id_proyecto = p.id
        LEFT JOIN Usuarios u ON r.id_creador = u.id
        LEFT JOIN Tipos_Reunion tr ON r.id_tipo_reunion = tr.id
        WHERE r.id_creador = ? OR rp.id_usuario = ?
        ORDER BY r.fecha_hora_inicio ASC
    `;
    
    return await executeQuery(query, [userId, userId]);
};

// Obtener reuniones de un proyecto específico
const getProjectMeetings = async (projectId, userId) => {
    const query = `
        SELECT DISTINCT
            r.id,
            r.titulo,
            r.descripcion,
            r.fecha_hora_inicio,
            r.fecha_hora_fin,
            r.enlace_reunion,
            r.estatus,
            r.modo,
            r.ubicacion,
            CONCAT(u.nombre, ' ', u.apellido) as creador,
            tr.nombre_tipo as tipo_reunion,
            rp.asistencia_confirmada,
            CASE WHEN r.id_creador = ? THEN true ELSE false END as es_creador
        FROM Reuniones r
        LEFT JOIN Reunion_Participantes rp ON r.id = rp.id_reunion AND rp.id_usuario = ?
        LEFT JOIN Usuarios u ON r.id_creador = u.id
        LEFT JOIN Tipos_Reunion tr ON r.id_tipo_reunion = tr.id
        INNER JOIN Proyectos p ON r.id_proyecto = p.id
        WHERE r.id_proyecto = ? 
        AND (
            r.id_creador = ? 
            OR rp.id_usuario = ?
            OR p.id_administrador = ?
        )
        ORDER BY r.fecha_hora_inicio ASC
    `;
    
    return await executeQuery(query, [userId, userId, projectId, userId, userId, userId]);
};

// Obtener reunión por ID
const getMeetingById = async (meetingId, userId) => {
    const query = `
        SELECT DISTINCT
            r.id,
            r.titulo,
            r.descripcion,
            r.fecha_hora_inicio,
            r.fecha_hora_fin,
            r.enlace_reunion,
            r.estatus,
            r.modo,
            r.ubicacion,
            r.id_proyecto,
            p.nombre as proyecto_nombre,
            CONCAT(u.nombre, ' ', u.apellido) as creador,
            tr.nombre_tipo as tipo_reunion,
            tr.id as id_tipo_reunion,
            rp.asistencia_confirmada,
            CASE WHEN r.id_creador = ? THEN true ELSE false END as es_creador
        FROM Reuniones r
        LEFT JOIN Reunion_Participantes rp ON r.id = rp.id_reunion AND rp.id_usuario = ?
        LEFT JOIN Proyectos p ON r.id_proyecto = p.id
        LEFT JOIN Usuarios u ON r.id_creador = u.id
        LEFT JOIN Tipos_Reunion tr ON r.id_tipo_reunion = tr.id
        WHERE r.id = ? AND (r.id_creador = ? OR rp.id_usuario = ?)
    `;
    
    const results = await executeQuery(query, [userId, userId, meetingId, userId, userId]);
    return results[0];
};

// Obtener participantes de una reunión
const getMeetingParticipants = async (meetingId) => {
    const query = `
        SELECT 
            u.id,
            u.nombre,
            u.apellido,
            u.email,
            rp.asistencia_confirmada
        FROM Reunion_Participantes rp
        JOIN Usuarios u ON rp.id_usuario = u.id
        WHERE rp.id_reunion = ?
        ORDER BY u.nombre, u.apellido
    `;
    
    return await executeQuery(query, [meetingId]);
};

// Actualizar reunión
const updateMeeting = async (meetingId, meetingData) => {
    const { titulo, descripcion, fecha_hora_inicio, fecha_hora_fin, enlace_reunion,
            id_tipo_reunion, estatus, modo, ubicacion } = meetingData;
    
    const query = `
        UPDATE Reuniones 
        SET titulo = ?, descripcion = ?, fecha_hora_inicio = ?, fecha_hora_fin = ?,
            enlace_reunion = ?, id_tipo_reunion = ?, estatus = ?, modo = ?, ubicacion = ?
        WHERE id = ?
    `;
    
    return await executeQuery(query, [
        titulo, descripcion, fecha_hora_inicio, fecha_hora_fin, enlace_reunion,
        id_tipo_reunion, estatus, modo, ubicacion, meetingId
    ]);
};

// Eliminar reunión
const deleteMeeting = async (meetingId) => {
    const query = 'DELETE FROM Reuniones WHERE id = ?';
    return await executeQuery(query, [meetingId]);
};

// Obtener usuarios involucrados en un proyecto y el administrador del proyecto
const getProjectUsers = async (projectId) => {
    // Primero, obtener el administrador del proyecto (dueño)
    const projectAdminQuery = `
        SELECT 
            u.id,
            u.nombre,
            u.apellido,
            u.email,
            'Administrador' as nombre_rol,
            2 as id_rol
        FROM Usuarios u
        INNER JOIN Proyectos p ON u.id = p.id_administrador
        WHERE p.id = ?
    `;
    
    // Segundo, obtener todos los usuarios asignados al proyecto (Proyecto_Usuarios)
    const assignedUsersQuery = `
        SELECT DISTINCT
            u.id,
            u.nombre,
            u.apellido,
            u.email,
            COALESCE(r.nombre_rol, 
                CASE 
                    WHEN u.id_rol = 2 THEN 'Administrador'
                    WHEN u.id_rol = 5 THEN 'Lider'
                    ELSE 'Colaborador'
                END
            ) as nombre_rol,
            u.id_rol
        FROM Usuarios u
        INNER JOIN Proyecto_Usuarios pu ON u.id = pu.id_usuario
        LEFT JOIN Roles r ON u.id_rol = r.id
        WHERE pu.id_proyecto = ?
    `;
    
    // Tercero, obtener usuarios con rol Administrador (id_rol = 2) que no estén en las listas anteriores
    const adminUsersQuery = `
        SELECT 
            u.id,
            u.nombre,
            u.apellido,
            u.email,
            'Administrador' as nombre_rol,
            2 as id_rol
        FROM Usuarios u
        WHERE u.id_rol = 2
          AND u.id NOT IN (
              SELECT id_usuario FROM Proyecto_Usuarios WHERE id_proyecto = ?
          )
          AND u.id NOT IN (
              SELECT id_administrador FROM Proyectos WHERE id = ?
          )
    `;
    
    const [projectAdmin, assignedUsers, globalAdmins] = await Promise.all([
        executeQuery(projectAdminQuery, [projectId]),
        executeQuery(assignedUsersQuery, [projectId]),
        executeQuery(adminUsersQuery, [projectId, projectId])
    ]);
    
    // Combinar todos los usuarios
    const allUsers = [...assignedUsers];
    
    // Agregar administrador del proyecto si no está ya
    if (projectAdmin.length > 0 && !allUsers.some(u => u.id === projectAdmin[0].id)) {
        allUsers.push(projectAdmin[0]);
    }
    
    // Agregar administradores globales si no están ya
    for (const admin of globalAdmins) {
        if (!allUsers.some(u => u.id === admin.id)) {
            allUsers.push(admin);
        }
    }
    
    // Ordenar: Administradores primero (id_rol = 2), luego Líderes (id_rol = 5), luego otros
    allUsers.sort((a, b) => {
        // Priorizar Administradores (id_rol = 2)
        if (a.id_rol === 2 && b.id_rol !== 2) return -1;
        if (a.id_rol !== 2 && b.id_rol === 2) return 1;
        // Luego Líderes (id_rol = 5)
        if (a.id_rol === 5 && b.id_rol !== 5) return -1;
        if (a.id_rol !== 5 && b.id_rol === 5) return 1;
        // Luego por nombre
        return (a.nombre || '').localeCompare(b.nombre || '');
    });
    
    console.log(`👥 Usuarios encontrados para proyecto ${projectId}: ${allUsers.length}`);
    console.log('📋 Roles incluidos:', [...new Set(allUsers.map(u => u.nombre_rol))]);
    console.log('👤 Administradores:', allUsers.filter(u => u.id_rol === 2).map(u => `${u.nombre} ${u.apellido}`));
    
    return allUsers;
};

// Obtener tipos de reunión
const getMeetingTypes = async () => {
    const query = 'SELECT id, nombre_tipo, descripcion FROM Tipos_Reunion ORDER BY nombre_tipo';
    return await executeQuery(query);
};

// Confirmar asistencia
const confirmAttendance = async (meetingId, userId) => {
    const query = `
        UPDATE Reunion_Participantes 
        SET asistencia_confirmada = true
        WHERE id_reunion = ? AND id_usuario = ?
    `;
    
    return await executeQuery(query, [meetingId, userId]);
};

// Eliminar participantes actuales de la reunión
const removeMeetingParticipants = async (meetingId) => {
    const query = 'DELETE FROM Reunion_Participantes WHERE id_reunion = ?';
    return await executeQuery(query, [meetingId]);
};

module.exports = {
    createMeeting,
    addMeetingParticipants,
    getUserMeetings,
    getProjectMeetings,
    getMeetingById,
    getMeetingParticipants,
    updateMeeting,
    deleteMeeting,
    getProjectUsers,
    getMeetingTypes,
    confirmAttendance,
    removeMeetingParticipants
};