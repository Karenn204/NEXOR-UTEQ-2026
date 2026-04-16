//File: backend/src/controllers/programController.js
const {
  getAllProgramsWithPagination,
  getProgramById,
  createProgram,
  updateProgram,
  deleteProgram,
  checkPortfolioOwnership,
  assignProgramUsers,
  getProgramUsersByRole,
} = require('../models/programModel');
const { AppError } = require('../utils/errorHandler');

const getAllPrograms = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = '',
      portafolio = null,
      administrador = null,
      sortBy = 'fecha_creacion',
      sortOrder = 'DESC'
    } = req.query;

    const filters = {
      search: search.trim(),
      portafolio: portafolio ? parseInt(portafolio) : null,
      administrador: administrador ? parseInt(administrador) : null
    };

    const result = await getAllProgramsWithPagination(
      parseInt(page),
      parseInt(limit),
      filters,
      sortBy,
      sortOrder,
      req.user.id,
      req.user.rol
    );
    // NEW: Para cada programa, obtener líderes y clientes
    const { getProgramUsersByRole } = require('../models/programModel');
    
    for (const program of result.programs) {
      // Obtener líderes (rol_id = 5)
      program.lideres = await getProgramUsersByRole(program.id, 5, req.user.id, req.user.rol);
      // Obtener clientes (rol_id = 4)
      program.clientes = await getProgramUsersByRole(program.id, 4, req.user.id, req.user.rol);
    }
    
    res.status(200).json({
      success: true,
      message: 'Programas obtenidos exitosamente',
      data: result.programs,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(result.total / parseInt(limit)),
        totalItems: result.total,
        itemsPerPage: parseInt(limit),
        hasNextPage: parseInt(page) < Math.ceil(result.total / parseInt(limit)),
        hasPreviousPage: parseInt(page) > 1
      }
    });
  } catch (error) {
    next(error);
  }
};

const getProgramByIdController = async (req, res, next) => {
  try {
    const { id } = req.params;

    const program = await getProgramById(id, req.user.id, req.user.rol);
    if (!program) {
      return next(new AppError('Programa no encontrado', 404));
    }
    // NEW: Obtener líderes y clientes del programa
    const lideres = await getProgramUsersByRole(id, 5, req.user.id, req.user.rol);
    const clientes = await getProgramUsersByRole(id, 4, req.user.id, req.user.rol);
    
    // NEW: Agregar líderes y clientes al objeto del programa
    program.lideres = lideres;
    program.clientes = clientes;

    res.status(200).json({
      success: true,
      message: 'Programa obtenido exitosamente',
      data: program
    });
  } catch (error) {
    next(error);
  }
};

// NEW: Crear programa con líderes y clientes
const createProgramController = async (req, res, next) => {
  try {
    const { nombre, descripcion, id_portafolio, id_tipo_proyecto_programa, lideres = [], clientes = [] } = req.body;

    console.log('========== CREATE PROGRAM ==========');
    console.log('📝 Datos:', { nombre, descripcion, id_portafolio, id_tipo_proyecto_programa });
    console.log('📝 Líderes IDs:', lideres);
    console.log('📝 Clientes IDs:', clientes);

    const portfolioExists = await checkPortfolioOwnership(id_portafolio, req.user.id, req.user.rol);
    if (!portfolioExists) {
      return next(new AppError('Portafolio no encontrado o no tienes permisos para crear programas en él', 403));
    }

    const id_administrador = req.user.rol === 'Administrador' ? req.user.id : req.body.id_administrador;

    // Crear programa
    const result = await createProgram({
      nombre,
      descripcion,
      id_portafolio,
      id_administrador,
      id_tipo_proyecto_programa
    });

    const programId = result.insertId;
    console.log('✅ Programa creado con ID:', programId);

    // NEW: Asignar usuarios con la función corregida
    const allUsers = [];
    
    // NEW: Líderes (rol_id = 5 según tu BD)
    if (lideres && lideres.length > 0) {
      lideres.forEach(id_usuario => {
        allUsers.push({ id_usuario, id_rol: 5 });
      });
    }
    
    // NEW: Clientes (rol_id = 4)
    if (clientes && clientes.length > 0) {
      clientes.forEach(id_usuario => {
        allUsers.push({ id_usuario, id_rol: 4 });
      });
    }
    
    console.log('👥 Usuarios a asignar:', JSON.stringify(allUsers));
    
    if (allUsers.length > 0) {
      const { assignProgramUsers } = require('../models/programModel');
      await assignProgramUsers(programId, allUsers);
      console.log('✅ Usuarios asignados correctamente');
    } else {
      console.log('⚠️ No hay usuarios para asignar');
    }

    // NEW: Respuesta exitosa
    res.status(201).json({
      success: true,
      message: 'Programa creado exitosamente',
      data: {
        id: programId,
        nombre,
        descripcion,
        id_portafolio,
        id_administrador,
        id_tipo_proyecto_programa,
        lideres: lideres || [],
        clientes: clientes || []
      }
    });
    
  } catch (error) {
    console.error('❌ Error en createProgramController:', error);
    next(error);
  }
};

