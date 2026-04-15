// File: backend/src/test/checkUserPortfolios.js

// NEW: Usar alias para evitar conflictos de nombres
const { getAllPortfoliosWithPagination: getPortfolios } = require('../models/portfolioModel');
const { getAllPortfoliosWithPagination: getProgramas } = require('../models/programModel');
const { getAllPortfoliosWithPagination: getProyectos } = require('../models/projectModel');

const checkUserPortfolios = async (userId, userRole = 'Administrador') => {
    try {
        // NEW: Obtener portafolios
        const portfoliosResult = await getPortfolios(1, 50, {}, 'fecha_creacion', 'DESC', userId, userRole);
        console.log(`📌 Portafolios del usuario ${userId}:`);
        portfoliosResult.portfolios.forEach(p => {
            console.log(`- [${p.id}] ${p.nombre} (Admin ID: ${p.id_administrador})`);
        });
        console.log(`Total de portafolios: ${portfoliosResult.total}\n`);

        // NEW: Obtener programas
        const programasResult = await getProgramas(1, 50, {}, 'fecha_creacion', 'DESC', userId, userRole);
        console.log(`📌 Programas del usuario ${userId}:`);
        programasResult.portfolios.forEach(p => {  // Cambiar "portfolios" si tu model devuelve otro nombre
            console.log(`- [${p.id}] ${p.nombre} (Admin ID: ${p.id_administrador})`);
        });
        console.log(`Total de programas: ${programasResult.total}\n`);

        // NEW: Obtener proyectos
        const proyectosResult = await getProyectos(1, 50, {}, 'fecha_creacion', 'DESC', userId, userRole);
        console.log(`📌 Proyectos del usuario ${userId}:`);
        proyectosResult.portfolios.forEach(p => {  // Cambiar "portfolios" si tu model devuelve otro nombre
            console.log(`- [${p.id}] ${p.nombre} (Admin ID: ${p.id_administrador})`);
        });
        console.log(`Total de proyectos: ${proyectosResult.total}\n`);

    } catch (err) {
        // NEW: Mensaje unificado de error
        console.error('❌ Error al obtener datos del usuario:', err);
    }
};

// Cambia este ID por el del usuario con el que estás logueado
const loggedInUserId = 5;  
checkUserPortfolios(loggedInUserId);