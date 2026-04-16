// File: frontend/src/pages/Lider/LiderDashboard/DashboardMetricsContent.jsx
import React, { useState, useEffect, useRef } from "react";
import {
  Card,
  Row,
  Col,
  Statistic,
  Table,
  List,
  Select,
  DatePicker,
  Spin,
  Tag,
  Badge,
  Typography,
  Space,
  Divider,
  Button,
  Avatar,
  message,
  Tooltip as AntTooltip,
  Progress,
} from "antd";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  DashboardOutlined,
  ProjectOutlined,
  TeamOutlined,
  FileTextOutlined,
  CalendarOutlined,
  AlertOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import "./DashboardMetricsContent.css";
import dashboardService from "../../../services/dashboardService";
import useAuth from "../../../contexts/useAuth";
import programService from "../../../services/programService";
import projectService from "../../../services/projectService";

const { Title, Text } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;

const DashboardMetricsContent = () => {
  // Auth context
  const { user, loading: authLoading, isAuthenticated } = useAuth();

  // Estados para los datos
  const [generalSummary, setGeneralSummary] = useState(null);
  const [projectsStatus, setProjectsStatus] = useState([]);
  const [tasksStatus, setTasksStatus] = useState([]);
  const [tasksPriority, setTasksPriority] = useState([]);
  const [pendingDocuments, setPendingDocuments] = useState({
    total: 0,
    documents: [],
  });
  const [scheduledMeetings, setScheduledMeetings] = useState({
    today: 0,
    week: 0,
    meetings: [],
  });
  // KPIs
  const [kpis, setKpis] = useState(null);

  // Estados de carga
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingCharts, setLoadingCharts] = useState(true);
  const [loadingTables, setLoadingTables] = useState(true);
  const [loadingKpis, setLoadingKpis] = useState(true);

  // Estados de filtros
  const [selectedPortfolio, setSelectedPortfolio] = useState("all");
  const [selectedProgram, setSelectedProgram] = useState("all");
  const [selectedProject, setSelectedProject] = useState("all");
  const [dateRange, setDateRange] = useState(null);

  // Estados para riesgo por fechas
  const [riskByDatesData, setRiskByDatesData] = useState([]);
  const [riskByDatesSummary, setRiskByDatesSummary] = useState({
    critico: 0,
    alto: 0,
    medio: 0,
    bajo: 0,
    nulo: 0,
  });
  const [loadingRiskByDates, setLoadingRiskByDates] = useState(true);
  const [showRiskAlert, setShowRiskAlert] = useState(true);

  // Estado para resumen de tareas (avance por proyecto)
  const [projectsProgress, setProjectsProgress] = useState([]);

  // Función para cargar todos los datos del dashboard
  const loadDashboardData = async () => {
    setLoadingSummary(true);
    setLoadingCharts(true);
    setLoadingTables(true);
    try {
      // 1. Resumen general
      const summaryRes = await dashboardService.getGeneralSummary();
      const summary = summaryRes.data || {};

      // 2. Obtener programas del usuario
      let totalPrograms = 0;
      try {
        const programsRes = await programService.getPrograms(1, 100);
        totalPrograms = programsRes.pagination?.totalItems || 0;
      } catch (error) {
        totalPrograms = Number(summary.programs) || 0;
      }

      // 3. Setear resumen general (solo Total Proyectos)
      setGeneralSummary({
        totalProjects: Number(summary.projects) || 0,
        totalTasks: Number(summary.tasks) || 0,
      });
      setLoadingSummary(false);

      // 4. Gráficos principales
      const [statusRes, tasksStatusRes, tasksPriorityRes] = await Promise.all([
        dashboardService.getProjectsStatusDistribution(),
        dashboardService.getTasksStatusDistribution(
          selectedProject !== "all" ? selectedProject : null,
        ),
        dashboardService.getTasksPriorityDistribution(),
      ]);

      // Estado de proyectos (pastel)
      const statusMap = {
        Activo: { name: "Activos", color: "#52c41a" },
        Finalizado: { name: "Finalizados", color: "#1890ff" },
        Cancelado: { name: "Cancelados", color: "#ff4d4f" },
      };
      setProjectsStatus(
        (statusRes.data || []).map((s) => ({
          name: statusMap[s.estatus]?.name || s.estatus,
          value: s.cantidad,
          color: statusMap[s.estatus]?.color || "#8884d8",
        })),
      );

      // Tareas por estado (pastel)
      const taskStatusColors = {
        Pendiente: "#faad14",
        "En Proceso": "#1890ff",
        Completada: "#52c41a",
      };
      setTasksStatus(
        (tasksStatusRes.data || []).map((t) => ({
          name: t.estatus,
          value: t.cantidad,
          color: taskStatusColors[t.estatus] || "#8884d8",
        })),
      );

      // Prioridad de tareas (PieChart)
      const priorityColors = {
        Baja: "#52c41a",
        Media: "#faad14",
        Alta: "#ff4d4f",
      };
      setTasksPriority(
        (tasksPriorityRes.data || []).map((p) => ({
          name: p.nivel_prioridad,
          value: p.cantidad,
          color: priorityColors[p.nivel_prioridad] || "#8884d8",
        })),
      );

      setLoadingCharts(false);

      // 5. Documentos y reuniones
      const [documentsRes, meetingsRes] = await Promise.all([
        dashboardService.getPendingDocuments(),
        dashboardService.getScheduledMeetings("today"),
      ]);

      setPendingDocuments({
        total: documentsRes.data?.length || 0,
        documents: (documentsRes.data || []).map((d) => ({
          id: d.id,
          name: d.nombre_documento,
          type: d.tipo || "General",
          dueDate: d.fecha_subida?.split("T")[0],
        })),
      });

      setScheduledMeetings({
        today: Array.isArray(meetingsRes.data) ? meetingsRes.data.length : 0,
        week: 0,
        meetings: (meetingsRes.data || [])
          .map((m) => ({
            id: m.id,
            title: m.titulo,
            time: m.fecha_hora_inicio ? m.fecha_hora_inicio.slice(11, 16) : "",
            participants: m.total_participantes || 0,
          }))
          .slice(0, 3),
      });

      setLoadingTables(false);

      // 6. Cargar avance por proyecto para resumen de tareas
      await loadProjectsProgress();
    } catch (error) {
      message.error(
        error.message || "Error al cargar las métricas del dashboard",
      );
      setLoadingSummary(false);
      setLoadingCharts(false);
      setLoadingTables(false);
    }
  };

  // Función para cargar el avance por proyecto
  const loadProjectsProgress = async () => {
    try {
      // Usar el mismo servicio que el administrador pero filtrado por líder
      const response = await dashboardService.getProjectsProgress();
      const unique = Array.from(
        new Map((response.data || []).map((item) => [item.id, item])).values(),
      );
      setProjectsProgress(unique);
    } catch (error) {
      console.error("Error al cargar progreso de proyectos:", error);
      setProjectsProgress([]);
    }
  };

  // Cargar análisis de riesgo por fechas
  const loadRiskByDates = async () => {
    try {
      setLoadingRiskByDates(true);
      const response = await projectService.getProjectsRiskForDashboard();
      if (response.success) {
        setRiskByDatesData(response.data || []);
        setRiskByDatesSummary(
          response.resumen || {
            critico: 0,
            alto: 0,
            medio: 0,
            bajo: 0,
            nulo: 0,
          },
        );
      }
    } catch (error) {
      console.error("Error cargando riesgo por fechas:", error);
    } finally {
      setLoadingRiskByDates(false);
    }
  };

  const hasLoaded = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || authLoading) return;
    if (hasLoaded.current) return;

    hasLoaded.current = true;

    loadDashboardData();
    loadKpis();
    loadRiskByDates();
  }, [isAuthenticated, authLoading]);

  // Cargar KPIs por periodo
  const loadKpis = async (days = 30) => {
    setLoadingKpis(true);
    try {
      const res = await dashboardService.getKPIsByPeriod(days);
      setKpis(res.data || null);
    } catch (error) {
      setKpis(null);
    } finally {
      setLoadingKpis(false);
    }
  };

  // Funciones para riesgo por fechas
  const getRiskByDatesClass = (nivel) => {
    const classes = {
      Crítico: "risk-critical",
      Alto: "risk-high",
      Medio: "risk-medium",
      Bajo: "risk-low",
      Nulo: "risk-null",
    };
    return classes[nivel] || "risk-default";
  };

  const getRiskByDatesIcon = (nivel) => {
    const icons = {
      Crítico: "🔴",
      Alto: "🟠",
      Medio: "🟡",
      Bajo: "🟢",
      Nulo: "⚪",
    };
    return icons[nivel] || "⚪";
  };

  // Filtrar proyectos en riesgo crítico/alto
  const criticalProjectsByDates = riskByDatesData.filter(
    (p) =>
      p.riesgo_calculado &&
      (p.riesgo_calculado.nivel === "Crítico" ||
        p.riesgo_calculado.nivel === "Alto"),
  );

  // Etiquetas personalizadas para gráficos de pastel
  const renderCustomizedLabel = ({
    cx,
    cy,
    midAngle,
    innerRadius,
    outerRadius,
    percent,
  }) => {
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text
        x={x}
        y={y}
        fill="white"
        textAnchor={x > cx ? "start" : "end"}
        dominantBaseline="central"
        fontSize="12"
        fontWeight="bold"
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: 400,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Spin size="large" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <div>No autenticado. Por favor, inicia sesión.</div>;
  }

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <Title level={2}>
          <DashboardOutlined /> Dashboard de Métricas - Líder
        </Title>

        <div className="dashboard-filters">
          <Space wrap>
            <Button type="primary" onClick={loadDashboardData}>
              Actualizar
            </Button>
          </Space>
        </div>
      </div>

      {/* Total Proyecto y Reuniones Agendadas */}
      <Row gutter={[16, 16]} className="summary-section">
        <Col xs={24} sm={12} md={12} lg={8}>
          <Card className="metric-card">
            <Spin spinning={loadingSummary}>
              <Statistic
                title="Total Proyectos"
                value={generalSummary?.totalProjects || 0}
                prefix={<ProjectOutlined />}
                valueStyle={{ color: "#faad14" }}
              />
            </Spin>
          </Card>
        </Col>

        <Col xs={24} lg={16}>
          <Card
            title="Reuniones Agendadas"
            className="info-card"
            size="small"
          >
            <Spin spinning={loadingTables}>
              <div className="meetings-summary">
                <Row gutter={8}>
                  <Col span={12}>
                    <Statistic
                      title="Hoy"
                      value={scheduledMeetings?.today || 0}
                      prefix={<CalendarOutlined />}
                      valueStyle={{ color: "#1890ff", fontSize: 18 }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title="Esta Semana"
                      value={scheduledMeetings?.week || 0}
                      prefix={<CalendarOutlined />}
                      valueStyle={{ color: "#52c41a", fontSize: 18 }}
                    />
                  </Col>
                </Row>
                <Divider />
                <List
                  size="small"
                  dataSource={scheduledMeetings?.meetings || []}
                  renderItem={(meeting) => (
                    <List.Item>
                      <List.Item.Meta
                        avatar={
                          <Avatar icon={<CalendarOutlined />} size="small" />
                        }
                        title={
                          <Text ellipsis style={{ fontSize: 12 }}>
                            {meeting.title}
                          </Text>
                        }
                        description={
                          <Space>
                            <Text type="secondary" style={{ fontSize: 10 }}>
                              {meeting.time}
                            </Text>
                            <Badge
                              count={meeting.participants}
                              color="#1890ff"
                              style={{ fontSize: 8 }}
                            />
                          </Space>
                        }
                      />
                    </List.Item>
                  )}
                />
              </div>
            </Spin>
          </Card>
        </Col>
      </Row>

      {/* Estado de Proyectos */}
      <Row gutter={[16, 16]} className="charts-section">
        <Col xs={24} lg={12}>
          <Card title="Estado de Proyectos" className="chart-card">
            <Spin spinning={loadingCharts}>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={projectsStatus}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={renderCustomizedLabel}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {projectsStatus.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Spin>
          </Card>
        </Col>

        {/* Distribución de Tareas por Estado */}
        <Col xs={24} lg={12}>
          <Card
            title="Distribución de Tareas por Estado"
            className="chart-card"
          >
            <Spin spinning={loadingCharts}>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={tasksStatus}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={renderCustomizedLabel}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {tasksStatus.map((entry, index) => (
                      <Cell key={`cell-task-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Spin>
          </Card>
        </Col>

        {/* Distribución de Prioridad de Tareas */}
        <Col xs={24} lg={12}>
          <Card
            title="Distribución de Prioridad de Tareas"
            className="chart-card"
          >
            <Spin spinning={loadingCharts}>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={tasksPriority}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={renderCustomizedLabel}
                    outerRadius={100}
                    fill="#faad14"
                    dataKey="value"
                  >
                    {tasksPriority.map((entry, index) => (
                      <Cell key={`cell-priority-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Spin>
          </Card>
        </Col>
      </Row>

      {/* Resumen General de Tareas */}
      <Row gutter={[16, 16]} className="tasks-summary-section">
        <Col xs={24}>
          <Card className="tasks-summary-card">
            <Title level={4} style={{ marginBottom: 24 }}>
              Resumen General de Tareas
            </Title>

            <Row gutter={[24, 16]}>
              {/* Tarjetas de números grandes */}
              <Col xs={24} lg={8}>
                <Row gutter={[0, 12]}>
                  <Col xs={24}>
                    <Card
                      className="task-stat-card completed"
                      size="small"
                      style={{
                        textAlign: "center",
                        background: "#f6ffed",
                        borderColor: "#b7eb8f",
                      }}
                    >
                      <Statistic
                        title={
                          <span style={{ fontSize: 13 }}>
                            Completadas{" "}
                            <AntTooltip title="Tareas que ya finalizaron exitosamente">
                              <InfoCircleOutlined
                                style={{
                                  fontSize: 11,
                                  color: "#999",
                                  cursor: "help",
                                }}
                              />
                            </AntTooltip>
                          </span>
                        }
                        value={
                          tasksStatus.find((t) => t.name === "Completada")
                            ?.value || 0
                        }
                        valueStyle={{
                          color: "#52c41a",
                          fontSize: 28,
                          fontWeight: "bold",
                        }}
                      />
                    </Card>
                  </Col>

                  <Col xs={24}>
                    <Card
                      className="task-stat-card in-progress"
                      size="small"
                      style={{
                        textAlign: "center",
                        background: "#e6f7ff",
                        borderColor: "#91d5ff",
                      }}
                    >
                      <Statistic
                        title={
                          <span style={{ fontSize: 13 }}>
                            En Proceso{" "}
                            <AntTooltip title="Tareas que están siendo trabajadas actualmente">
                              <InfoCircleOutlined
                                style={{
                                  fontSize: 11,
                                  color: "#999",
                                  cursor: "help",
                                }}
                              />
                            </AntTooltip>
                          </span>
                        }
                        value={
                          tasksStatus.find((t) => t.name === "En Proceso")
                            ?.value || 0
                        }
                        valueStyle={{
                          color: "#1890ff",
                          fontSize: 28,
                          fontWeight: "bold",
                        }}
                      />
                    </Card>
                  </Col>

                  <Col xs={24}>
                    <Card
                      className="task-stat-card pending"
                      size="small"
                      style={{
                        textAlign: "center",
                        background: "#fff7e6",
                        borderColor: "#ffd591",
                      }}
                    >
                      <Statistic
                        title={
                          <span style={{ fontSize: 13 }}>
                            Pendientes{" "}
                            <AntTooltip title="Tareas que aún no han comenzado">
                              <InfoCircleOutlined
                                style={{
                                  fontSize: 11,
                                  color: "#999",
                                  cursor: "help",
                                }}
                              />
                            </AntTooltip>
                          </span>
                        }
                        value={
                          tasksStatus.find((t) => t.name === "Pendiente")
                            ?.value || 0
                        }
                        valueStyle={{
                          color: "#faad14",
                          fontSize: 28,
                          fontWeight: "bold",
                        }}
                      />
                    </Card>
                  </Col>
                </Row>
              </Col>

              {/* Tabla Avance por Proyecto */}
              <Col xs={24} lg={16}>
                <Card
                  title="📊 Avance por Proyecto"
                  className="table-card"
                  style={{ height: "100%" }}
                >
                  <Spin spinning={loadingCharts}>
                    <Table
                      columns={[
                        {
                          title: "Proyecto",
                          dataIndex: "proyecto",
                          key: "proyecto",
                          render: (text) => <Text strong>{text}</Text>,
                          width: 200,
                        },
                        {
                          title: "% Avance",
                          dataIndex: "progress",
                          key: "progress",
                          align: "center",
                          width: 100,
                          render: (percent) => (
                            <div>
                              <Text
                                style={{
                                  fontSize: 16,
                                  fontWeight: "bold",
                                  color:
                                    percent >= 80
                                      ? "#52c41a"
                                      : percent >= 50
                                        ? "#1890ff"
                                        : "#faad14",
                                }}
                              >
                                {percent}%
                              </Text>
                              <Progress
                                percent={percent}
                                size="small"
                                strokeColor={
                                  percent >= 80
                                    ? "#52c41a"
                                    : percent >= 50
                                      ? "#1890ff"
                                      : "#faad14"
                                }
                                showInfo={false}
                              />
                            </div>
                          ),
                        },
                        {
                          title: "Completadas",
                          dataIndex: "tareas_completadas",
                          key: "completed",
                          align: "center",
                          width: 50,
                          render: (v) => (
                            <Badge
                              count={v}
                              showZero
                              style={{ backgroundColor: "#52c41a" }}
                            />
                          ),
                        },
                        {
                          title: "En Proceso",
                          dataIndex: "tareas_en_proceso",
                          key: "inprogress",
                          align: "center",
                          width: 50,
                          render: (v) => (
                            <Badge
                              count={v}
                              showZero
                              style={{ backgroundColor: "#1890ff" }}
                            />
                          ),
                        },
                        {
                          title: "Pendientes",
                          dataIndex: "tareas_pendientes",
                          key: "pending",
                          align: "center",
                          width: 50,
                          render: (v) => (
                            <Badge
                              count={v}
                              showZero
                              style={{ backgroundColor: "#faad14" }}
                            />
                          ),
                        },
                        {
                          title: "Total Tareas",
                          dataIndex: "total_tareas",
                          key: "total",
                          align: "center",
                          width: 60,
                          render: (v) => (
                            <Text type="secondary" strong>
                              {v || 0}
                            </Text>
                          ),
                        },
                      ]}
                      dataSource={projectsProgress.map((p) => ({
                        ...p,
                        progress:
                          p.total_tareas > 0
                            ? Math.round(
                                (p.tareas_completadas / p.total_tareas) * 100,
                              )
                            : 0,
                      }))}
                      rowKey={(record) => record.id}
                      pagination={{ pageSize: 10 }}
                      size="small"
                      scroll={{ x: 580 }}
                    />
                  </Spin>
                </Card>
              </Col>
            </Row>
          </Card>
        </Col>
      </Row>

      {/* Documentos Pendientes de Firma */}
      <Row gutter={[16, 16]} className="tables-section">
        <Col xs={24} lg={12}>
          <Card title="Documentos Pendientes de Firma" className="table-card">
            <Row gutter={16} style={{ textAlign: "center" }}>
              <Col span={12}>
                <Statistic
                  title="Documentos Firmados"
                  value={kpis?.signedDocuments || 0}
                  valueStyle={{ color: "#52c41a" }}
                />
              </Col>
              <Col span={12}>
                <Statistic
                  title="Documentos No Firmados"
                  value={pendingDocuments.total || 0}
                  valueStyle={{ color: "#ff4d4f" }}
                />
              </Col>
            </Row>
            <Spin spinning={loadingTables}>
              <Table
                size="middle"
                dataSource={pendingDocuments.documents}
                rowKey={(record) => record.id}
                columns={[
                  {
                    title: "Documento",
                    dataIndex: "name",
                    key: "name",
                    ellipsis: true,
                  },
                  {
                    title: "Tipo",
                    dataIndex: "type",
                    key: "type",
                    render: (type) => <Tag color="blue">{type}</Tag>,
                  },
                  {
                    title: "Vence",
                    dataIndex: "dueDate",
                    key: "dueDate",
                  },
                ]}
                pagination={{
                  pageSize: 10,
                  showSizeChanger: true,
                  showTotal: (total) => `Total ${total} documentos`,
                }}
                scroll={{ y: 260 }}
              />
            </Spin>
          </Card>
        </Col>
      </Row>

      {/* Alerta de Riesgo y Análisis de Riesgo por Fecha de Vencimiento */}
      {criticalProjectsByDates.length > 0 && showRiskAlert && (
        <Row gutter={[16, 16]} className="risk-alert-section" style={{ marginTop: 24 }}>
          <Col xs={24}>
            <Card className="risk-alert-card critical-alert">
              <div className="risk-alert-header">
                <div className="alert-icon-wrapper">
                  <span className="pulse-icon">⚠️</span>
                </div>
                <div className="alert-content">
                  <Title level={4} style={{ margin: 0, color: "#c62828" }}>
                    ¡ALERTA DE RIESGO!
                  </Title>
                  <Text>
                    {criticalProjectsByDates.length} proyecto(s) con nivel de
                    riesgo{" "}
                    {criticalProjectsByDates.some(
                      (p) => p.riesgo_calculado?.nivel === "Crítico",
                    )
                      ? "CRÍTICO"
                      : "ALTO"}
                  </Text>
                </div>
                <Button
                  type="text"
                  icon={<span>✖</span>}
                  onClick={() => setShowRiskAlert(false)}
                  className="close-alert-btn"
                />
              </div>
              <div className="critical-projects-list">
                {criticalProjectsByDates.slice(0, 5).map((project) => (
                  <div key={project.id} className="critical-project-item">
                    <span className="risk-icon">
                      {getRiskByDatesIcon(project.riesgo_calculado.nivel)}
                    </span>
                    <span className="project-name">{project.nombre}</span>
                    <div className="risk-stats">
                      <span className="overdue-badge">
                        📅{" "}
                        {project.riesgo_calculado.estadisticas?.vencidas || 0}{" "}
                        vencidas
                      </span>
                      <span
                        className="percentage-badge"
                        style={{
                          backgroundColor: project.riesgo_calculado.color,
                        }}
                      >
                        {project.riesgo_calculado.porcentaje}%
                      </span>
                    </div>
                  </div>
                ))}
                {criticalProjectsByDates.length > 5 && (
                  <Text
                    type="secondary"
                    style={{
                      fontSize: 12,
                      textAlign: "center",
                      display: "block",
                    }}
                  >
                    y {criticalProjectsByDates.length - 5} proyecto(s) más...
                  </Text>
                )}
              </div>
            </Card>
          </Col>
        </Row>
      )}

      {/* Análisis de Riesgo por Fecha de Vencimiento - Tabla detallada */}
      <Row gutter={[16, 16]} className="risk-summary-section" style={{ marginTop: 24 }}>
        <Col xs={24}>
          <Card
            title={
              <span>
                <span style={{ marginRight: 8 }}>📊</span>
                Análisis de Riesgo por Fechas de Vencimiento
                <Text type="secondary" style={{ fontSize: 12, marginLeft: 12 }}>
                  (Basado en tareas vencidas vs total)
                </Text>
              </span>
            }
            className="risk-summary-card"
          >
            <Spin spinning={loadingRiskByDates}>
              {/* Tarjetas de resumen */}
              <div className="risk-summary-grid">
                <div className="risk-summary-item critical">
                  <div className="risk-summary-count">
                    {riskByDatesSummary.critico}
                  </div>
                  <div className="risk-summary-label">Crítico</div>
                  <div
                    className="risk-summary-color"
                    style={{ backgroundColor: "#9C27B0" }}
                  ></div>
                </div>
                <div className="risk-summary-item high">
                  <div className="risk-summary-count">
                    {riskByDatesSummary.alto}
                  </div>
                  <div className="risk-summary-label">Alto</div>
                  <div
                    className="risk-summary-color"
                    style={{ backgroundColor: "#F44336" }}
                  ></div>
                </div>
                <div className="risk-summary-item medium">
                  <div className="risk-summary-count">
                    {riskByDatesSummary.medio}
                  </div>
                  <div className="risk-summary-label">Medio</div>
                  <div
                    className="risk-summary-color"
                    style={{ backgroundColor: "#FF9800" }}
                  ></div>
                </div>
                <div className="risk-summary-item low">
                  <div className="risk-summary-count">
                    {riskByDatesSummary.bajo}
                  </div>
                  <div className="risk-summary-label">Bajo</div>
                  <div
                    className="risk-summary-color"
                    style={{ backgroundColor: "#4CAF50" }}
                  ></div>
                </div>
                <div className="risk-summary-item null">
                  <div className="risk-summary-count">
                    {riskByDatesSummary.nulo}
                  </div>
                  <div className="risk-summary-label">Nulo</div>
                  <div
                    className="risk-summary-color"
                    style={{ backgroundColor: "#9E9E9E" }}
                  ></div>
                </div>
              </div>

              {/* Tabla detallada de riesgo por fechas */}
              <div className="risk-dates-table-wrapper" style={{ marginTop: 24 }}>
                <Title level={5}>Detalle de Riesgo por Proyecto</Title>
                <Table
                  columns={[
                    {
                      title: "Proyecto",
                      dataIndex: "nombre",
                      key: "nombre",
                      render: (text) => <Text strong>{text}</Text>,
                      width: 200,
                    },
                    {
                      title: "Nivel Riesgo",
                      dataIndex: "riesgo_calculado",
                      key: "nivel",
                      align: "center",
                      width: 120,
                      render: (riesgo) => (
                        <span
                          className={`risk-badge ${getRiskByDatesClass(riesgo?.nivel)}`}
                        >
                          {getRiskByDatesIcon(riesgo?.nivel)}{" "}
                          {riesgo?.nivel || "Nulo"}
                        </span>
                      ),
                    },
                    {
                      title: "% Vencidas",
                      dataIndex: "riesgo_calculado",
                      key: "porcentaje",
                      align: "center",
                      width: 120,
                      render: (riesgo) => (
                        <div className="risk-progress-compact">
                          <div
                            className="risk-progress-bar-compact"
                            style={{
                              width: `${riesgo?.porcentaje || 0}%`,
                              backgroundColor: riesgo?.color || "#9E9E9E",
                            }}
                          >
                            <span className="progress-text">
                              {riesgo?.porcentaje || 0}%
                            </span>
                          </div>
                        </div>
                      ),
                    },
                    {
                      title: "Vencidas",
                      dataIndex: "riesgo_calculado",
                      key: "vencidas",
                      align: "center",
                      width: 80,
                      render: (riesgo) => (
                        <Badge
                          count={riesgo?.estadisticas?.vencidas || 0}
                          showZero
                          style={{ backgroundColor: "#F44336" }}
                        />
                      ),
                    },
                    {
                      title: "Pendientes",
                      dataIndex: "riesgo_calculado",
                      key: "pendientes",
                      align: "center",
                      width: 80,
                      render: (riesgo) => (
                        <Badge
                          count={riesgo?.estadisticas?.pendientes || 0}
                          showZero
                          style={{ backgroundColor: "#FF9800" }}
                        />
                      ),
                    },
                    {
                      title: "Completadas",
                      dataIndex: "riesgo_calculado",
                      key: "completadas",
                      align: "center",
                      width: 80,
                      render: (riesgo) => (
                        <Badge
                          count={riesgo?.estadisticas?.completadas || 0}
                          showZero
                          style={{ backgroundColor: "#4CAF50" }}
                        />
                      ),
                    },
                    {
                      title: "Total",
                      dataIndex: "riesgo_calculado",
                      key: "total",
                      align: "center",
                      width: 70,
                      render: (riesgo) => (
                        <Text strong>{riesgo?.estadisticas?.total || 0}</Text>
                      ),
                    },
                  ]}
                  dataSource={riskByDatesData}
                  rowKey={(record) => record.id}
                  pagination={{ pageSize: 10 }}
                  size="small"
                  scroll={{ x: 800 }}
                />
              </div>
            </Spin>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default DashboardMetricsContent;