// NEW: Actualizar programa con líderes y clientes - CORREGIDO
const updateProgramController = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    console.log('🔍 updateProgramController - Programa ID:', id);
    console.log('🔍 updateProgramController - Datos recibidos:', updateData);
    console.log('🔍 updateProgramController - Usuario:', { id: req.user.id, rol: req.user.rol });

    const existingProgram = await getProgramById(id, req.user.id, req.user.rol);
    if (!existingProgram) {
      return next(new AppError('Programa no encontrado', 404));
    }

    // Solo validar portafolio si está CAMBIANDO el portafolio
    if (updateData.id_portafolio && updateData.id_portafolio !== existingProgram.id_portafolio) {
      console.log('🔍 Detectado cambio de portafolio:', {
        from: existingProgram.id_portafolio,
        to: updateData.id_portafolio
      });
      
      const portfolioExists = await checkPortfolioOwnership(updateData.id_portafolio, req.user.id, req.user.rol);
      if (!portfolioExists) {
        return next(new AppError('Portafolio no encontrado', 404));
      }
    } else {
      delete updateData.id_portafolio;
      console.log('🔍 No se está cambiando el portafolio, eliminando del update');
    }

    // NEW: Extraer líderes y clientes del updateData
    const { lideres, clientes, ...programUpdateData } = updateData;

    // NEW: Actualizar líderes y clientes si se proporcionaron
    if (lideres !== undefined || clientes !== undefined) {
      // Eliminar todas las asignaciones actuales
      const { deleteProgramUsers } = require('../models/programModel');
      await deleteProgramUsers(id);
      
      // Reinsertar nuevos usuarios
      const allUsers = [];
      
      if (lideres && lideres.length > 0) {
        lideres.forEach(id_usuario => {
          allUsers.push({ id_usuario, id_rol: 5 });
        });
      }
      
      if (clientes && clientes.length > 0) {
        clientes.forEach(id_usuario => {
          allUsers.push({ id_usuario, id_rol: 4 });
        });
      }
      
      if (allUsers.length > 0) {
        const { assignProgramUsers } = require('../models/programModel');
        await assignProgramUsers(id, allUsers);
      }
    }

    // Administradores pueden modificar TODOS los campos
    if (req.user.rol !== 'Administrador' && req.user.rol !== 'Superadministrador') {
      delete programUpdateData.id_administrador;
    }

    // Limpiar undefined
    Object.keys(programUpdateData).forEach(key => {
      if (programUpdateData[key] === undefined || programUpdateData[key] === '') {
        delete programUpdateData[key];
      }
    });

    console.log('🔍 Datos finales para actualizar:', programUpdateData);

    // Si no hay datos para actualizar, retornar error
    if (Object.keys(programUpdateData).length === 0 && lideres === undefined && clientes === undefined) {
      return next(new AppError('No hay datos para actualizar', 400));
    }

    // NEW: Actualizar datos básicos si hay cambios
    if (Object.keys(programUpdateData).length > 0) {
      const result = await updateProgram(id, programUpdateData, req.user.id, req.user.rol);
      
      if (result.affectedRows === 0 && lideres === undefined && clientes === undefined) {
        return res.status(200).json({
          success: true,
          message: 'No hubo cambios en el programa',
          data: await getProgramById(id, req.user.id, req.user.rol)
        });
      }
    }

    const updatedProgram = await getProgramById(id, req.user.id, req.user.rol);
    
    // NEW: Obtener líderes y clientes actualizados
    const { getProgramUsersByRole } = require('../models/programModel');
    updatedProgram.lideres = await getProgramUsersByRole(id, 5, req.user.id, req.user.rol);
    updatedProgram.clientes = await getProgramUsersByRole(id, 4, req.user.id, req.user.rol);

    res.status(200).json({
      success: true,
      message: 'Programa actualizado exitosamente',
      data: updatedProgram
    });
  } catch (error) {
    console.error('❌ Error en updateProgramController:', error);
    next(error);
  }
};

const deleteProgramController = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verificar si el programa existe
    const existingProgram = await getProgramById(id, req.user.id, req.user.rol);
    if (!existingProgram) {
      return next(new AppError('Programa no encontrado', 404));
    }

    const result = await deleteProgram(id, req.user.id, req.user.rol);

    if (result.affectedRows === 0) {
      return next(new AppError('No se pudo eliminar el programa', 400));
    }

    res.status(200).json({
      success: true,
      message: 'Programa eliminado exitosamente'
    });
  } catch (error) {
    next(error);
  }
};

// NEW: Obtener líderes de un programa
const getProgramLideres = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { getProgramUsersByRole } = require('../models/programModel');
    
    const lideres = await getProgramUsersByRole(id, 5, req.user.id, req.user.rol);
    
    res.status(200).json({
      success: true,
      data: lideres
    });
  } catch (error) {
    next(error);
  }
};

// NEW: Obtener clientes de un programa
const getProgramClientes = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { getProgramUsersByRole } = require('../models/programModel');
    
    const clientes = await getProgramUsersByRole(id, 4, req.user.id, req.user.rol);
    
    res.status(200).json({
      success: true,
      data: clientes
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllPrograms,
  getProgramByIdController,
  createProgramController,
  updateProgramController,
  deleteProgramController,
  getProgramLideres, // NEW
  getProgramClientes // NEW
};