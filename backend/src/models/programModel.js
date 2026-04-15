//File: backend/src/models/programModel.js
const { executeQuery } = require('../config/database');

// Obtener programas con paginación y filtros
// NEW: Versión CORREGIDA para Administradores
const getAllProgramsWithPagination = async (page = 1, limit = 10, filters = {}, sortBy = 'fecha_creacion', sortOrder = 'DESC', userId = null, userRole = null) => {
  const offset = (page - 1) * limit;

  let whereClause = 'WHERE 1=1';
  let queryParams = [];

  // NEW: Los roles de 'Superadministrador' y 'Administradores' ven TODOS los programas sin restricciones
  if (userRole === 'Administrador' || userRole === 'Superadministrador') {
    // NEW: Solo aplicar filtro de portafolio si existe
    if (filters.portafolio) {
      whereClause += ` AND pr.id_portafolio = ?`;
      queryParams.push(filters.portafolio);
    }
    // NEW: No agregar ninguna otra restricción para Administradores
  } else {
    // NEW: Lógica original para otros roles (Cliente, Colaborador)
    if (filters.portafolio) {
      whereClause += ` AND pr.id_portafolio = ? AND pr.id IN (
        SELECT DISTINCT p.id_programa 
        FROM proyectos p 
        INNER JOIN proyecto_usuarios pu ON pu.id_proyecto = p.id 
        WHERE pu.id_usuario = ?
      )`;
      queryParams.push(filters.portafolio, userId);
    } else {
      whereClause += ` AND (pr.id_administrador = ? OR pr.id IN (
        SELECT DISTINCT p.id_programa 
        FROM proyectos p 
        INNER JOIN proyecto_usuarios pu ON pu.id_proyecto = p.id 
        WHERE pu.id_usuario = ?
      ))`;
      queryParams.push(userId, userId);
    }
  }

  // Resto del código igual (filtros de búsqueda, etc.)
  if (filters.search) {
    whereClause += ' AND (pr.nombre LIKE ? OR pr.descripcion LIKE ?)';
    const searchTerm = `%${filters.search}%`;
    queryParams.push(searchTerm, searchTerm);
  }
  
  // NEW: Filtro de portafolio para NO Administradores (ya manejado arriba)
  if (filters.portafolio && userRole !== 'Administrador') {
    whereClause += ' AND pr.id_portafolio = ?';
    queryParams.push(filters.portafolio);
  }
  
  if (filters.administrador) {
    whereClause += ' AND pr.id_administrador = ?';
    queryParams.push(filters.administrador);
  }

  // Resto del código sin cambios...
  const validSortFields = ['fecha_creacion', 'nombre'];
  const validSortOrders = ['ASC', 'DESC'];

  if (!validSortFields.includes(sortBy)) sortBy = 'fecha_creacion';
  if (!validSortOrders.includes(sortOrder.toUpperCase())) sortOrder = 'DESC';

  const query = `
    SELECT pr.id, pr.nombre, pr.descripcion, pr.fecha_creacion, pr.id_portafolio, pr.id_administrador,
           pr.id_tipo_proyecto_programa, tp.nombre_tipo as tipo_proyecto_programa,
           p.nombre as portafolio_nombre,
           CONCAT(u.nombre, ' ', u.apellido) as administrador_nombre,
           u.email as administrador_email
    FROM Programas pr
    JOIN Portafolios p ON pr.id_portafolio = p.id
    JOIN Usuarios u ON pr.id_administrador = u.id
    LEFT JOIN Tipos_Proyecto tp ON pr.id_tipo_proyecto_programa = tp.id
    ${whereClause}
    ORDER BY pr.${sortBy} ${sortOrder}
    LIMIT ? OFFSET ?
  `;

  const countQuery = `
    SELECT COUNT(*) as total
    FROM Programas pr
    JOIN Portafolios p ON pr.id_portafolio = p.id
    JOIN Usuarios u ON pr.id_administrador = u.id
    ${whereClause}
  `;

  const [programs, countResult] = await Promise.all([
    executeQuery(query, [...queryParams, limit, offset]),
    executeQuery(countQuery, queryParams)
  ]);

  return {
    programs,
    total: countResult[0].total
  };
};

