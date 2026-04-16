// File: backend/src/controllers/projectController.js
const {
    getAllProjectsWithPagination,
    getProjectById,
    createProject,
    updateProject,
    deleteProject,
    checkProgramOwnership
} = require('../models/projectModel');
const {
    assignUserToProject,
    removeUserFromProject,
    getProjectUsers,
    isUserAssignedToProject
} = require('../models/projectUserRoleModel');
const { notify, NotificationTypes } = require('../services/notificationService');
// NEW: Importar el servicio de riesgo al inicio del archivo
const ProjectRiskService = require('../services/projectRiskService');
// NEW: Importar modelo de tareas para obtener tareas por proyecto
const { getTasksByProject } = require('../models/taskModel');

const { AppError } = require('../utils/errorHandler');

const getAllProjects = async (req, res, next) => {
    try {
        const {
            page = 1,
            limit = 10,
            search = '',
            programa = null,
            administrador = null,
            estatus = null,
            nivel_riesgo = null,
            sortBy = 'fecha_creacion',
            sortOrder = 'DESC'
        } = req.query;

        const filters = {
            search: search.trim(),
            programa: programa ? parseInt(programa) : null,
            administrador: administrador ? parseInt(administrador) : null,
            estatus: estatus || null,
            nivel_riesgo: nivel_riesgo || null
        };

        const result = await getAllProjectsWithPagination(
            parseInt(page),
            parseInt(limit),
            filters,
            sortBy,
            sortOrder,
            req.user.id,
            req.user.rol
        );

        // Agrega los usuarios asignados a cada proyecto
        const projectsWithUsers = await Promise.all(
            result.projects.map(async (project) => {
                const usuarios = await getProjectUsers(project.id);
                // NEW: Calcular riesgo dinámico
                const nivel_riesgo_calculado = calcularNivelRiesgo({
                    ...project,
                    miembros: usuarios
                });

                return {
                    id: project.id,
                    nombre: project.nombre,
                    descripcion: project.descripcion,
                    estatus: project.estatus,
                    nivel_riesgo: nivel_riesgo_calculado,
                    fecha_creacion: project.fecha_creacion,
                    id_programa: project.id_programa,
                    programa_nombre: project.programa_nombre,
                    tipo_proyecto: project.tipo_proyecto,
                    lider_nombre: project.lider_nombre || project.administrador_nombre || 'Sin líder', // ← IMPORTANTE
                    administrador_nombre: project.administrador_nombre,
                    administrador_email: project.administrador_email,
                    miembros: usuarios
                };
            })
        );

        console.log('✅ Total proyectos a enviar al frontend:', projectsWithUsers.length);

        res.status(200).json({
            success: true,
            message: 'Proyectos obtenidos exitosamente',
            data: projectsWithUsers,  // ← El frontend espera "data"
            pagination: {
                totalItems: result.total,  // ← El frontend espera "totalItems"
                currentPage: parseInt(page),
                pageSize: parseInt(limit),
                totalPages: Math.ceil(result.total / parseInt(limit)),
                hasNextPage: parseInt(page) < Math.ceil(result.total / parseInt(limit)),
                hasPreviousPage: parseInt(page) > 1
            }
        });
    } catch (error) {
        console.error('❌ Error en getAllProjects:', error);
        next(error);
    }
};

const getProjectByIdController = async (req, res, next) => {
    try {
        const { id } = req.params;

        const project = await getProjectById(id, req.user.id, req.user.rol);
        if (!project) {
            return next(new AppError('Proyecto no encontrado', 404));
        }

        const miembros = await getProjectUsers(id);
        // NEW: Calcular riesgo dinámico
        const nivel_riesgo_calculado = calcularNivelRiesgo({
            ...project,
            miembros
        });

        const projectWithMembers = {
            ...project,
            miembros,
            nivel_riesgo: nivel_riesgo_calculado // NEW
        };

        res.status(200).json({
            success: true,
            message: 'Proyecto obtenido exitosamente',
            data: projectWithMembers
        });

    } catch (error) {
        next(error);
    }
};

