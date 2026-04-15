// File: backend/src/models/portfolioModel.js
const { executeQuery } = require('../config/database');

// Obtener portafolios con paginación y filtros
const getAllPortfoliosWithPagination = async (
    page = 1,
    limit = 10,
    filters = {},
    sortBy = 'fecha_creacion',
    sortOrder = 'DESC',
    userId = null,
    userRole = null
) => {
    const offset = (page - 1) * limit;

    if (!userRole || !userId) {
        return { portfolios: [], total: 0 };
    }

    let whereClause = 'WHERE 1=1';
    const queryParams = [];

    // NEW: Lógica según el rol
    if (userRole === 'Superadministrador') {
        // Superadmin: ve TODOS los portafolios
        if (filters.search) {
            whereClause += ' AND (p.nombre LIKE ? OR p.descripcion LIKE ?)';
            const searchTerm = `%${filters.search}%`;
            queryParams.push(searchTerm, searchTerm);
        }
        if (filters.administrador) {
            const adminId = parseInt(filters.administrador);
            if (!isNaN(adminId)) {
                whereClause += ' AND p.id_administrador = ?';
                queryParams.push(adminId);
            }
        }
    } 
    else if (userRole === 'Administrador') {
    // NEW: Administrador ve todos los portafolios
    if (filters.search) {
        whereClause += ' AND (p.nombre LIKE ? OR p.descripcion LIKE ?)';
        const searchTerm = `%${filters.search}%`;
        queryParams.push(searchTerm, searchTerm);
    }
}
    else {
        // Otros roles: no ven portafolios
        return { portfolios: [], total: 0 };
    }

    // Validar campos de ordenamiento
    const validSortFields = ['fecha_creacion', 'nombre'];
    sortBy = validSortFields.includes(sortBy) ? sortBy : 'fecha_creacion';
    sortOrder = ['ASC', 'DESC'].includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'DESC';

    // NEW: Incluir conteo de programas asociados a cada portafolio
    const query = `
    SELECT p.id, p.nombre, p.descripcion, p.fecha_creacion, p.id_administrador,
           CONCAT(u.nombre, ' ', u.apellido) AS administrador_nombre,
           u.email AS administrador_email,
           r.nombre_rol as rol_administrador,
           COUNT(pr.id) AS total_programas
    FROM Portafolios p
    LEFT JOIN Usuarios u ON p.id_administrador = u.id
    LEFT JOIN Roles r ON u.id_rol = r.id
    LEFT JOIN programas pr ON pr.id_portafolio = p.id
    ${whereClause}
    GROUP BY p.id, p.nombre, p.descripcion, p.fecha_creacion, p.id_administrador,
             u.nombre, u.apellido, u.email, r.nombre_rol
    ORDER BY p.${sortBy} ${sortOrder}
    LIMIT ? OFFSET ?
`;

    const countQuery = `
        SELECT COUNT(*) AS total
        FROM Portafolios p
        JOIN Usuarios u ON p.id_administrador = u.id
        JOIN Roles r ON u.id_rol = r.id
        ${whereClause}
    `;

    let portfolios = [];
    let total = 0;

    try {
        portfolios = await executeQuery(query, [...queryParams, limit, offset]);
        const countResult = await executeQuery(countQuery, queryParams);
        total = countResult[0]?.total || 0;
    } catch (err) {
        console.error('Error en getAllPortfoliosWithPagination:', err);
        portfolios = [];
        total = 0;
    }

    return { portfolios, total };
};

// Obtener portafolio por ID (con permisos)
const getPortfolioById = async (id, userId = null, userRole = null) => {
    let whereClause = 'WHERE p.id = ?';
    const queryParams = [id];

    // NEW: Si es Administrador, puede ver sus propios portafolios Y los de Superadmin
    if (userRole === 'Administrador' && userId) {
        whereClause += ' AND (p.id_administrador = ? OR EXISTS (SELECT 1 FROM Usuarios u WHERE u.id = p.id_administrador AND u.id_rol = 1))';
        queryParams.push(userId);
    }

    const query = `
        SELECT p.id, p.nombre, p.descripcion, p.fecha_creacion, p.id_administrador,
               CONCAT(u.nombre, ' ', u.apellido) AS administrador_nombre,
               u.email AS administrador_email,
               r.nombre_rol as rol_administrador
        FROM Portafolios p
        JOIN Usuarios u ON p.id_administrador = u.id
        JOIN Roles r ON u.id_rol = r.id
        ${whereClause}
    `;

    const result = await executeQuery(query, queryParams);
    return result[0] || null;
};

// Crear portafolio
const createPortfolio = async (portfolioData) => {
    const { nombre, descripcion, id_administrador } = portfolioData;
    const query = `
        INSERT INTO Portafolios (nombre, descripcion, id_administrador)
        VALUES (?, ?, ?)
    `;
    return await executeQuery(query, [nombre, descripcion, id_administrador]);
};

// ✅ MODIFICADO: Actualizar portafolio (Administradores y Superadmins pueden editar CUALQUIER portafolio)
const updatePortfolio = async (id, updateData, userId = null, userRole = null) => {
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

    // ✅ CAMBIO IMPORTANTE: Administradores y Superadmins pueden editar CUALQUIER portafolio
    // Solo restringir para otros roles (Colaborador, Cliente, etc.)
    if (userRole !== 'Administrador' && userRole !== 'Superadministrador') {
        // Si no es Admin ni Superadmin, no puede editar nada
        whereClause += ' AND 1=0';
    }
    // Si es Administrador o Superadministrador: NO se agrega restricción de id_administrador

    const query = `
        UPDATE Portafolios
        SET ${fields.join(', ')}
        ${whereClause}
    `;
    return await executeQuery(query, values);
};

// ✅ MODIFICADO: Eliminar portafolio (Administradores y Superadmins pueden eliminar CUALQUIER portafolio)
const deletePortfolio = async (id, userId = null, userRole = null) => {
    let whereClause = 'WHERE id = ?';
    const queryParams = [id];

    // ✅ CAMBIO IMPORTANTE: Administradores y Superadmins pueden eliminar CUALQUIER portafolio
    // Solo restringir para otros roles (Colaborador, Cliente, etc.)
    if (userRole !== 'Administrador' && userRole !== 'Superadministrador') {
        // Si no es Admin ni Superadmin, no puede eliminar nada
        whereClause += ' AND 1=0';
    }
    // Si es Administrador o Superadministrador: NO se agrega restricción de id_administrador

    const query = `
        DELETE FROM Portafolios
        ${whereClause}
    `;
    return await executeQuery(query, queryParams);
};

// Verificar si el portafolio existe y pertenece al usuario
const checkPortfolioOwnership = async (id, userId) => {
    const query = `
        SELECT id FROM Portafolios
        WHERE id = ? AND id_administrador = ?
    `;
    const result = await executeQuery(query, [id, userId]);
    return result.length > 0;
};

module.exports = {
    getAllPortfoliosWithPagination,
    getPortfolioById,
    createPortfolio,
    updatePortfolio,
    deletePortfolio,
    checkPortfolioOwnership
};