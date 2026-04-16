// File: backend/src/controllers/documentController.js
const documentModel = require("../models/documentModel");
const signatureService = require("../services/signatureService");
const fileUploadService = require("../services/fileUploadService");
const path = require("path");
const { AppError } = require("../utils/errorHandler");
const {
  notify,
  NotificationTypes,
} = require("../services/notificationService");

// Obtener usuarios del proyecto para firmantes
const getProjectUsers = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const users = await documentModel.getProjectUsers(projectId);

    res.status(200).json({
      success: true,
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

// Helper para obtener datos del proyecto y nombre (puedes mover a model si prefieres)
const getProjectInfo = async (projectId) => {
  // Puedes implementar esto en tu modelo, ejemplo:
  // SELECT id, nombre FROM Proyectos WHERE id = ?
  const result = await documentModel.getProjectNameById(projectId);
  if (!result || !result.nombre)
    throw new AppError("Proyecto no encontrado", 404);
  return result;
};

// Subir nuevo documento
const uploadDocument = async (req, res, next) => {
  try {
    console.log("📥 Iniciando proceso de subida de documento...");

    const { 
      nombre_documento, 
      id_proyecto, 
      id_tarea,  // ← NUEVO CAMPO
      firmantes, 
      cambios_realizados 
    } = req.body;
    
    const userId = req.user.id;
    const userRole = req.user.rol;  // ← Obtener rol del usuario

    console.log("📝 Datos recibidos:", {
      nombre_documento,
      id_proyecto,
      id_tarea,  // ← Log del nuevo campo
      cambios_realizados,
      firmantes,
      userId,
      userRole,  // ← Log del rol
      fileOriginalName: req.file?.originalname,
      fileSize: req.file?.size,
      fileMimeType: req.file?.mimetype,
    });

    if (!req.file) {
      console.error("❌ No se proporcionó archivo");
      throw new AppError("No se proporcionó archivo", 400);
    }

    // ✅ VALIDACIÓN PARA COLABORADORES
    if (userRole === 'Colaborador') {
      console.log("🔒 Validando permisos para colaborador...");
      
      // 1. Verificar que proporcionó un id_tarea
      if (!id_tarea) {
        console.error("❌ Colaborador no proporcionó id_tarea");
        throw new AppError(
          'Los colaboradores deben asociar el documento a una tarea específica',
          400
        );
      }

      // 2. Verificar que la tarea existe y está asignada a ESTE colaborador
      const taskAssignment = await documentModel.verifyUserTaskAssignment(
        id_tarea,
        userId,
        id_proyecto
      );
      
      console.log("📋 Verificación de tarea asignada:", taskAssignment);
      
      if (!taskAssignment || !taskAssignment.isAssigned) {
        console.error("❌ Colaborador no tiene asignada esta tarea");
        throw new AppError(
          'No tienes permiso para subir documentos a esta tarea. Solo puedes subir documentos a tus tareas asignadas.',
          403
        );
      }

      // 3. Opcional: Verificar que la tarea no esté completada
      if (taskAssignment.estatus === 'Completada') {
        console.error("❌ La tarea ya está completada");
        throw new AppError(
          'No puedes subir documentos a una tarea que ya está completada',
          400
        );
      }
      
      console.log("✅ Validación superada para colaborador");
    } else {
      console.log("👑 Usuario con rol:", userRole, "- sin restricciones de tarea");
    }

    // Obtener nombre del proyecto
    console.log("🔍 Obteniendo nombre del proyecto...");
    const { nombre: projectName } = await getProjectInfo(id_proyecto);
    console.log("📄 Nombre del proyecto obtenido:", projectName);

    // Guardar PDF localmente
    console.log("💾 Guardando PDF en el sistema de archivos...");
    const urlPath = await fileUploadService.savePDF(
      req.file,
      id_proyecto,
      projectName,
      nombre_documento,
    );
    console.log("✅ PDF guardado en:", urlPath);

    // Crear documento en la base de datos
    console.log("🗃️ Creando entrada del documento en la base de datos...");
    const documentId = await documentModel.createDocument({
      nombre_documento,
      id_proyecto,
      id_creado_por: userId,
      id_tarea: id_tarea || null,  // ← Guardar la tarea asociada
    });
    console.log("📑 Documento creado con ID:", documentId);

    // Crear versión del documento
    console.log("📚 Creando primera versión del documento...");
    const versionId = await documentModel.createDocumentVersion({
      id_documento: documentId,
      numero_version: 1,
      ruta_archivo: urlPath,
      tipo_mime: req.file.mimetype,
      cambios_realizados: cambios_realizados || "Versión inicial",
      id_subido_por: userId,
    });
    console.log("🆕 Versión creada con ID:", versionId);

    // Asignar firmantes si hay
    const firmantesArray = JSON.parse(firmantes || "[]");
    if (firmantesArray.length > 0) {
      const firmantesIds = firmantesArray.map((firmante) => {
        return firmante.value || firmante.id || firmante;
      });

      console.log("✍️ Asignando firmantes a la versión:", firmantesIds);
      await documentModel.assignFirmantes(versionId, firmantesIds);
      console.log("✅ Firmantes asignados correctamente");
    } else {
      console.log("ℹ️ No se especificaron firmantes para esta versión");
    }

    // Notificación a todos los usuarios del proyecto
    console.log("📣 Obteniendo usuarios del proyecto para enviar notificación...");
    const proyectoUsuarios = await documentModel.getProjectUsers(id_proyecto);
    const todosIds = proyectoUsuarios.map((u) => u.id);
    console.log("👥 Usuarios del proyecto:", todosIds);

    console.log("📨 Enviando notificación de nueva versión del documento...");
    await notify({
      tipo: NotificationTypes.DOCUMENTO_NUEVO_SUBIDO,
      destinatarios: todosIds,
      parametros: {
        nombreDocumento: nombre_documento,
        nombreProyecto: projectName,
      },
      enlaceAccion: `/proyectos/${id_proyecto}/documentos/${documentId}`,
    });
    console.log("✅ Notificación enviada correctamente");

    // Respuesta exitosa
    res.status(201).json({
      success: true,
      message: "Documento subido exitosamente",
      data: { documentId, versionId },
    });

    console.log("🎉 Proceso completado exitosamente");
  } catch (error) {
    console.error("❌ Error en uploadDocument:", error);
    next(error);
  }
};

// Subir nueva versión
const uploadNewVersion = async (req, res, next) => {
    try {
        const { id_documento, cambios_realizados, firmantes } = req.body;
        const userId = req.user.id;
        const userRole = req.user.rol;

        if (!req.file) throw new AppError("No se proporcionó archivo", 400);

        // Obtener información del documento y su estado actual
        const docInfo = await documentModel.getDocumentAndProjectInfo(id_documento);
        if (!docInfo) throw new AppError("Documento no encontrado", 404);

        // Obtener la última versión para verificar el estado
        const latestVersion = await documentModel.getLatestVersionByDocument(id_documento);
        
        // ✅ VALIDACIÓN: No permitir editar si está Firmado
        if (latestVersion.estatus === 'Firmado') {
            throw new AppError('No se puede editar un documento que ya está firmado', 400);
        }

        // ✅ CORREGIDO: Solo el creador o Admin/Líder pueden editar
        const isCreator = latestVersion.id_subido_por === userId;
        const isAdminOrLider = ['Administrador', 'Líder', 'Lider'].includes(userRole);
        
        if (!isCreator && !isAdminOrLider) {
            throw new AppError('No tienes permiso para editar este documento', 403);
        }

        // Resto del código existente para crear nueva versión...
        const urlPath = await fileUploadService.savePDF(
            req.file,
            docInfo.id_proyecto,
            docInfo.nombre_proyecto,
            docInfo.nombre_documento,
        );
        
        const nextVersion = await documentModel.getNextVersionNumber(id_documento);

        const versionId = await documentModel.createDocumentVersion({
            id_documento,
            numero_version: nextVersion,
            ruta_archivo: urlPath,
            tipo_mime: req.file.mimetype,
            cambios_realizados: cambios_realizados || `Edición - Versión ${nextVersion}`,
            id_subido_por: userId,
        });

        // Reasignar firmantes (pueden ser los mismos o nuevos)
        let firmantesArray = JSON.parse(firmantes || "[]");
        if (firmantesArray.length > 0) {
            const firmantesIds = firmantesArray.map((firmante) => {
                return firmante.value || firmante.id || firmante;
            });
            await documentModel.assignFirmantes(versionId, firmantesIds);
        }

        // NOTIFICACIÓN a los firmantes
        const proyectoUsuarios = await documentModel.getProjectUsers(docInfo.id_proyecto);
        const adminIds = proyectoUsuarios
            .filter((u) => u.nombre_rol === "Administrador")
            .map((u) => u.id);
        const clienteIds = proyectoUsuarios
            .filter((u) => u.nombre_rol === "Cliente")
            .map((u) => u.id);

        await notify({
            tipo: NotificationTypes.DOCUMENTO_NUEVA_VERSION,
            destinatarios: [...adminIds, ...clienteIds],
            parametros: {
                nombreDocumento: docInfo.nombre_documento,
                nombreProyecto: docInfo.nombre_proyecto,
            },
            enlaceAccion: `/proyectos/${docInfo.id_proyecto}/documentos/${id_documento}`,
        });

        res.status(201).json({
            success: true,
            message: "Nueva versión subida exitosamente",
            data: { versionId },
        });
    } catch (error) {
        next(error);
    }
};

// NEW: Actualizar firmantes de una versión existente
const updateVersionFirmantes = async (req, res, next) => {
    try {
        const { id } = req.params;  // 🔥 Cambiar de versionId a id para consistencia
        const { firmantes, comentario } = req.body;
        const userId = req.user.id;
        const userRole = req.user.rol;
        
        console.log('🔍 updateVersionFirmantes - Datos recibidos:');
        console.log('  - versionId:', id);
        console.log('  - firmantes:', firmantes);
        console.log('  - comentario:', comentario);
        console.log('  - userId:', userId);
        console.log('  - userRole:', userRole);
        
        // Validar que versionId existe
        if (!id) {
            throw new AppError("ID de versión no proporcionado", 400);
        }
        
        // Verificar permisos (solo creador o admin/líder)
        const versionInfo = await documentModel.getVersionInfo(id);
        if (!versionInfo) {
            throw new AppError("Versión no encontrada", 404);
        }
        
        console.log('📄 Información de la versión:', versionInfo);
        
        const isCreator = versionInfo.id_subido_por === userId;
        const isAdminOrLider = ['Administrador', 'Líder', 'Lider'].includes(userRole);
        
        if (!isCreator && !isAdminOrLider) {
            throw new AppError("No tienes permiso para modificar este documento", 403);
        }
        
        // Verificar que la versión no esté firmada
        if (versionInfo.estatus === 'Firmado') {
            throw new AppError("No se puede modificar un documento ya firmado", 400);
        }
        
        // Procesar firmantes - asegurar que no sea undefined
        let firmantesArray = [];
        if (firmantes) {
            // Si firmantes es string, parsearlo
            if (typeof firmantes === 'string') {
                try {
                    firmantesArray = JSON.parse(firmantes);
                } catch (e) {
                    firmantesArray = [];
                }
            } 
            // Si firmantes es array, usarlo directamente
            else if (Array.isArray(firmantes)) {
                firmantesArray = firmantes;
            }
            // Si firmantes es un objeto con valores
            else if (typeof firmantes === 'object') {
                firmantesArray = Object.values(firmantes);
            }
        }
        
        // Asegurar que firmantesArray contiene solo números (IDs)
        const firmantesIds = firmantesArray
            .map(f => {
                if (typeof f === 'object') {
                    return f.value || f.id || null;
                }
                return parseInt(f);
            })
            .filter(id => id && !isNaN(id));
        
        console.log('✍️ Firmantes a asignar (IDs):', firmantesIds);
        
        // Eliminar firmantes actuales (si existen)
        try {
            await documentModel.deleteFirmantesByVersion(id);
            console.log('✅ Firmantes anteriores eliminados');
        } catch (error) {
            console.log('⚠️ No se pudieron eliminar firmantes anteriores (quizás no existían):', error.message);
        }
        
        // Asignar nuevos firmantes si hay
        if (firmantesIds.length > 0) {
            await documentModel.assignFirmantes(id, firmantesIds);
            console.log(`✅ ${firmantesIds.length} firmantes asignados correctamente`);
        } else {
            console.log('ℹ️ No se asignaron firmantes (lista vacía)');
        }
        
        // Actualizar comentario si se proporcionó y no es undefined
        if (comentario && comentario !== 'undefined' && comentario.trim() !== '') {
            await documentModel.updateVersionComment(id, comentario);
            console.log('✅ Comentario actualizado:', comentario);
        }
        
        res.status(200).json({
            success: true,
            message: "Firmantes actualizados exitosamente",
            data: {
                versionId: id,
                firmantes: firmantesIds,
                comentario: comentario || null
            }
        });
    } catch (error) {
        console.error('❌ Error en updateVersionFirmantes:', error);
        next(error);
    }
};

// Obtener documentos del proyecto
const getDocumentsByProject = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.rol;

    console.log("🔍 getDocumentsByProject - Parámetros:", { id, userId, userRole });

    const documents = await documentModel.getDocumentsByProject(
      id,
      userId,
      userRole,
    );

    console.log("📊 Documentos encontrados:", documents?.length || 0);
    console.log("📄 Primer documento (si existe):", documents?.[0]);

    res.status(200).json({
      success: true,
      data: documents,
    });
  } catch (error) {
    console.error("❌ Error en getDocumentsByProject:", error);
    next(error);
  }
};

