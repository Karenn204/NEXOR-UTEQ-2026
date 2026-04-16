// File: src/pages/Lider/LiderPrograms/ProgramsContent.jsx
import React, { useState, useEffect } from 'react';
import {
  Card, Input, Button, Modal, Form, message,
  Row, Col, Typography, Space, Empty, Pagination, Spin
} from 'antd';
import {
  SearchOutlined,
  FolderOpenOutlined
} from '@ant-design/icons';
import './ProgramsContent.css';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../../contexts/useAuth';
import programService from '../../../services/programService';
import projectTypeService from '../../../services/projectTypeService';

const { Title } = Typography;

const ProgramsContent = ({ selectedPortfolio, onProgramSelect }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [programs, setPrograms] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [pageLoading, setPageLoading] = useState(true);
  const [projectTypes, setProjectTypes] = useState([]);
  const [activePortfolio, setActivePortfolio] = useState(null);

  // Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [pageSize] = useState(12);

  // Obtener portafolio desde sessionStorage si no se pasa como prop
  const getSelectedPortfolio = () => {
    if (selectedPortfolio) return selectedPortfolio;

    const stored = sessionStorage.getItem('selectedPortfolio');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (error) {
        console.error('Error parsing stored portfolio:', error);
        return null;
      }
    }
    return null;
  };

  const portfolio = getSelectedPortfolio();

  // Determinar el modo de visualización
  const isPortfolioMode = !!portfolio;
  const isLiderMode = user?.id_rol === 5; // 5 = Lider

  // Cargar programas
  const loadPrograms = async (page = 1, search = '') => {
    setPageLoading(true);
    try {
      const filters = {};
      
      if (portfolio) {
        filters.portafolio = portfolio.id;
      }
      
      if (search) {
        filters.search = search;
      }
      
      const response = await programService.getPrograms(page, pageSize, filters);
      
      console.log('📥 Programas cargados:', response);
      console.log('📊 Total proyectos en cada programa:', response.data?.map(p => ({ nombre: p.nombre, total_proyectos: p.total_proyectos })));
      
      setPrograms(response.data || []);
      setTotalItems(response.pagination?.totalItems || 0);
      setCurrentPage(page);
    } catch (error) {
      console.error('❌ ERROR en loadPrograms:', error);
      message.error(error.message || 'Error al cargar programas');
      setPrograms([]);
    } finally {
      setPageLoading(false);
    }
  };

  // Efecto inicial - SOLO UNO
  useEffect(() => {
    if (isPortfolioMode || isLiderMode) {
      loadPrograms();
    } else {
      setPageLoading(false);
      if (!portfolio && !isLiderMode) {
        message.warning("No hay portafolio seleccionado y no eres Líder");
      }
    }
  }, []);

  // Efecto de búsqueda con debounce
  useEffect(() => {
    if (isPortfolioMode) {
      const timeoutId = setTimeout(() => {
        loadPrograms(1, searchTerm);
      }, 500);

      return () => clearTimeout(timeoutId);
    }
  }, [searchTerm, isPortfolioMode]);

  // Carga los tipos de proyecto
  useEffect(() => {
    projectTypeService.getProjectTypes().then(setProjectTypes).catch(() => setProjectTypes([]));
  }, []);

  // Abrir programa
  const handleOpenProgram = (program) => {
    const programData = {
      id: program.id,
      nombre: program.nombre,
      descripcion: program.descripcion,
      id_portafolio: program.id_portafolio,
      portafolio_nombre: program.portafolio_nombre || activePortfolio?.nombre,
      id_lider: program.id_lider,
      id_tipo_proyecto_programa: program.id_tipo_proyecto_programa,
      tipo_proyecto_programa: program.tipo_proyecto_programa,
      total_proyectos: program.total_proyectos || 0
    };
    
    console.log('📁 Abriendo programa:', programData.nombre);
    console.log('📊 Total proyectos:', programData.total_proyectos);

    if (onProgramSelect) {
      onProgramSelect(programData);
    } else {
      sessionStorage.setItem('selectedProgram', JSON.stringify(programData));
      message.info(`Abriendo proyectos del programa: ${program.nombre}`);
      navigate('/dashboard/lider/projects');
    }
  };

  // Cambio de página
  const handlePageChange = (page) => {
    loadPrograms(page, searchTerm);
  };

  // Formatear fecha
  const formatDate = (dateString) => {
    if (!dateString) return 'Fecha no disponible';
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // Renderizado condicional
  if (!isPortfolioMode && !isLiderMode) {
    return (
      <div className="lider-portfolios-container">
        <div className="empty-state">
          <Empty
            description="No hay portafolio seleccionado"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
          <Button 
            type="primary" 
            onClick={() => navigate('/dashboard/lider/portfolios')}
            style={{ marginTop: 16 }}
          >
            Seleccionar Portafolio
          </Button>
        </div>
      </div>
    );
  }

  if (!isPortfolioMode && isLiderMode && programs.length === 0 && !pageLoading) {
    return (
      <div className="lider-portfolios-container">
        <div className="empty-state">
          <Empty
            description="No tienes programas asignados"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
            Los programas a los que tienes acceso aparecerán aquí
          </Typography.Text>
          <Button 
            type="primary" 
            onClick={() => navigate('/dashboard/lider/portfolios')}
            style={{ marginTop: 16 }}
          >
            Seleccionar Portafolio
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="lider-portfolios-container">
      <div className="portfolios-header">
        <Title level={1} className="portfolios-title">
          Programas
        </Title>
        <div className="portfolio-breadcrumb">
          {isPortfolioMode ? (
            <Typography.Text type="secondary">
              Portafolio: <strong>{portfolio.nombre}</strong>
            </Typography.Text>
          ) : (
            <Typography.Text type="secondary">
              <strong>Mis Programas Asignados</strong>
            </Typography.Text>
          )}
        </div>
      </div>

      <div className="portfolios-controls">
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} md={16} lg={18}>
            {isPortfolioMode && (
              <Input
                placeholder="Buscar programas por nombre..."
                prefix={<SearchOutlined />}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
                size="large"
                allowClear
              />
            )}
          </Col>
        </Row>
      </div>

      <div className="portfolios-content">
        {pageLoading ? (
          <div style={{ textAlign: 'center', padding: '50px' }}>
            <Spin size="large" />
          </div>
        ) : programs.length === 0 ? (
          <div className="empty-state">
            <Empty
              description={searchTerm ? "No se encontraron programas" : "No hay programas disponibles"}
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          </div>
        ) : (
          <>
            <div className="portfolios-grid">
              <Row gutter={[24, 24]}>
                {programs.map((program) => (
                  <Col xs={24} sm={12} lg={8} xl={6} key={program.id}>
                    <Card
                      className="portfolio-card"
                      title={
                        <div className="card-title">
                          <span className={`portfolio-name ${program.nombre?.length > 40 ? 'marquee' : ''}`}>
                            {program.nombre}
                          </span>
                        </div>
                      }
                      actions={[
                        <Button
                          key="open"
                          type="text"
                          icon={<FolderOpenOutlined />}
                          onClick={() => handleOpenProgram(program)}
                          className="action-button open-button"
                          title="Abrir proyectos"
                        >
                          Abrir
                        </Button>
                      ]}
                    >
                      <div className="card-content">
                        <p className="portfolio-description">
                          {program.descripcion || 'Sin descripción'}
                        </p>
                        
                        {/* Contador de proyectos */}
                        <div className="projects-counter">
                          <div className="counter-badge">
                            <span className="counter-number">{program.total_proyectos || 0}</span>
                            <span className="counter-label">
                              {program.total_proyectos === 1 ? ' Proyecto' : ' Proyectos'}
                            </span>
                          </div>
                          <div className="counter-icon">
                            <FolderOpenOutlined style={{ fontSize: '20px', color: '#1890ff' }} />
                          </div>
                        </div>
                        
                        <div className="portfolio-date">
                          <strong>Creado:</strong> {formatDate(program.fecha_creacion)}
                        </div>
                        
                        {program.portafolio_nombre && (
                          <div className="portfolio-lider">
                            <strong>Portafolio:</strong> {program.portafolio_nombre}
                          </div>
                        )}
                        
                        <div className="portfolio-type">
                          <strong>Tipo:</strong> {program.tipo_proyecto_programa || 'No definido'}
                        </div>
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
            </div>

            {totalItems > pageSize && isPortfolioMode && (
              <div className="pagination-container" style={{ textAlign: 'center', marginTop: '20px' }}>
                <Pagination
                  current={currentPage}
                  total={totalItems}
                  pageSize={pageSize}
                  onChange={handlePageChange}
                  showSizeChanger={false}
                  showQuickJumper
                  showTotal={(total, range) => `${range[0]}-${range[1]} de ${total} programas`}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ProgramsContent;