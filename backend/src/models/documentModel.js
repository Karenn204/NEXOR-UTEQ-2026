// File: backend/src/models/documentModel.js
const { executeQuery } = require('../config/database');

// Obtener usuarios del proyecto para firmantes
const getProjectUsers = async (projectId) => {
  const query = `
    SELECT DISTINCT 
      u.id,
      CONCAT(u.nombre, ' ', u.apellido) as nombre_completo,
      u.email,
      r.nombre_rol
    FROM Usuarios u
    JOIN Proyecto_Usuarios pu ON u.id = pu.id_usuario
    JOIN Roles r ON u.id_rol = r.id
    WHERE pu.id_proyecto = ? AND r.nombre_rol IN ('Administrador', 'Cliente', 'Colaborador')
    ORDER BY u.nombre, u.apellido
  `;
  return await executeQuery(query, [projectId]);
};

// NEW: Crear documento con id_tarea opcional (para vincular documentos a tareas específicas)
// backend/src/models/documentModel.js

// ✅ VERSIÓN CORREGIDA - Usando executeQuery
// backend/src/models/documentModel.js

const createDocument = async ({ 
    nombre_documento, 
    id_proyecto, 
    id_creado_por,
    id_tarea = null  
}) => {
    try {
        console.log('📝 Creando documento:', { 
            nombre_documento, 
            id_proyecto, 
            id_creado_por, 
            id_tarea 
        });
        
        const result = await executeQuery(
            `INSERT INTO documentos (
                nombre_documento, 
                id_proyecto, 
                id_creado_por,
                id_tarea,
                fecha_creacion
            ) VALUES (?, ?, ?, ?, NOW())`,
            [nombre_documento, id_proyecto, id_creado_por, id_tarea]
        );
        
        console.log('✅ Documento creado con ID:', result.insertId);
        return result.insertId;
    } catch (error) {
        console.error('❌ Error en createDocument:', error);
        throw error;
    }
};

