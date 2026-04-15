// File: backend/src/services/projectRiskService.js
// NEW: Servicio especializado para cálculo de riesgo basado en fechas de tareas

class ProjectRiskService {
    /**
     * NEW: Calcula el nivel de riesgo de un proyecto basado en sus tareas
     * @param {Array} tasks - Lista de tareas del proyecto
     * @returns {Object} - Riesgo calculado con nivel, porcentaje y estadísticas
     */
    calcularRiesgoPorFechas(tasks) {
        // NEW: Si no tiene tareas, riesgo NULO (requerimiento específico)
        if (!tasks || tasks.length === 0) {
            return {
                nivel: 'Nulo',
                porcentaje: 0,
                color: '#9E9E9E',
                estadisticas: {
                    total: 0,
                    vencidas: 0,
                    pendientes: 0,
                    completadas: 0
                }
            };
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        let vencidas = 0;
        let pendientes = 0;
        let completadas = 0;

        // NEW: Clasificar cada tarea según su fecha de vencimiento
        tasks.forEach(task => {
            // NEW: Tarea completada - no genera riesgo
            const taskStatus = task.estatus || task.estado || task.status;
            if (taskStatus === 'completada' || taskStatus === 'Completada' || taskStatus === 'completed') {
                completadas++;
                return;
            }
            
            // NEW: Obtener fecha de vencimiento (soportar diferentes nombres de campo)
            const dueDateField = task.fecha_vencimiento || task.due_date || task.fecha_limite;
            if (!dueDateField) {
                // NEW: Tarea sin fecha definida se considera pendiente pero no vencida
                pendientes++;
                return;
            }
            
            const dueDate = new Date(dueDateField);
            dueDate.setHours(0, 0, 0, 0);
            
            // NEW: Comparar con fecha actual para determinar si está VENCIDA
            if (dueDate < today) {
                vencidas++; // Tarea VENCIDA - CRITERIO PRINCIPAL DE RIESGO
            } else {
                pendientes++; // Tarea pendiente pero a tiempo
            }
        });

        const totalTasks = tasks.length;
        // NEW: Porcentaje de riesgo = (tareas vencidas / total tareas) * 100
        const porcentajeRiesgo = totalTasks > 0 ? (vencidas / totalTasks) * 100 : 0;
        
        // NEW: Asignar nivel según porcentaje de tareas vencidas
        let nivel = '';
        let color = '';
        
        if (vencidas === 0) {
            nivel = 'Bajo';
            color = '#4CAF50'; // Verde
        } else if (porcentajeRiesgo <= 25) {
            nivel = 'Medio';
            color = '#FF9800'; // Naranja
        } else if (porcentajeRiesgo <= 50) {
            nivel = 'Alto';
            color = '#F44336'; // Rojo
        } else {
            nivel = 'Crítico';
            color = '#9C27B0'; // Morado
        }

        return {
            nivel,
            porcentaje: Math.round(porcentajeRiesgo * 10) / 10, // 1 decimal
            color,
            estadisticas: {
                total: totalTasks,
                vencidas,
                pendientes,
                completadas
            }
        };
    }

    /**
     * NEW: Obtiene todos los proyectos con su riesgo calculado
     * @param {Array} projects - Lista de proyectos
     * @param {Function} getTasksFn - Función para obtener tareas de un proyecto
     * @returns {Array} - Proyectos con riesgo calculado
     */
    async getProjectsWithRisk(projects, getTasksFn) {
        const projectsWithRisk = [];
        
        for (const project of projects) {
            // NEW: Obtener todas las tareas del proyecto
            const tasks = await getTasksFn(project.id);
            const riesgo = this.calcularRiesgoPorFechas(tasks);
            
            projectsWithRisk.push({
                ...project,
                riesgo_calculado: riesgo
            });
        }
        
        // NEW: Ordenar por nivel de riesgo (Crítico > Alto > Medio > Bajo > Nulo)
        const riskOrder = { 'Crítico': 4, 'Alto': 3, 'Medio': 2, 'Bajo': 1, 'Nulo': 0 };
        projectsWithRisk.sort((a, b) => {
            return riskOrder[b.riesgo_calculado.nivel] - riskOrder[a.riesgo_calculado.nivel];
        });
        
        return projectsWithRisk;
    }
}

module.exports = ProjectRiskService;