// NEW: Eliminar documento (soft delete)
const deleteDocument = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.rol;
    
    console.log(`🗑️ Intentando eliminar documento ${id} por usuario ${userId} (${userRole})`);
    
    // ✅ SOLO VERIFICAR EL ROL - No necesita columna es_lider
    const allowedRoles = ['Administrador', 'Líder', 'Lider'];
    if (!allowedRoles.includes(userRole)) {
      throw new AppError('No tienes permiso para eliminar documentos. Solo Administradores y Líderes pueden hacerlo.', 403);
    }
    
    // Verificar que el documento existe
    const document = await documentModel.getDocumentById(id);
    if (!document) {
      throw new AppError('Documento no encontrado', 404);
    }
    
    // Verificar que el documento no esté firmado
    if (document.estatus === 'Firmado') {
      throw new AppError('No se pueden eliminar documentos que ya están firmados', 400);
    }
    
    // Realizar soft delete
    await documentModel.deleteDocument(id, userId);
    
    console.log(`✅ Documento ${id} eliminado por ${userId} (${userRole})`);
    
    res.status(200).json({
      success: true,
      message: 'Documento eliminado exitosamente'
    });
  } catch (error) {
    console.error('❌ Error en deleteDocument:', error);
    next(error);
  }
};

// Obtener firmantes de una versión
const getFirmantesByVersion = async (req, res, next) => {
  try {
    const { id } = req.params;
    const firmantes = await documentModel.getFirmantesByVersion(id);

    res.status(200).json({
      success: true,
      data: firmantes,
    });
  } catch (error) {
    next(error);
  }
};