// NEW: Función para obtener proyectos con paginación y filtros, considerando el rol del usuario
const createProjectController = async (req, res, next) => {
    try {
        const { nombre, descripcion, estatus, id_programa } = req.body;

        console.log('===== CREATE PROJECT CONTROLLER =====');
        console.log('Datos:', { nombre, descripcion, estatus, id_programa });
        console.log('Usuario:', { id: req.user.id, rol: req.user.rol });

        // Verificar permisos del programa
        if (id_programa) {
            const programExists = await checkProgramOwnership(id_programa, req.user.id, req.user.rol);
            if (!programExists) {
                return next(new AppError('Programa no encontrado o no tienes permisos', 403));
            }
        }

        const id_administrador = req.user.id;

        const result = await createProject({
            nombre,
            descripcion,
            estatus: estatus || "Activo",
            id_programa,
            id_administrador
        });

        console.log('Resultado de inserción:', result);
        console.log('ID del nuevo proyecto:', result.insertId);

        // CORREGIDO: Obtener el proyecto recién creado
        const newProject = await getProjectById(result.insertId, req.user.id, req.user.rol);
        
        console.log('Proyecto obtenido:', newProject);

        res.status(201).json({
            success: true,
            message: 'Proyecto creado exitosamente',
            data: newProject  // AHORA debería tener datos
        });
    } catch (error) {
        console.error('❌ Error:', error);
        next(error);
    }
};

const updateProjectController = async (req, res, next) => {
    try {
        const { id } = req.params;
        const updateData = req.body;
        delete updateData.miembros;
        // NEW: bloquear modificación manual del riesgo
        delete updateData.nivel_riesgo;

        const existingProject = await getProjectById(id, req.user.id, req.user.rol);
        if (!existingProject) {
            return next(new AppError('Proyecto no encontrado', 404));
        }

        if (req.user.rol === 'Administrador') {
            delete updateData.id_administrador;
        }

        if (updateData.id_programa) {
            const programExists = await checkProgramOwnership(updateData.id_programa, req.user.id, req.user.rol);
            if (!programExists) {
                return next(new AppError('Programa no encontrado o no tienes permisos para mover el proyecto a él', 403));
            }
        }

        const result = await updateProject(id, updateData, req.user.id, req.user.rol);

        if (result.affectedRows === 0) {
            return next(new AppError('No se pudo actualizar el proyecto', 400));
        }

        const updatedProject = await getProjectById(id, req.user.id, req.user.rol);

        res.status(200).json({
            success: true,
            message: 'Proyecto actualizado exitosamente',
            data: updatedProject
        });
    } catch (error) {
        next(error);
    }
};

const deleteProjectController = async (req, res, next) => {
    try {
        const { id } = req.params;

        // Verificar si el proyecto existe
        const existingProject = await getProjectById(id, req.user.id, req.user.rol);
        if (!existingProject) {
            return next(new AppError('Proyecto no encontrado', 404));
        }

        const result = await deleteProject(id, req.user.id, req.user.rol);

        if (result.affectedRows === 0) {
            return next(new AppError('No se pudo eliminar el proyecto', 400));
        }

        res.status(200).json({
            success: true,
            message: 'Proyecto eliminado exitosamente'
        });
    } catch (error) {
        next(error);
    }
};

// Funciones para manejar asignación y remoción de usuarios en proyectos

// Asignar usuario a proyecto
const assignUserToProjectController = async (req, res, next) => {
    try {
        const { projectId } = req.params;
        const { userId, roleId } = req.body;

        console.log('📥 Datos recibidos para asignación:', { projectId, userId, roleId });

        const project = await getProjectById(projectId, req.user.id, req.user.rol);
        if (!project) {
            console.log('❌ Proyecto no encontrado o no autorizado:', { projectId, userIdRequest: req.user.id });
            return next(new AppError('Proyecto no encontrado', 404));
        }

        console.log('📄 Proyecto encontrado:', project);

        const isAssigned = await isUserAssignedToProject(projectId, userId);
        if (isAssigned) {
            console.log('⚠️ Usuario ya asignado al proyecto:', { projectId, userId });
            return next(new AppError('El usuario ya está asignado a este proyecto', 400));
        }

        await assignUserToProject(projectId, userId, roleId);
        console.log('✅ Usuario asignado correctamente al proyecto:', { projectId, userId, roleId });

        // Notificar si el rol es Colaborador (3) o Cliente (4)
        if (roleId === 3 || roleId === 4) {
            console.log('📨 Enviando notificación de asignación al usuario:', {
                userId,
                roleId,
                tipo: NotificationTypes.PROYECTO_ASIGNADO,
                nombreProyecto: project.nombre,
                enlace: `/proyectos/${projectId}`
            });

            await notify({
                tipo: NotificationTypes.PROYECTO_ASIGNADO,
                destinatarios: [userId],
                parametros: { nombreProyecto: project.nombre },
                enlaceAccion: `/proyectos/${projectId}`
            });

            console.log('📢 Notificación de proyecto asignado enviada al usuario');
        } else {
            console.log('ℹ️ Rol no requiere notificación. Rol ID:', roleId);
        }

        res.status(201).json({
            success: true,
            message: 'Usuario asignado al proyecto exitosamente'
        });
    } catch (error) {
        console.error('❌ Error en assignUserToProjectController:', error);
        next(error);
    }
};