// Crear versión de documento
const createDocumentVersion = async (data) => {
  const query = `
    INSERT INTO Documento_Versiones 
    (id_documento, numero_version, ruta_archivo, tipo_mime, cambios_realizados, id_subido_por)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  const result = await executeQuery(query, [
    data.id_documento, data.numero_version, data.ruta_archivo,
    data.tipo_mime, data.cambios_realizados, data.id_subido_por
  ]);
  return result.insertId;
};

// Asignar firmantes a una versión (fix SQL syntax)
// NEW: Mejorada para manejar diferentes formatos de entrada y agregar valores por defecto
const assignFirmantes = async (versionId, firmantes) => {
  // NEW: Validación mejorada
  if (!firmantes || !firmantes.length) {
    console.log('⚠️ assignFirmantes: No hay firmantes para asignar');
    return;
  }
  
  // NEW: Asegurar que firmantes es un array de números/IDs
  const firmantesIds = firmantes.map(f => {
    const id = parseInt(f);
    if (isNaN(id)) {
      console.error('❌ assignFirmantes: ID de firmante inválido:', f);
      throw new Error(`ID de firmante inválido: ${f}`);
    }
    return id;
  });
  
  // NEW: Log para depuración
  console.log('📝 assignFirmantes - Version ID:', versionId);
  console.log('📝 assignFirmantes - Firmantes IDs a insertar:', firmantesIds);
  
  // NEW: Crear placeholders para la consulta
  const valuesPlaceholders = firmantesIds.map(() => '(?, ?, false, false)').join(', ');
  const values = [];
  firmantesIds.forEach(userId => {
    values.push(versionId, userId);
  });
  
  // NEW: Query mejorada con valores por defecto para firmado y rechazo
  const query = `
    INSERT INTO Firmantes_Documento (id_documento_version, id_usuario, firmado, rechazo)
    VALUES ${valuesPlaceholders}
  `;
  
  // NEW: Log de la consulta para depuración
  console.log('🔍 assignFirmantes - Query:', query);
  console.log('🔍 assignFirmantes - Values:', values);
  
  try {
    const result = await executeQuery(query, values);
    console.log('✅ assignFirmantes - Firmantes insertados correctamente:', result);
    return result;
  } catch (error) {
    console.error('❌ assignFirmantes - Error al insertar firmantes:', error);
    throw error;
  }
};

// Obtener siguiente número de versión
const getNextVersionNumber = async (documentId) => {
  const query = `
    SELECT COALESCE(MAX(numero_version), 0) + 1 as next_version
    FROM Documento_Versiones
    WHERE id_documento = ?
  `;
  const result = await executeQuery(query, [documentId]);
  return result[0].next_version;
};

// Obtener documentos del proyecto (agrega total firmantes y firmados)
// NEW: Versión CORREGIDA con JOIN en lugar de subconsultas (más confiable)
const getDocumentsByProject = async (projectId, userId, userRole) => {
  let query = `
    SELECT 
      d.id,
      d.nombre_documento,
      d.id_tarea,
      dv.id as version_id,
      dv.numero_version,
      dv.ruta_archivo,
      dv.estatus,
      dv.fecha_subida,
      dv.cambios_realizados,
      dv.comentario_rechazo,
      CONCAT(u.nombre, ' ', u.apellido) as subido_por,
      t.nombre as tarea_nombre,
      t.estatus as tarea_estatus,
      CASE 
        WHEN fd.id_usuario IS NOT NULL AND fd.firmado = 0 AND fd.rechazo = 0 THEN true
        ELSE false 
      END as puede_firmar,
      COALESCE(fd.firmado, 0) as firmado,
      COALESCE(fd.rechazo, 0) as rechazo,
      COALESCE(firmantes_stats.total_firmantes, 0) as total_firmantes,
      COALESCE(firmantes_stats.firmados_count, 0) as firmados
    FROM Documentos d
    INNER JOIN Documento_Versiones dv ON d.id = dv.id_documento
    INNER JOIN Usuarios u ON dv.id_subido_por = u.id
     LEFT JOIN tareas t ON d.id_tarea = t.id
    LEFT JOIN Firmantes_Documento fd ON dv.id = fd.id_documento_version AND fd.id_usuario = ?
    LEFT JOIN (
      SELECT 
        id_documento_version,
        COUNT(*) as total_firmantes,
        SUM(CASE WHEN firmado = 1 THEN 1 ELSE 0 END) as firmados_count
      FROM Firmantes_Documento
      GROUP BY id_documento_version
    ) firmantes_stats ON dv.id = firmantes_stats.id_documento_version
    WHERE d.id_proyecto = ?
      AND d.eliminado = false
      AND dv.id = (
        SELECT MAX(dv2.id) 
        FROM Documento_Versiones dv2 
        WHERE dv2.id_documento = d.id
      )
  `;

  const params = [userId, projectId];
  
  // Aplicar filtros según el rol
  if (userRole === 'Lider') {
    query += ` AND (dv.id_subido_por = ? OR fd.id_usuario = ?)`;
    params.push(userId, userId);
  } 
  else if (userRole === 'Cliente') {
    query += ` AND fd.id_usuario IS NOT NULL`;
  }
  else if (userRole === 'Colaborador') {
    // ✅ CORRECCIÓN: Colaborador ve documentos que subió O donde es firmante
    query += ` AND (dv.id_subido_por = ? OR fd.id_usuario IS NOT NULL)`;
    params.push(userId);
  }
query += ` ORDER BY dv.fecha_subida DESC`;

  console.log(`🔍 getDocumentsByProject - Rol: ${userRole}, UserId: ${userId}`);
  console.log(`📝 Query: ${query}`);
  console.log(`📊 Params: ${params}`);

  const result = await executeQuery(query, params);
  console.log(`📄 Documentos encontrados: ${result.length}`);
  console.log(`📋 Primer documento - tarea_nombre:`, result[0]?.tarea_nombre);
  
  return result;
};

// NEW: Soft delete - marcar documento como eliminado
const deleteDocument = async (documentId, userId) => {
  const query = `
    UPDATE Documentos 
    SET eliminado = true, 
        fecha_eliminacion = NOW(), 
        id_eliminado_por = ?
    WHERE id = ?
  `;
  return await executeQuery(query, [userId, documentId]);
};

// NEW: Verificar si un usuario es líder de un proyecto
const isUserProjectLeader = async (projectId, userId) => {
  const query = `
    SELECT COUNT(*) as count
    FROM Proyecto_Usuarios
    WHERE id_proyecto = ? AND id_usuario = ? AND es_lider = true
  `;
  const result = await executeQuery(query, [projectId, userId]);
  return result[0].count > 0;
};

// NEW: Obtener documento por ID (incluye estatus)
const getDocumentById = async (documentId) => {
  const query = `
    SELECT 
      d.*,
      dv.estatus,
      dv.numero_version,
      p.id as id_proyecto
    FROM Documentos d
    JOIN Documento_Versiones dv ON d.id = dv.id_documento
    JOIN Proyectos p ON d.id_proyecto = p.id
    WHERE d.id = ?
    ORDER BY dv.numero_version DESC
    LIMIT 1
  `;
  const result = await executeQuery(query, [documentId]);
  return result[0];
};

// Obtener firmantes de una versión
const getFirmantesByVersion = async (versionId) => {
  const query = `
    SELECT 
      fd.id_usuario,
      CONCAT(u.nombre, ' ', u.apellido) as nombre_completo,
      u.email,
      fd.firmado,
      fd.fecha_firma,
      fd.rechazo,
      fd.comentario_rechazo
    FROM Firmantes_Documento fd
    JOIN Usuarios u ON fd.id_usuario = u.id
    WHERE fd.id_documento_version = ?
    ORDER BY u.nombre, u.apellido
  `;
  return await executeQuery(query, [versionId]);
};

// Verificar si usuario puede firmar
const canUserSign = async (versionId, userId) => {
  const query = `
    SELECT COUNT(*) as count
    FROM Firmantes_Documento
    WHERE id_documento_version = ? AND id_usuario = ? AND firmado = false AND rechazo = false
  `;
  const result = await executeQuery(query, [versionId, userId]);
  return result[0].count > 0;
};

// Obtener información de la versión
const getVersionInfo = async (versionId) => {
  const query = `
    SELECT dv.*, d.nombre_documento
    FROM Documento_Versiones dv
    JOIN Documentos d ON dv.id_documento = d.id
    WHERE dv.id = ?
  `;
  const result = await executeQuery(query, [versionId]);
  return result[0];
};

// Actualizar ruta del archivo
const updateVersionFile = async (versionId, newPath) => {
  const query = `
    UPDATE Documento_Versiones
    SET ruta_archivo = ?
    WHERE id = ?
  `;
  return await executeQuery(query, [newPath, versionId]);
};

// Registrar firma
const registerSignature = async (versionId, userId) => {
  const query = `
    UPDATE Firmantes_Documento
    SET firmado = true, fecha_firma = NOW()
    WHERE id_documento_version = ? AND id_usuario = ?
  `;
  return await executeQuery(query, [versionId, userId]);
};

// Verificar si todos han firmado (solo firmantes válidos de esa versión, no rechazados)
const checkAllSigned = async (versionId) => {
  const query = `
    SELECT 
      COUNT(*) AS total,
      SUM(CASE WHEN COALESCE(firmado, 0) = 1 THEN 1 ELSE 0 END) AS firmados
    FROM Firmantes_Documento
    WHERE id_documento_version = ? AND COALESCE(rechazo, 0) = 0
  `;
  const result = await executeQuery(query, [versionId]);
  const total = Number(result[0].total);
  const firmados = Number(result[0].firmados);
  console.log('DEBUG checkAllSigned:', { versionId, total, firmados, eq: total === firmados });
  return total > 0 && total === firmados;
};

// Mover a lista maestra
const moveToListaMaestra = async (versionId) => {
  await executeQuery(`
    UPDATE Documento_Versiones
    SET estatus = 'Firmado'
    WHERE id = ?
  `, [versionId]);

  const query = `
    INSERT IGNORE INTO Lista_Maestra_Documentos (id_documento_version, id_proyecto)
    SELECT dv.id, d.id_proyecto
    FROM Documento_Versiones dv
    JOIN Documentos d ON dv.id_documento = d.id
    WHERE dv.id = ?
  `;
  return await executeQuery(query, [versionId]);
};

// Rechazar documento
const rejectDocument = async (versionId, userId, comentario) => {
  // Actualizar estatus de la versión
  await executeQuery(`
    UPDATE Documento_Versiones
    SET estatus = 'Rechazado', comentario_rechazo = ?
    WHERE id = ?
  `, [comentario, versionId]);

  // Registrar rechazo del firmante
  const query = `
    UPDATE Firmantes_Documento
    SET rechazo = true, comentario_rechazo = ?
    WHERE id_documento_version = ? AND id_usuario = ?
  `;
  return await executeQuery(query, [comentario, versionId, userId]);
};

// Obtener historial de versiones
const getVersionHistory = async (documentId) => {
  const query = `
    SELECT 
      dv.*,
      CONCAT(u.nombre, ' ', u.apellido) as subido_por,
      COUNT(fd.id_usuario) as total_firmantes,
      SUM(CASE WHEN fd.firmado = true THEN 1 ELSE 0 END) as firmados
    FROM Documento_Versiones dv
    JOIN Usuarios u ON dv.id_subido_por = u.id
    LEFT JOIN Firmantes_Documento fd ON dv.id = fd.id_documento_version
    WHERE dv.id_documento = ?
    GROUP BY dv.id
    ORDER BY dv.numero_version DESC
  `;
  return await executeQuery(query, [documentId]);
};

// NEW: Obtener lista maestra SOLO LA ÚLTIMA VERSIÓN de cada documento
const getListaMaestra = async (projectId) => {
  const query = `
    SELECT 
      d.id,
      d.nombre_documento,
      dv.numero_version,
      dv.ruta_archivo,
      dv.fecha_subida,
      lmd.fecha_inclusion,
      CONCAT(u.nombre, ' ', u.apellido) as subido_por
    FROM Lista_Maestra_Documentos lmd
    JOIN Documento_Versiones dv ON lmd.id_documento_version = dv.id
    JOIN Documentos d ON dv.id_documento = d.id
    JOIN Usuarios u ON dv.id_subido_por = u.id
    WHERE lmd.id_proyecto = ?
      AND dv.id = (
        -- Subquery: Obtiene la versión más reciente (mayor número de versión) 
        -- de cada documento que está en Lista Maestra
        SELECT lmd2.id_documento_version
        FROM Lista_Maestra_Documentos lmd2
        JOIN Documento_Versiones dv2 ON lmd2.id_documento_version = dv2.id
        WHERE dv2.id_documento = d.id
        ORDER BY dv2.numero_version DESC
        LIMIT 1
      )
    ORDER BY lmd.fecha_inclusion DESC
  `;
  return await executeQuery(query, [projectId]);
};

// Obtener nombre del proyecto por id (para folder)
const getProjectNameById = async (projectId) => {
  const result = await executeQuery(
    'SELECT id, nombre FROM Proyectos WHERE id = ?',
    [projectId]
  );
  return result[0];
};

// Obtener info documento y proyecto (para versiones y firmar)
const getDocumentAndProjectInfo = async (documentId) => {
  const result = await executeQuery(
    `SELECT 
      d.id as id_documento, d.nombre_documento, d.id_proyecto,
      p.nombre as nombre_proyecto
    FROM Documentos d
    JOIN Proyectos p ON d.id_proyecto = p.id
    WHERE d.id = ?`,
    [documentId]
  );
  return result[0];
};

// Obtener la última versión de un documento
const getLatestVersionByDocument = async (documentId) => {
    const query = `
        SELECT * FROM Documento_Versiones
        WHERE id_documento = ?
        ORDER BY numero_version DESC
        LIMIT 1
    `;
    const result = await executeQuery(query, [documentId]);
    return result[0];
};

// NEW: Eliminar firmantes de una versión
const deleteFirmantesByVersion = async (versionId) => {
    // Validar que versionId no sea undefined
    if (!versionId) {
        console.log('⚠️ deleteFirmantesByVersion: versionId es undefined');
        return { affectedRows: 0 };
    }
    const query = `DELETE FROM Firmantes_Documento WHERE id_documento_version = ?`;
    return await executeQuery(query, [versionId]);
};

// NEW: Actualizar comentario de una versión
const updateVersionComment = async (versionId, comentario) => {
    // Validar parámetros
    if (!versionId) {
        console.log('⚠️ updateVersionComment: versionId es undefined');
        return { affectedRows: 0 };
    }
    const query = `UPDATE Documento_Versiones SET cambios_realizados = ? WHERE id = ?`;
    return await executeQuery(query, [comentario || null, versionId]);
};

// Obtener los IDs de firmantes de una versión
const getFirmantesIdsByVersion = async (versionId) => {
  const query = `
    SELECT id_usuario FROM Firmantes_Documento
    WHERE id_documento_version = ?
  `;
  const result = await executeQuery(query, [versionId]);
  return result.map(r => r.id_usuario);
};

// Obtener firmantes completos (no sólo ids) de una versión
const getFirmantesFullByVersion = async (versionId) => {
  const query = `
    SELECT id_usuario
    FROM Firmantes_Documento
    WHERE id_documento_version = ?
  `;
  const result = await executeQuery(query, [versionId]);
  return result.map(r => r.id_usuario);
};

// NEW: Verificar si una tarea está asignada a un usuario específico
// backend/src/models/documentModel.js

const verifyUserTaskAssignment = async (taskId, userId, projectId) => {
    try {
        console.log('🔍 Verificando asignación:', { taskId, userId, projectId });
        
        // ✅ Usando la estructura correcta de tu BD
        const result = await executeQuery(
            `SELECT 
                id,
                nombre,
                estatus,
                id_proyecto,
                id_usuario_asignado
            FROM tareas
            WHERE id = ? 
                AND id_usuario_asignado = ? 
                AND id_proyecto = ?`,
            [taskId, userId, projectId]
        );
        
        console.log('📊 Resultado verificación:', result);
        
        if (result && result.length > 0) {
            return {
                isAssigned: true,
                estatus: result[0].estatus,
                tareaNombre: result[0].nombre
            };
        }
        
        console.log('⚠️ Tarea no asignada a este usuario');
        return { isAssigned: false };
    } catch (error) {
        console.error('❌ Error en verifyUserTaskAssignment:', error);
        throw error;
    }
};

module.exports = {
  getProjectUsers,
  createDocument,
  createDocumentVersion,
  assignFirmantes,
  getNextVersionNumber,
  getDocumentsByProject,
  getFirmantesByVersion,
  canUserSign,
  getVersionInfo,
  updateVersionFile,
  registerSignature,
  checkAllSigned,
  moveToListaMaestra,
  rejectDocument,
  getVersionHistory,
  getListaMaestra,
  getProjectNameById,
  getDocumentAndProjectInfo,
  getLatestVersionByDocument,
  getFirmantesIdsByVersion,
  isUserProjectLeader,
  deleteDocument,
  getDocumentById,
  getFirmantesFullByVersion,
  verifyUserTaskAssignment,
  deleteFirmantesByVersion,
  updateVersionComment
};