// Firmar documento
const signDocument = async (req, res, next) => {
  try {
    console.log("▶ Iniciando proceso de firma de documento");

    const { id } = req.params; // version ID
    const userId = req.user.id;
    const { x, y } = req.body;
    const { xRatio, yRatio } = req.body;

    console.log("📦 Parámetros recibidos:", { versionId: id, userId, x, y });

    if (!req.file) {
      console.warn("⚠ No se proporcionó archivo de firma");
      throw new AppError("No se proporcionó firma", 400);
    }
    console.log("🖋 Firma recibida:", req.file.originalname);

    const canSign = await documentModel.canUserSign(id, userId);
    console.log("🔐 ¿Usuario puede firmar?:", canSign);

    if (!canSign)
      throw new AppError("No tiene permisos para firmar este documento", 403);

    const versionInfo = await documentModel.getVersionInfo(id);
    console.log("📄 Información de la versión:", versionInfo);

    const docInfo = await documentModel.getDocumentAndProjectInfo(
      versionInfo.id_documento,
    );
    console.log("📁 Información del documento y proyecto:", docInfo);

    const projectFolder =
      `${docInfo.id_proyecto}_${docInfo.nombre_proyecto}`.replace(
        /[^a-zA-Z0-9_\-\.]/g,
        "_",
      );
    const pdfAbsolutePath = path.join(
      __dirname,
      "..",
      "uploads",
      "documents",
      projectFolder,
      path.basename(versionInfo.ruta_archivo),
    );

    console.log("📂 Ruta absoluta del PDF original:", pdfAbsolutePath);

    const signatureX = parseInt(x) || 100;
    const signatureY = parseInt(y) || 100;
    console.log("🖊 Coordenadas de firma:", { signatureX, signatureY });

    const signedPDF = await signatureService.applySignatureToPDF(
      pdfAbsolutePath,
      req.file.buffer,
      parseFloat(xRatio),
      parseFloat(yRatio),
    );

    console.log("✅ Firma aplicada al PDF");

    const signedUrlPath = await fileUploadService.saveSignedPDF(
      signedPDF,
      docInfo.id_proyecto,
      docInfo.nombre_proyecto,
      docInfo.nombre_documento,
    );
    console.log("📤 PDF firmado guardado en:", signedUrlPath);

    await documentModel.updateVersionFile(id, signedUrlPath);
    console.log("✅ Ruta del archivo actualizada en la versión");

    await documentModel.registerSignature(id, userId);
    console.log("📝 Firma registrada en base de datos");

    // Notificar a próximos firmantes pendientes
    const firmantesPendientes = await documentModel.getFirmantesByVersion(id);
    console.log("📋 Firmantes de la versión:", firmantesPendientes);

    const pendientesIds = firmantesPendientes
      .filter((f) => !f.firmado && !f.rechazo)
      .map((f) => f.id_usuario);
    console.log("📨 Próximos firmantes pendientes:", pendientesIds);

    await notify({
      tipo: NotificationTypes.DOCUMENTO_FIRMA_PENDIENTE,
      destinatarios: pendientesIds,
      parametros: {
        nombreDocumento: docInfo.nombre_documento,
        nombreProyecto: docInfo.nombre_proyecto,
      },
      enlaceAccion: `/proyectos/${docInfo.id_proyecto}/documentos/${docInfo.id_documento}`,
    });
    console.log("📢 Notificación enviada a firmantes pendientes");

    // Si todos firmaron
    const allSigned = await documentModel.checkAllSigned(id);
    console.log("🔍 ¿Todos firmaron?:", allSigned);

    if (allSigned) {
      const proyectoUsuarios = await documentModel.getProjectUsers(
        docInfo.id_proyecto,
      );
      console.log("👥 Usuarios del proyecto:", proyectoUsuarios);

      const adminIds = proyectoUsuarios
        .filter((u) => u.nombre_rol === "Administrador")
        .map((u) => u.id); // corregido si antes era u.id_usuario

      const clienteIds = proyectoUsuarios
        .filter((u) => u.nombre_rol === "Cliente")
        .map((u) => u.id); // corregido si antes era u.id_usuario

      console.log(
        "📨 Notificación final - Admins:",
        adminIds,
        "Clientes:",
        clienteIds,
      );

      await notify({
        tipo: NotificationTypes.DOCUMENTO_FIRMADO_COMPLETO,
        destinatarios: [...adminIds, ...clienteIds],
        parametros: {
          nombreDocumento: docInfo.nombre_documento,
          nombreProyecto: docInfo.nombre_proyecto,
        },
        enlaceAccion: `/proyectos/${docInfo.id_proyecto}/documentos/${docInfo.id_documento}`,
      });
      console.log("📢 Notificación de firma completa enviada");

      await documentModel.moveToListaMaestra(id);
      console.log("📁 Documento movido a lista maestra");
    }

    res.status(200).json({
      success: true,
      message: "Documento firmado exitosamente",
    });
    console.log("✅ Respuesta enviada al cliente");
  } catch (error) {
    console.error("❌ Error en signDocument:", error);
    next(error);
  }
};

