//File: backend/src/models/programModel.js
const { executeQuery } = require('../config/database');

// Obtener programas con paginación y filtros
// NEW: Versión CORREGIDA para Líderes (rol 5) usando programa_usuarios
const getAllProgramsWithPagination = async (page = 1, limit = 10, filters = {}, sortBy = 'fecha_creacion', sortOrder = 'DESC', userId = null, userRole = null) => {
  const offset = (page - 1) * limit;

  let whereClause = 'WHERE 1=1';
  let queryParams = [];

  // NEW: Detectar si es Líder (rol 5)
  const isLeader = (userRole === 5 || userRole === '5' || userRole === 'Lider');
  
  // NEW: Detectar si es Administrador
  const isAdmin = (userRole === 'Administrador' || userRole === 'Superadministrador');

  // NEW: Lógica para Líderes - Filtrar por programa_usuarios
  if (isLeader && !isAdmin) {
    console.log('🔍 Modo Líder - Filtrando por programa_usuarios para userId:', userId);
    
    // NEW: Agregar JOIN con programa_usuarios
    // NOTA: Esto requiere modificar la consulta principal para incluir el JOIN
    
    // Guardamos el userId para usarlo en el filtro
    whereClause += ` AND pr.id IN (
      SELECT DISTINCT pu.id_programa 
      FROM programa_usuarios pu 
      WHERE pu.id_usuario = ?
    )`;
    queryParams.push(userId);
    
    // NEW: Filtro de portafolio para líderes
    if (filters.portafolio) {
      whereClause += ` AND pr.id_portafolio = ?`;
      queryParams.push(filters.portafolio);
    }
  }
  // NEW: Lógica para Administradores - Ven TODO
  else if (isAdmin) {
    console.log('🔍 Modo Administrador - Sin restricciones');
    
    // NEW: Solo aplicar filtro de portafolio si existe
    if (filters.portafolio) {
      whereClause += ` AND pr.id_portafolio = ?`;
      queryParams.push(filters.portafolio);
    }
  }
  // NEW: Lógica original para otros roles (Clientes, Colaboradores)
  else {
    console.log('🔍 Modo Otro Rol - Usando lógica de proyectos');
    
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

  // Filtros de búsqueda (comunes para todos)
  if (filters.search) {
    whereClause += ' AND (pr.nombre LIKE ? OR pr.descripcion LIKE ?)';
    const searchTerm = `%${filters.search}%`;
    queryParams.push(searchTerm, searchTerm);
  }
  
  // Filtro de administrador (solo para admins)
  if (filters.administrador && isAdmin) {
    whereClause += ' AND pr.id_administrador = ?';
    queryParams.push(filters.administrador);
  }

  // Validar campos de ordenamiento
  const validSortFields = ['fecha_creacion', 'nombre'];
  const validSortOrders = ['ASC', 'DESC'];

  if (!validSortFields.includes(sortBy)) sortBy = 'fecha_creacion';
  if (!validSortOrders.includes(sortOrder.toUpperCase())) sortOrder = 'DESC';

  // NEW: Consulta principal modificada para incluir el campo id_rol_usuario si es necesario
  const query = `
  SELECT 
    pr.id, 
    pr.nombre, 
    pr.descripcion, 
    pr.fecha_creacion, 
    pr.id_portafolio, 
    pr.id_administrador,
    pr.id_tipo_proyecto_programa, 
    tp.nombre_tipo as tipo_proyecto_programa,
    p.nombre as portafolio_nombre,
    CONCAT(u.nombre, ' ', u.apellido) as administrador_nombre,
    u.email as administrador_email,
    -- 🔥 NEW: Contar proyectos activos de este programa
    (
      SELECT COUNT(*) 
      FROM proyectos proy 
      WHERE proy.id_programa = pr.id 
    ) as total_proyectos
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

  console.log('🔍 Query:', query);
  console.log('🔍 Params:', [...queryParams, limit, offset]);

  const [programs, countResult] = await Promise.all([
    executeQuery(query, [...queryParams, limit, offset]),
    executeQuery(countQuery, queryParams)
  ]);

  console.log('🔍 Programas encontrados:', programs.length);

  return {
    programs,
    total: countResult[0].total
  };
};

// Obtener programa por ID
// NEW: Versión CORREGIDA para obtener programa por ID incluyendo líderes
const getProgramById = async (id, userId = null, userRole = null) => {
  let whereClause = "WHERE pr.id = ?";
  let queryParams = [id];

  // NEW: Detectar si es Líder (rol 5)
  const isLeader = (userRole === 5 || userRole === '5' || userRole === 'Lider');
  const isAdmin = (userRole === 'Administrador' || userRole === 'Superadministrador');

  // NEW: Lógica para Líderes - Verificar en programa_usuarios
  if (isLeader && !isAdmin) {
    whereClause += ` AND pr.id IN (
      SELECT DISTINCT pu.id_programa 
      FROM programa_usuarios pu 
      WHERE pu.id_usuario = ?
    )`;
    queryParams.push(userId);
  }
  // NEW: Lógica para Administradores - Sin restricciones
  else if (!isAdmin) {
    // Lógica original para otros roles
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

  console.log('🔍 getProgramById Query:', query);
  console.log('🔍 getProgramById Params:', queryParams);

  const result = await executeQuery(query, queryParams);
  
  if (result[0]) {
    // NEW: Obtener el rol del usuario en este programa
    const roleQuery = `
      SELECT r.nombre_rol, r.id as id_rol
      FROM programa_usuarios pu
      JOIN roles r ON pu.id_rol = r.id
      WHERE pu.id_programa = ? AND pu.id_usuario = ?
    `;
    const roleResult = await executeQuery(roleQuery, [id, userId]);
    result[0].mi_rol_en_programa = roleResult[0] || null;
  }
  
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

// Verificar si el portafolio pertenece al usuario
const checkPortfolioOwnership = async (portfolioId, userId, userRole) => {
  if (userRole === 'Administrador' || userRole === 'Superadministrador') {
    const query = `SELECT id FROM Portafolios WHERE id = ?`;
    const result = await executeQuery(query, [portfolioId]);
    return result.length > 0;
  }

  const query = `
    SELECT id FROM Portafolios 
    WHERE id = ? AND id_administrador = ?
  `;
  const result = await executeQuery(query, [portfolioId, userId]);
  return result.length > 0;
};

// Asignar usuarios a un programa
const assignProgramUsers = async (programId, users) => {
  if (!users || users.length === 0) {
    console.log('⚠️ No hay usuarios para asignar');
    return;
  }
  
  console.log('📝 assignProgramUsers - ProgramId:', programId);
  console.log('📝 assignProgramUsers - Users:', JSON.stringify(users));
  
  try {
    for (const user of users) {
      const query = `
        INSERT INTO programa_usuarios (id_programa, id_usuario, id_rol)
        VALUES (?, ?, ?)
      `;
      const params = [programId, user.id_usuario, user.id_rol];
      
      console.log('📝 Ejecutando query:', query);
      console.log('📝 Parámetros:', params);
      
      const result = await executeQuery(query, params);
      console.log(`✅ Usuario ${user.id_usuario} asignado como rol ${user.id_rol}`);
    }
    
    console.log('✅ Todos los usuarios asignados correctamente');
    return { success: true };
  } catch (error) {
    console.error('❌ Error en assignProgramUsers:', error);
    console.error('❌ Detalles del error:', error.message);
    throw error;
  }
};

// Eliminar todos los usuarios de un programa
const deleteProgramUsers = async (programId) => {
  const query = `DELETE FROM programa_usuarios WHERE id_programa = ?`;
  return await executeQuery(query, [programId]);
};

// Obtener usuarios de un programa por rol
const getProgramUsersByRole = async (programId, roleId, userId = null, userRole = null) => {
  let whereClause = 'WHERE pu.id_programa = ? AND pu.id_rol = ?';
  let queryParams = [programId, roleId];

  if (userRole !== 'Administrador' && userRole !== 'Superadministrador') {
    const program = await getProgramById(programId, userId, userRole);
    if (!program) return [];
  }

  const query = `
    SELECT u.id, CONCAT(u.nombre, ' ', u.apellido) as nombre_completo, 
           u.nombre, u.apellido, u.email, u.id_rol
    FROM programa_usuarios pu
    JOIN usuarios u ON pu.id_usuario = u.id
    ${whereClause}
    ORDER BY u.nombre, u.apellido
  `;

  const result = await executeQuery(query, queryParams);
  return result;
};

module.exports = {
  getAllProgramsWithPagination,
  getProgramById,
  createProgram,
  updateProgram,
  deleteProgram,
  checkProgramOwnership,
  checkPortfolioOwnership,
  assignProgramUsers,
  deleteProgramUsers,
  getProgramUsersByRole
};