// Obtener programa por ID
// NEW: Versión CORREGIDA para obtener programa por ID
const getProgramById = async (id, userId = null, userRole = null) => {
  let whereClause = "WHERE pr.id = ?";
  let queryParams = [id];

  // NEW: Solo aplicar restricción si NO es Administrador
  if (userRole !== "Administrador" && userRole !== "Superadministrador") {
    whereClause += ` AND (pr.id_administrador = ? OR pr.id IN (
  SELECT DISTINCT p.id_programa 
  FROM proyectos p 
  INNER JOIN proyecto_usuarios pu ON pu.id_proyecto = p.id 
  WHERE pu.id_usuario = ?
  ))`;
    queryParams.push(userId, userId);
  }

  const query = `
    SELECT pr.id, pr.nombre, pr.descripcion, pr.fecha_creacion, pr.id_portafolio, pr.id_administrador,
           pr.id_tipo_proyecto_programa, tp.nombre_tipo as tipo_proyecto_programa,
           p.nombre as portafolio_nombre,
           CONCAT(u.nombre, ' ', u.apellido) as administrador_nombre,
           u.email as administrador_email
    FROM Programas pr
    JOIN Portafolios p ON pr.id_portafolio = p.id
    JOIN Usuarios u ON pr.id_administrador = u.id
    LEFT JOIN Tipos_Proyecto tp ON pr.id_tipo_proyecto_programa = tp.id
    ${whereClause}
  `;

  const result = await executeQuery(query, queryParams);
  return result[0] || null;
};

// Crear programa
const createProgram = async (programData) => {
  const { nombre, descripcion, id_portafolio, id_administrador, id_tipo_proyecto_programa } = programData;
  const query = `
    INSERT INTO Programas (nombre, descripcion, id_portafolio, id_administrador, id_tipo_proyecto_programa)
    VALUES (?, ?, ?, ?, ?)
  `;
  return await executeQuery(query, [nombre, descripcion, id_portafolio, id_administrador, id_tipo_proyecto_programa]);
};

// Actualizar programa
// NEW: Actualizar programa - CORREGIDO para Administrador
const updateProgram = async (id, updateData, userId = null, userRole = null) => {
  const fields = [];
  const values = [];

  Object.keys(updateData).forEach(key => {
    if (updateData[key] !== undefined && key !== 'id') {
      fields.push(`${key} = ?`);
      values.push(updateData[key]);
    }
  });

  if (fields.length === 0) {
    throw new Error('No hay campos para actualizar');
  }

  values.push(id);

  let whereClause = 'WHERE id = ?';
  let queryParams = [...values];

  // NEW: Solo aplicar restricción de ownership si NO es Administrador
  if (userRole !== 'Administrador' && userRole !== 'Superadministrador') {
    whereClause += ' AND id_administrador = ?';
    queryParams.push(userId);
  }

  const query = `
    UPDATE Programas
    SET ${fields.join(', ')}
    ${whereClause}
  `;

  console.log('🔍 updateProgram - Query:', query);
  console.log('🔍 updateProgram - Params:', queryParams);

  const result = await executeQuery(query, queryParams);
  console.log('🔍 updateProgram - Resultado:', result);
  
  return result;
};

// Eliminar programa
const deleteProgram = async (id, userId = null, userRole = null) => {
  let whereClause = 'WHERE id = ?';
  let queryParams = [id];

  // NEW: Solo aplicar restricción si NO es Administrador
  if (userRole !== 'Administrador' && userRole !== 'Superadministrador') {
    whereClause += ' AND id_administrador = ?';
    queryParams.push(userId);
  }

  const query = `
    DELETE FROM Programas 
    ${whereClause}
  `;

  return await executeQuery(query, queryParams);
};

// Verificar si el programa existe y pertenece al usuario
const checkProgramOwnership = async (id, userId, userRole) => {
  // NEW: Administradores y Superadmins tienen ownership automático
  if (userRole === 'Administrador' || userRole === 'Superadministrador') {
    return true;
  }

  const query = `
    SELECT id FROM Programas 
    WHERE id = ? AND id_administrador = ?
  `;

  const result = await executeQuery(query, [id, userId]);
  return result.length > 0;
};

// Verificar si el portafolio pertenece al usuario (para validar al crear programa)
const checkPortfolioOwnership = async (portfolioId, userId, userRole) => {
  // NEW: Administradores pueden usar CUALQUIER portafolio existente
  if (userRole === 'Administrador' || userRole === 'Superadministrador') {
    const query = `SELECT id FROM Portafolios WHERE id = ?`;
    const result = await executeQuery(query, [portfolioId]);
    return result.length > 0;  // Solo verifica que existe
  }

  // Resto para otros roles...
  const query = `
    SELECT id FROM Portafolios 
    WHERE id = ? AND id_administrador = ?
  `;
  const result = await executeQuery(query, [portfolioId, userId]);
  return result.length > 0;
};

module.exports = {
  getAllProgramsWithPagination,
  getProgramById,
  createProgram,
  updateProgram,
  deleteProgram,
  checkProgramOwnership,
  checkPortfolioOwnership
};