// Remover usuario de proyecto
const removeUserFromProjectController = async (req, res, next) => {
    try {
        const { projectId, userId } = req.params;

        // Verificar que el proyecto existe y pertenece al usuario
        const project = await getProjectById(projectId, req.user.id, req.user.rol);
        if (!project) {
            return next(new AppError('Proyecto no encontrado', 404));
        }

        const result = await removeUserFromProject(projectId, userId);

        if (result.affectedRows === 0) {
            return next(new AppError('Usuario no encontrado en este proyecto', 404));
        }

        res.status(200).json({
            success: true,
            message: 'Usuario removido del proyecto exitosamente'
        });
    } catch (error) {
        next(error);
    }
};

// Obtener usuarios de un proyecto
const getProjectUsersController = async (req, res, next) => {
    try {
        const { projectId } = req.params;

        // Verificar que el proyecto existe y pertenece al usuario
        const project = await getProjectById(projectId, req.user.id, req.user.rol);
        if (!project) {
            return next(new AppError('Proyecto no encontrado', 404));
        }

        const users = await getProjectUsers(projectId);

        res.status(200).json({
            success: true,
            message: 'Usuarios del proyecto obtenidos exitosamente',
            data: users
        });
    } catch (error) {
        next(error);
    }
};

// NEW: Función para calcular el nivel de riesgo dinámicamente (basada en miembros y estatus)
const calcularNivelRiesgo = (project) => {
    // NEW: Ejemplo de lógica básica (puedes mejorarla luego)
    
    // Si el proyecto está cancelado o finalizado → sin riesgo
    if (project.estatus === 'Finalizado' || project.estatus === 'Cancelado') {
        return 'Nulo';
    }

    // NEW: Si no hay miembros → riesgo medio
    if (!project.miembros || project.miembros.length === 0) {
        return 'Medio';
    }

    // NEW: Si tiene muchos miembros (simulación de complejidad)
    if (project.miembros.length > 5) {
        return 'Alto';
    }

    // NEW: Default
    return 'Bajo';
};

// ==================== NEW: FUNCIONES PARA RIESGO POR FECHAS DE TAREAS ====================

// NEW: Función auxiliar para obtener tareas de un proyecto con formato unificado
const getTasksForRiskAnalysis = async (projectId) => {
    try {
        const tasks = await getTasksByProject(projectId);
        // NEW: Unificar nombres de campos para el servicio de riesgo
        return tasks.map(task => ({
            ...task,
            estado: task.estatus, // alias para compatibilidad
            fecha_vencimiento: task.fecha_vencimiento,
            due_date: task.fecha_vencimiento // alias para compatibilidad
        }));
    } catch (error) {
        console.error(`❌ Error obteniendo tareas del proyecto ${projectId}:`, error);
        return [];
    }
};

