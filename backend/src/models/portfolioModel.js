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

    // NEW: Validar userRole y userId para evitar error 500
    if (!userRole || !userId) {
        return { portfolios: [], total: 0 }; // NEW: retornar vacío si no hay usuario autenticado
    }

    // NEW: Si NO es SUPERADMIN, no devuelve portafolios (igual que antes)
    if (userRole !== 'Superadministrador') {
        return { portfolios: [], total: 0 };
    }

    let whereClause = 'WHERE 1=1';
    const queryParams = [];

    // NEW: Filtros de búsqueda
    if (filters.search) {
        whereClause += ' AND (p.nombre LIKE ? OR p.descripcion LIKE ?)';
        const searchTerm = `%${filters.search}%`;
        queryParams.push(searchTerm, searchTerm);
    }

    // NEW: Filtro por administrador (solo si es SUPERADMIN y se especifica)
    if (filters.administrador) {
        const adminId = parseInt(filters.administrador); // NEW: asegurar número
        if (!isNaN(adminId)) {
            whereClause += ' AND p.id_administrador = ?';
            queryParams.push(adminId);
        }
    }

    // Validar campos de ordenamiento
    const validSortFields = ['fecha_creacion', 'nombre'];
    sortBy = validSortFields.includes(sortBy) ? sortBy : 'fecha_creacion';

    // NEW: Asegurar mayúsculas en sortOrder
    sortOrder = ['ASC', 'DESC'].includes(sortOrder.toUpperCase())
        ? sortOrder.toUpperCase()
        : 'DESC';

    // Consulta principal
    const query = `
        SELECT p.id, p.nombre, p.descripcion, p.fecha_creacion, p.id_administrador,
               CONCAT(u.nombre, ' ', u.apellido) AS administrador_nombre,
               u.email AS administrador_email
        FROM Portafolios p
        JOIN Usuarios u ON p.id_administrador = u.id
        ${whereClause}
        ORDER BY p.${sortBy} ${sortOrder}
        LIMIT ? OFFSET ?
    `;

    // Consulta para contar total
    const countQuery = `
        SELECT COUNT(*) AS total
        FROM Portafolios p
        JOIN Usuarios u ON p.id_administrador = u.id
        ${whereClause}
    `;

    // NEW: Manejo seguro de executeQuery y retorno
    let portfolios = [];
    let total = 0;

    try {
        portfolios = await executeQuery(query, [...queryParams, limit, offset]);
        const countResult = await executeQuery(countQuery, queryParams);
        total = countResult[0]?.total || 0; // NEW: manejar caso de total vacío
    } catch (err) {
        console.error('Error en getAllPortfoliosWithPagination:', err); // NEW: log para debugging
        portfolios = [];
        total = 0;
    }

    return { portfolios, total };
};

// Obtener portafolio por ID
const getPortfolioById = async (id, userId = null, userRole = null) => {
    let whereClause = 'WHERE p.id = ?';
    const queryParams = [id];

    // NEW: Validar userId si es Administrador
    if (userRole === 'Administrador' && userId) {
        whereClause += ' AND p.id_administrador = ?';
        queryParams.push(userId);
    }

    const query = `
        SELECT p.id, p.nombre, p.descripcion, p.fecha_creacion, p.id_administrador,
               CONCAT(u.nombre, ' ', u.apellido) AS administrador_nombre,
               u.email AS administrador_email
        FROM Portafolios p
        JOIN Usuarios u ON p.id_administrador = u.id
        ${whereClause}
    `;

    const result = await executeQuery(query, queryParams);
    return result[0] || null; // NEW: retorno seguro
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

// Actualizar portafolio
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

    if (userRole === 'Administrador' && userId) {
        whereClause += ' AND id_administrador = ?';
        values.push(userId);
    }

    const query = `
        UPDATE Portafolios
        SET ${fields.join(', ')}
        ${whereClause}
    `;
    return await executeQuery(query, values);
};

// Eliminar portafolio
const deletePortfolio = async (id, userId = null, userRole = null) => {
    let whereClause = 'WHERE id = ?';
    const queryParams = [id];

    if (userRole === 'Administrador' && userId) {
        whereClause += ' AND id_administrador = ?';
        queryParams.push(userId);
    }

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