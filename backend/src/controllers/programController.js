//File: backend/src/controllers/programController.js
const {
  getAllProgramsWithPagination,
  getProgramById,
  createProgram,
  updateProgram,
  deleteProgram,
  checkPortfolioOwnership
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

    res.status(200).json({
      success: true,
      message: 'Programa obtenido exitosamente',
      data: program
    });
  } catch (error) {
    next(error);
  }
};

const createProgramController = async (req, res, next) => {
  try {
    const { nombre, descripcion, id_portafolio, id_tipo_proyecto_programa } = req.body;

    const portfolioExists = await checkPortfolioOwnership(id_portafolio, req.user.id, req.user.rol);
    if (!portfolioExists) {
      return next(new AppError('Portafolio no encontrado o no tienes permisos para crear programas en él', 403));
    }

    const id_administrador = req.user.rol === 'Administrador' ? req.user.id : req.body.id_administrador;

    const result = await createProgram({
      nombre,
      descripcion,
      id_portafolio,
      id_administrador,
      id_tipo_proyecto_programa
    });

    const newProgram = await getProgramById(result.insertId, req.user.id, req.user.rol);

    res.status(201).json({
      success: true,
      message: 'Programa creado exitosamente',
      data: newProgram
    });
  } catch (error) {
    next(error);
  }
};

// NEW: Actualizar programa - CORREGIDO (Administradores pueden cambiar todo)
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

    // NEW: Solo validar portafolio si está CAMBIANDO el portafolio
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
      // NEW: Si no está cambiando el portafolio, eliminar del updateData
      delete updateData.id_portafolio;
      console.log('🔍 No se está cambiando el portafolio, eliminando del update');
    }

    // NEW: Administradores pueden modificar TODOS los campos
    if (req.user.rol !== 'Administrador' && req.user.rol !== 'Superadministrador') {
      delete updateData.id_administrador;
    }

    // NEW: Limpiar undefined
    Object.keys(updateData).forEach(key => {
      if (updateData[key] === undefined || updateData[key] === '') {
        delete updateData[key];
      }
    });

    console.log('🔍 Datos finales para actualizar:', updateData);

    // NEW: Si no hay datos para actualizar, retornar error
    if (Object.keys(updateData).length === 0) {
      return next(new AppError('No hay datos para actualizar', 400));
    }

    const result = await updateProgram(id, updateData, req.user.id, req.user.rol);

if (result.affectedRows === 0) {
  return res.status(200).json({
    success: true,
    message: 'No hubo cambios en el programa',
    data: await getProgramById(id, req.user.id, req.user.rol)
  });
}

    const updatedProgram = await getProgramById(id, req.user.id, req.user.rol);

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

module.exports = {
  getAllPrograms,
  getProgramByIdController,
  createProgramController,
  updateProgramController,
  deleteProgramController
};