// Rechazar documento
const rejectDocument = async (req, res, next) => {
  try {
    const { id } = req.params; // version ID
    const { comentario } = req.body;
    const userId = req.user.id;

    const canSign = await documentModel.canUserSign(id, userId);
    if (!canSign)
      throw new AppError("No tiene permisos para rechazar este documento", 403);

    await documentModel.rejectDocument(id, userId, comentario);

    // Notificar al colaborador que subió el documento
    const versionInfo = await documentModel.getVersionInfo(id);
    const colaboradorId = versionInfo.id_subido_por;
    const docInfo = await documentModel.getDocumentAndProjectInfo(
      versionInfo.id_documento,
    );

    await notify({
      tipo: NotificationTypes.DOCUMENTO_RECHAZADO,
      destinatarios: [colaboradorId],
      parametros: {
        nombreDocumento: docInfo.nombre_documento,
        nombreProyecto: docInfo.nombre_proyecto,
      },
      enlaceAccion: `/proyectos/${docInfo.id_proyecto}/documentos/${docInfo.id_documento}`,
    });

    res.status(200).json({
      success: true,
      message: "Documento rechazado",
    });
  } catch (error) {
    next(error);
  }
};

// Obtener historial de versiones
const getVersionHistory = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    const versions = await documentModel.getVersionHistory(documentId);

    res.status(200).json({
      success: true,
      data: versions,
    });
  } catch (error) {
    next(error);
  }
};

// Obtener lista maestra
const getListaMaestra = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const documents = await documentModel.getListaMaestra(projectId);

    res.status(200).json({
      success: true,
      data: documents,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProjectUsers,
  uploadDocument,
  uploadNewVersion,
  getDocumentsByProject,
  getFirmantesByVersion,
  deleteDocument,
  signDocument,
  rejectDocument,
  getVersionHistory,
  getListaMaestra,
  updateVersionFirmantes
};