// NEW: Endpoint para obtener proyectos con riesgo calculado por fechas de tareas
const getProjectsRiskByDueDates = async (req, res, next) => {
    try {
        const { rol, id: userId } = req.user;
        
        // NEW: Obtener proyectos según el rol del usuario usando la función existente
        const filters = {
            search: '',
            programa: null,
            administrador: null,
            estatus: null,
            nivel_riesgo: null
        };
        
        const result = await getAllProjectsWithPagination(
            1,
            999, // Traer todos los proyectos sin paginación
            filters,
            'fecha_creacion',
            'DESC',
            userId,
            rol
        );
        
        let projects = result.projects || [];
        
        // NEW: Si no hay proyectos, retornar array vacío
        if (!projects || projects.length === 0) {
            return res.json({
                success: true,
                data: [],
                proyectosEnRiesgo: [],
                message: 'No hay proyectos para analizar'
            });
        }
        
        // NEW: Obtener usuarios para cada proyecto (para mantener compatibilidad)
        const projectsWithUsers = await Promise.all(
            projects.map(async (project) => {
                const usuarios = await getProjectUsers(project.id);
                return { ...project, usuarios, miembros: usuarios };
            })
        );
        
        // NEW: Calcular riesgo usando el servicio de riesgo por fechas
        const riskService = new ProjectRiskService();
        const projectsWithRisk = await riskService.getProjectsWithRisk(projectsWithUsers, getTasksForRiskAnalysis);
        
        // NEW: Filtrar proyectos en riesgo crítico o alto
        const proyectosEnRiesgo = projectsWithRisk.filter(p => 
            p.riesgo_calculado && (p.riesgo_calculado.nivel === 'Crítico' || p.riesgo_calculado.nivel === 'Alto')
        );
        
        res.json({
            success: true,
            data: projectsWithRisk,
            proyectosEnRiesgo: proyectosEnRiesgo,
            message: 'Análisis de riesgo por fechas de tareas completado',
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('❌ Error en getProjectsRiskByDueDates:', error);
        next(new AppError('Error al calcular riesgo de proyectos por fechas', 500));
    }
};

// NEW: Endpoint específico para dashboard - solo proyectos con riesgo resumido
const getProjectsRiskForDashboard = async (req, res, next) => {
    try {
        const { rol, id: userId } = req.user;
        
        // NEW: Obtener proyectos según el rol del usuario
        const filters = {
            search: '',
            programa: null,
            administrador: null,
            estatus: null,
            nivel_riesgo: null
        };
        
        const result = await getAllProjectsWithPagination(
            1,
            999,
            filters,
            'fecha_creacion',
            'DESC',
            userId,
            rol
        );
        
        let projects = result.projects || [];
        
        if (!projects || projects.length === 0) {
            return res.json({
                success: true,
                data: [],
                resumen: { critico: 0, alto: 0, medio: 0, bajo: 0, nulo: 0 }
            });
        }
        
        // NEW: Obtener usuarios para cada proyecto
        const projectsWithUsers = await Promise.all(
            projects.map(async (project) => {
                const usuarios = await getProjectUsers(project.id);
                return { ...project, usuarios, miembros: usuarios };
            })
        );
        
        // NEW: Calcular riesgo usando el servicio
        const riskService = new ProjectRiskService();
        const projectsWithRisk = await riskService.getProjectsWithRisk(projectsWithUsers, getTasksForRiskAnalysis);
        
        // NEW: Generar resumen para el dashboard
        const resumen = {
            critico: projectsWithRisk.filter(p => p.riesgo_calculado?.nivel === 'Crítico').length,
            alto: projectsWithRisk.filter(p => p.riesgo_calculado?.nivel === 'Alto').length,
            medio: projectsWithRisk.filter(p => p.riesgo_calculado?.nivel === 'Medio').length,
            bajo: projectsWithRisk.filter(p => p.riesgo_calculado?.nivel === 'Bajo').length,
            nulo: projectsWithRisk.filter(p => p.riesgo_calculado?.nivel === 'Nulo').length
        };
        
        res.json({
            success: true,
            data: projectsWithRisk,
            resumen,
            message: 'Datos de riesgo para dashboard'
        });
        
    } catch (error) {
        console.error('❌ Error en getProjectsRiskForDashboard:', error);
        next(new AppError('Error al obtener datos de riesgo para dashboard', 500));
    }
};

module.exports = {
    getAllProjects,
    getProjectByIdController,
    createProjectController,
    updateProjectController,
    deleteProjectController,
    assignUserToProjectController,
    removeUserFromProjectController,
    getProjectUsersController,
    // NEW: Exportar nuevas funciones
    getProjectsRiskByDueDates,
    getProjectsRiskForDashboard
};