// File: frontend/src/pages/Lider/LiderDocuments/DocumentsContent.jsx
import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import {
  Table,
  Modal,
  Button,
  Tag,
  Form,
  Input,
  Upload,
  Select,
  message,
  notification,
  Space,
  Typography,
  Row,
  Col,
  Divider,
  Tooltip,
  Progress,
  Card,
  Spin,
} from "antd";
import {
  EyeOutlined,
  HistoryOutlined,
  EditOutlined,
  CloseOutlined,
  UploadOutlined,
  FilterOutlined,
  FileTextOutlined,
  SignatureOutlined,
  DownloadOutlined,
  UserOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import { useLocation } from "react-router-dom";
import { Document, Page, pdfjs } from "react-pdf";
import SignatureCanvas from "react-signature-canvas";
import { PDFDocument } from "pdf-lib";
import taskService from "../../../services/taskService";
import documentService from "../../../services/documentService";
import useAuth from "../../../contexts/useAuth";
import "./DocumentsContent.css";

const { Title, Text } = Typography;
const { TextArea } = Input;
const { Option } = Select;

// usar worker desde un archivo local
pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

const backendBaseUrl = "http://localhost:3000";

const DocumentsContent = ({
  userRole: _userRole,
  userId: _userId,
  projectUsers: _projectUsers,
}) => {
  // Auth & Project
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const location = useLocation();
  const [project, setProject] = useState(() => {
    const fromRoute = location.state?.project;
    const fromStorage = sessionStorage.getItem("selectedProject");
    return fromRoute || (fromStorage && JSON.parse(fromStorage)) || null;
  });

  // Estados principales
  const [documents, setDocuments] = useState([]);
  const [signedDocuments, setSignedDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ status: "", name: "" });
  const [projectUsers, setProjectUsers] = useState(_projectUsers || []);
  const [versionHistory, setVersionHistory] = useState([]);
  const [selectedVersionDoc, setSelectedVersionDoc] = useState(null);
  // NEW: Estado para almacenar el documento a eliminar
  const [documentToDelete, setDocumentToDelete] = useState(null);

  // Modal states
  const [modals, setModals] = useState({
    upload: false,
    uploadVersion: false,
    masterList: false,
    pdfViewer: false,
    reject: false,
    versions: false,
  });

  // PDF & Signature
  const [currentDocument, setCurrentDocument] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [signatureRef, setSignatureRef] = useState(null);
  const [showSignature, setShowSignature] = useState(false);
  const [signaturePosition, setSignaturePosition] = useState({
    x: 100,
    y: 100,
  });
  const [pdfLoadError, setPdfLoadError] = useState(null);

  // Para manejar click en PDF
  const pdfWrapperRef = useRef(null);
  const [pdfPageRendered, setPdfPageRendered] = useState(false);

  // Forms
  const [uploadForm] = Form.useForm();
  const [rejectForm] = Form.useForm();
  const [uploadVersionForm] = Form.useForm(); // NUEVO
  const [uploadVersionDocId, setUploadVersionDocId] = useState(null); // NEW

  // NEW: Estado para manejar documento en edición
  const [editingDocument, setEditingDocument] = useState(null); // NEW
  // NEW: Estado para firmantes del documento en edición
  const [currentSigners, setCurrentSigners] = useState([]);
  const [loadingSigners, setLoadingSigners] = useState(false);

  // NEW: Estado para manejar carga de firmantes al abrir modal de edición
  const [taskFilter, setTaskFilter] = useState(null);
  const [projectTasks, setProjectTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(false);

  // Helpers
  const isColaborador = user?.nombre_rol === "Colaborador";
  const isLider = user?.nombre_rol === "Lider";
  const isAdmin = user?.nombre_rol === "Administrador";
  const isCliente = user?.nombre_rol === "Cliente";

  // --- Fetch Project Users (for assigning signers in upload) ---
useEffect(() => {
    async function fetchData() {
        if (project?.id) {
            setLoading(true);
            try {
                // Cargar usuarios del proyecto
                const res = await documentService.getProjectUsers(project.id);
                setProjectUsers(res.data || []);
                
                // Cargar tareas del proyecto (para Líder)
                if (isLider || isAdmin) {
                    await fetchProjectTasks();
                }
            } catch (e) {
                message.error(e.message);
            }
            setLoading(false);
        }
    }
    fetchData();
}, [project?.id]);

  // --- Fetch Documents on mount and when project changes ---
  const fetchDocuments = useCallback(async () => {
    if (!project?.id) return;
    setLoading(true);
    try {
      const res = await documentService.getDocumentsByProject(project.id);
      setDocuments(res.data || []);
    } catch (e) {
      message.error(e.message);
    }
    setLoading(false);
  }, [project?.id]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // --- Fetch Master List ---
  const fetchSignedDocuments = async () => {
    if (!project?.id) return;
    setLoading(true);
    try {
      const res = await documentService.getListaMaestra(project.id);
      setSignedDocuments(res.data || []);
    } catch (e) {
      message.error(e.message);
    }
    setLoading(false);
  };

  // --- Table Data Filtering ---
  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      const matchesStatus = !filters.status || doc.estatus === filters.status;
      const matchesName =
        !filters.name ||
        doc.nombre_documento.toLowerCase().includes(filters.name.toLowerCase());
      const matchesTask = !taskFilter || doc.id_tarea === taskFilter;

      return (
        matchesStatus && matchesName && matchesTask && doc.estatus !== "Firmado"
      );
    });
  }, [documents, filters, taskFilter]);

  // --- Progress de Firmantes ---
  // NEW: Versión corregida con más logs
  const fetchFirmantesProgress = (versionId) => {
    const doc = documents.find((d) => d.version_id === versionId);

    if (!doc) {
      console.log("❌ Documento no encontrado para version_id:", versionId);
      return { signed: 0, total: 0 };
    }

    // NEW: Asegurar que los valores son números
    const total = parseInt(doc.total_firmantes) || 0;
    const signed = parseInt(doc.firmados) || 0;

    return { signed, total };
  };

  // --- Modals ---
  const openModal = (modalName, document = null) => {
    setModals((prev) => ({ ...prev, [modalName]: true }));
    if (document) setCurrentDocument(document);
    if (modalName === "versions" && document) {
      fetchVersionHistory(document.id);
      setSelectedVersionDoc(document);
    }
    if (modalName === "masterList") {
      fetchSignedDocuments();
    }
  };

  const closeModal = (modalName) => {
    setModals((prev) => ({ ...prev, [modalName]: false }));
    if (modalName === "versions") {
      setVersionHistory([]);
      setSelectedVersionDoc(null);
    }
    setCurrentDocument(null);
    setPdfFile(null);
    setPdfLoadError(null);
    setShowSignature(false);
    setSignaturePosition({ x: 100, y: 100 });
    uploadForm.resetFields();
    rejectForm.resetFields();
    setPdfPageRendered(false);
  };

  // NEW: Función para cargar TODAS las tareas del proyecto (para Líder)
const fetchProjectTasks = async () => {
    if (!project?.id) return;
    setLoadingTasks(true);
    try {
        // Importar taskService dinámicamente o al inicio del archivo
        const taskService = (await import('../../../services/taskService')).default;
        const response = await taskService.getTasksByProject(project.id);
        setProjectTasks(response.data || []);
        console.log('📋 Tareas del proyecto cargadas:', response.data?.length);
    } catch (error) {
        console.error('Error cargando tareas:', error);
        message.error('Error al cargar las tareas del proyecto');
    } finally {
        setLoadingTasks(false);
    }
};

  // NEW: Abre el modal de nueva versión y guarda el documento completo
  const openUploadVersionModal = async (docId, documentData) => {
    setUploadVersionDocId(docId);
    setEditingDocument(documentData);

    // NEW: Cargar los firmantes actuales
    const currentSignerIds = await fetchCurrentSigners(documentData.version_id);

    // Precargar datos en el formulario
    uploadVersionForm.setFieldsValue({
      comment: documentData.cambios_realizados || "",
      signers: currentSignerIds, // ← Precargar firmantes existentes
      file: null,
    });

    setModals((prev) => ({ ...prev, uploadVersion: true }));
  };

  const closeUploadVersionModal = () => {
    setModals((prev) => ({ ...prev, uploadVersion: false }));
    setUploadVersionDocId(null);
    setEditingDocument(null); // ← Limpiar
    uploadVersionForm.resetFields();
  };

  // NEW: Función para abrir modal de confirmación de eliminación
  // Descripción: Muestra un modal de confirmación antes de eliminar un documento
  const openDeleteConfirmModal = (document) => {
    setDocumentToDelete(document);
    setModals((prev) => ({ ...prev, deleteConfirm: true }));
  };

  // NEW: Función para eliminar documento (soft delete)
  const handleDeleteDocument = async () => {
    if (!documentToDelete) return;

    setLoading(true);
    try {
      await documentService.deleteDocument(documentToDelete.id);
      message.success(
        `Documento "${documentToDelete.nombre_documento}" eliminado exitosamente`,
      );
      closeModal("deleteConfirm");
      fetchDocuments(); // Recargar la lista de documentos
    } catch (error) {
      message.error(error.message || "Error al eliminar el documento");
    } finally {
      setLoading(false);
    }
  };

  // NEW: Obtener firmantes actuales del documento
  const fetchCurrentSigners = async (versionId) => {
    setLoadingSigners(true);
    try {
      const res = await documentService.getFirmantesByVersion(versionId);
      // Extraer solo los IDs de los firmantes
      const signerIds = (res.data || []).map((signer) => signer.id_usuario);
      setCurrentSigners(signerIds);
      return signerIds;
    } catch (error) {
      console.error("Error cargando firmantes:", error);
      return [];
    } finally {
      setLoadingSigners(false);
    }
  };
  // --- Actualizar SOLO metadatos (firmantes y comentario) SIN nueva versión ---
  const handleUpdateMetadataOnly = async () => {
    try {
      const values = uploadVersionForm.getFieldsValue();

      if (!values.signers || values.signers.length === 0) {
        message.error("Debe seleccionar al menos un firmante");
        return;
      }

      setLoading(true);

      // Llamar a un nuevo endpoint para actualizar solo los firmantes de la versión actual
      await documentService.updateVersionFirmantes(editingDocument.version_id, {
        firmantes: values.signers,
        comentario: values.comment || "",
      });

      message.success("Firmantes y comentario actualizados exitosamente");
      closeUploadVersionModal();
      fetchDocuments(); // Recargar la lista
    } catch (error) {
      message.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
    }
  };

  // --- Subir nueva versión CON los datos actuales ---
  const handleUploadNewVersionWithData = async () => {
    try {
      const values = uploadVersionForm.getFieldsValue();

      // Validar que se seleccionó un archivo
      if (!values.file || !values.file.file) {
        message.error(
          "Debe seleccionar un archivo PDF para crear una nueva versión",
        );
        return;
      }

      if (!values.signers || values.signers.length === 0) {
        message.error("Debe seleccionar al menos un firmante");
        return;
      }

      setLoading(true);

      const formData = new FormData();
      formData.append("id_documento", uploadVersionDocId);
      formData.append("cambios_realizados", values.comment || "Nueva versión");
      formData.append("firmantes", JSON.stringify(values.signers));
      formData.append("documento", values.file.file);

      await documentService.uploadNewVersion(formData);
      message.success("Nueva versión subida exitosamente");
      closeUploadVersionModal();
      fetchDocuments();
    } catch (error) {
      message.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
    }
  };
  // --- PDF Viewer/Signature ---
  const handleOpenPDFViewer = (document, showSign = false) => {
    setCurrentDocument(document);
    setPdfLoadError(null);

    // Si ruta_archivo ya es absoluta, úsala; si es relativa, concatena backendBaseUrl
    const pdfUrl = document.ruta_archivo.startsWith("http")
      ? document.ruta_archivo
      : `${backendBaseUrl}${document.ruta_archivo}`;

    setPdfFile(pdfUrl);
    setShowSignature(showSign);
    setPageNumber(1);
    setPdfPageRendered(false);
    openModal("pdfViewer");
  };

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
    setPdfLoadError(null);
  };

  const onDocumentLoadError = (error) => {
    console.error("Error loading PDF:", error);
    setPdfLoadError(error.message || "Error al cargar el documento PDF");
    message.error(
      "Error al cargar el documento PDF. Verifique que el archivo existe y es válido.",
    );
  };

  // Para centrar y permitir click en el PDF
  const handlePDFPageRenderSuccess = () => {
    setPdfPageRendered(true);
  };

  // Detecta click en PDF para colocar la firma
  const handlePdfClick = (e) => {
    if (!showSignature || !pdfWrapperRef.current) return;
    const rect = pdfWrapperRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pdfWidth = rect.width;
    const pdfHeight = rect.height;

    setSignaturePosition({
      x,
      y,
      xRatio: x / pdfWidth,
      yRatio: y / pdfHeight,
    });
  };

  // --- Version history ---
  const fetchVersionHistory = async (documentId) => {
    setLoading(true);
    try {
      const res = await documentService.getVersionHistory(documentId);
      setVersionHistory(res.data || []);
    } catch (e) {
      message.error(e.message);
    }
    setLoading(false);
  };

  // --- Upload New Document ---
const handleUploadNewDocument = async (values) => {
    if (!project?.id) return;
    
    // Validar que se seleccionó una tarea
    if (!values.taskId) {
        message.error('Debe seleccionar una tarea para el documento');
        return;
    }
    
    setLoading(true);
    try {
        const formData = new FormData();
        formData.append("nombre_documento", values.name);
        formData.append("id_proyecto", project.id);
        formData.append("id_tarea", values.taskId); // ← IMPORTANTE: Incluir la tarea
        formData.append("firmantes", JSON.stringify(values.signers));
        if (values.comment) formData.append("cambios_realizados", values.comment);
        formData.append("documento", values.file.file);

        await documentService.uploadDocument(formData);
        message.success("Documento subido exitosamente");
        closeModal("upload");
        fetchDocuments();
    } catch (e) {
        message.error(e.response?.data?.message || e.message);
    } finally {
        setLoading(false);
    }
};

  // --- Upload New Version ---
  const handleUploadNewVersion = async (values) => {
    if (!uploadVersionDocId) return;

    // Validar que se seleccionó un archivo
    if (!values.file || !values.file.file) {
      message.error("Debe seleccionar un archivo PDF");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("id_documento", uploadVersionDocId);
      formData.append("cambios_realizados", values.comment || "Nueva versión");
      formData.append("firmantes", JSON.stringify(values.signers));
      formData.append("documento", values.file.file);

      await documentService.uploadNewVersion(formData);
      message.success("Nueva versión subida exitosamente");
      closeUploadVersionModal();
      fetchDocuments(); // Recargar la lista
    } catch (e) {
      message.error(e.response?.data?.message || e.message);
    }
    setLoading(false);
  };

  // --- Firmar Documento ---
  const handleSignDocument = async () => {
    if (
      !signatureRef ||
      typeof signatureRef.isEmpty !== "function" ||
      signatureRef.isEmpty()
    ) {
      message.error("Por favor, dibuje su firma");
      return;
    }
    setLoading(true);

    try {
      // Usa getCanvas() para evitar errores de la librería
      const signatureDataURL = signatureRef.getCanvas().toDataURL("image/png");
      const blob = await (await fetch(signatureDataURL)).blob();
      const formData = new FormData();
      formData.append("firma", blob, `firma_${user.id}.png`);
      formData.append("xRatio", signaturePosition.xRatio);
      formData.append("yRatio", signaturePosition.yRatio);

      await documentService.signDocument(currentDocument.version_id, formData);
      message.success("Documento firmado exitosamente");
      closeModal("pdfViewer");
      fetchDocuments();
    } catch (error) {
      message.error(error?.message || "Error al firmar");
      console.error("Error al firmar documento", error);
    } finally {
      setLoading(false);
    }
  };

  // --- Rechazar Documento ---
  const handleRejectDocument = async (values) => {
    setLoading(true);
    try {
      await documentService.rejectDocument(
        currentDocument.version_id,
        values.reason,
      );
      message.success("Documento rechazado");
      closeModal("reject");
      fetchDocuments();
    } catch (e) {
      message.error(e.message);
    }
    setLoading(false);
  };

  // --- Render Table Columns ---
  const columns = [
    {
      title: "#",
      dataIndex: "id",
      key: "id",
      width: 60,
      sorter: (a, b) => a.id - b.id,
    },
    {
      title: "Nombre",
      dataIndex: "nombre_documento",
      key: "nombre_documento",
      ellipsis: true,
      width: 250,
      sorter: (a, b) => a.nombre_documento.localeCompare(b.nombre_documento),
    },
    {
      title: "Versión",
      dataIndex: "numero_version",
      key: "numero_version",
      width: 80,
      align: "center",
      render: (version) => <Tag color="blue">v{version}</Tag>,
    },
    {
      title: "Tarea",
      dataIndex: "tarea_nombre", // Este campo debe venir del backend
      key: "tarea_nombre",
      width: 150,
      ellipsis: true,
      render: (text, record) => {
        // Si el backend envía el nombre de la tarea directamente
        if (text) return <span>{text}</span>;
        // Si solo envía el ID de la tarea
        if (record.id_tarea) {
          const tarea = projectTasks.find((t) => t.id === record.id_tarea);
          return tarea ? (
            tarea.nombre
          ) : (
            <Tag color="default">ID: {record.id_tarea}</Tag>
          );
        }
        return <Text type="secondary">Sin tarea</Text>;
      },
    },
    {
      title: "Subido por",
      dataIndex: "subido_por",
      key: "subido_por",
      width: 120,
      render: (user) => (
        <Space>
          <UserOutlined />
          {user}
        </Space>
      ),
    },
    {
      title: "Fecha",
      dataIndex: "fecha_subida",
      key: "fecha_subida",
      width: 110,
      sorter: (a, b) => new Date(a.fecha_subida) - new Date(b.fecha_subida),
      render: (date) => new Date(date).toLocaleDateString(),
    },
    {
      title: "Estatus",
      dataIndex: "estatus",
      key: "estatus",
      width: 100,
      render: (status) => {
        const config = {
          Pendiente: { color: "orange", text: "Pendiente" },
          Rechazado: { color: "red", text: "Rechazado" },
          Firmado: { color: "green", text: "Firmado" },
        };
        return <Tag color={config[status]?.color}>{config[status]?.text}</Tag>;
      },
    },
    {
      title: "Firmantes",
      key: "signers",
      width: 120,
      render: (_, record) => {
        const progress = fetchFirmantesProgress(record.version_id);
        return (
          <Tooltip title={`${progress.signed} de ${progress.total} firmado(s)`}>
            <Progress
              percent={
                progress.total > 0
                  ? (progress.signed / progress.total) * 100
                  : 0
              }
              size="small"
              format={() => `${progress.signed}/${progress.total}`}
            />
          </Tooltip>
        );
      },
    },
    {
      title: "Acciones",
      key: "actions",
      width: 220,
      render: (_, record) => {
        const isFirmante = record.puede_firmar;
        const hasFirmado = record.firmado === 1 || record.firmado === true;
        const canSign =
          (isColaborador || isLider || isAdmin || isCliente) &&
          record.estatus === "Pendiente" &&
          isFirmante &&
          !hasFirmado;

        const canReject = canSign;
        // NEW: Permiso para subir nueva versión - AHORA INCLUYE AL LÍDER
        // Para Líder también puedan editar
        const canUploadVersion =
          (isLider || isAdmin) &&
          (record.estatus === "Rechazado" || record.estatus === "Pendiente");

        // NEW: Permiso para eliminar documento - Líder o Administrador pueden eliminar
        const canDelete = (isLider || isAdmin) && record.estatus !== "Firmado";
        return (
          <Space size="small" wrap>
            <Tooltip title="Ver documento">
              <Button
                size="small"
                icon={<EyeOutlined />}
                onClick={() => handleOpenPDFViewer(record)}
                disabled={loading}
              />
            </Tooltip>
            <Tooltip title="Ver versiones">
              <Button
                size="small"
                icon={<HistoryOutlined />}
                onClick={() => openModal("versions", record)}
                disabled={loading}
              />
            </Tooltip>
            {/* NEW: Botón para subir nueva versión - Lider */}
            {canUploadVersion && (
              <Tooltip title="Editar documento (subir nueva versión)">
                <Button
                  size="small"
                  type="primary"
                  icon={<EditOutlined />}
                  disabled={loading}
                  onClick={() => openUploadVersionModal(record.id, record)} // NEW: Pasar record completo
                />
              </Tooltip>
            )}
            {/* NEW: Botón para eliminar documento - Solo visible para Líderes y Administradores */}
            {canDelete && (
              <Tooltip title="Eliminar documento">
                <Button
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => openDeleteConfirmModal(record)}
                  disabled={loading}
                />
              </Tooltip>
            )}
            {canSign && (
              <>
                <Tooltip title="Firmar">
                  <Button
                    size="small"
                    type="primary"
                    icon={<SignatureOutlined />}
                    onClick={() => handleOpenPDFViewer(record, true)}
                    disabled={loading}
                  />
                </Tooltip>

                <Tooltip title="Rechazar">
                  <Button
                    size="small"
                    danger
                    icon={<CloseOutlined />}
                    onClick={() => openModal("reject", record)}
                    disabled={loading}
                  />
                </Tooltip>
              </>
            )}
          </Space>
        );
      },
    },
  ];

  // --- Render ---
  return (
    <div className="documents-content">
      {/* Encabezado */}
      <Row justify="space-between" align="middle" className="documents-header">
        <Col>
          <Title level={3}>
            <FileTextOutlined /> Documentos del Proyecto{" "}
            {project?.nombre || "Seleccionado"}
          </Title>
        </Col>
        <Col>
          <Space wrap>
            <Button
              icon={<FileTextOutlined />}
              onClick={() => openModal("masterList")}
              disabled={loading}
            >
              Lista Maestra
            </Button>
            {isLider && (
              <Button
                type="primary"
                icon={<UploadOutlined />}
                onClick={() => openModal("upload")}
                disabled={loading}
              >
                Subir Documento
              </Button>
            )}
          </Space>
        </Col>
      </Row>

      {/* Filtros */}
      <Card size="small" className="filters-card">
        <Row gutter={16}>
          <Col xs={24} sm={12} md={8}>
            <Select
              placeholder="Filtrar por estatus"
              allowClear
              value={filters.status}
              onChange={(value) =>
                setFilters((prev) => ({ ...prev, status: value }))
              }
              style={{ width: "100%" }}
              disabled={loading}
            >
              <Option value="Pendiente">Pendiente</Option>
              <Option value="Rechazado">Rechazado</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Input
              placeholder="Buscar por nombre"
              allowClear
              value={filters.name}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, name: e.target.value }))
              }
              disabled={loading}
            />
          </Col>
        </Row>
      </Card>

      {/* Tabla principal */}
      <Table
        columns={columns}
        dataSource={filteredDocuments}
        rowKey="id"
        loading={loading}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total) => `Total ${total} documentos`,
        }}
        scroll={{ x: 1000 }}
        className="documents-table"
      />

      {/* Modal: Subir documento */}
      <Modal
        title="Subir Nuevo Documento"
        open={modals.upload}
        onCancel={() => closeModal("upload")}
        footer={null}
        width={600}
        destroyOnClose
      >
        <Form
          form={uploadForm}
          layout="vertical"
          onFinish={handleUploadNewDocument}
        >
          <Form.Item
            name="name"
            label="Nombre del documento"
            rules={[
              { required: true, message: "Ingrese el nombre del documento" },
            ]}
          >
            <Input disabled={loading} />
          </Form.Item>

          {/* Selector de tarea - PARA LÍDER (obligatorio) */}
          <Form.Item
            name="taskId"
            label="Tarea asignada"
            rules={[
              {
                required: true,
                message:
                  "Seleccione la tarea a la que pertenece este documento",
              },
            ]}
            tooltip="Como líder, puedes seleccionar cualquier tarea del proyecto"
          >
            <Select
              placeholder="Selecciona la tarea"
              loading={loadingTasks}
              disabled={loading || loadingTasks || projectTasks.length === 0}
              showSearch
              filterOption={(input, option) =>
                option.children?.toLowerCase().indexOf(input.toLowerCase()) >= 0
              }
              notFoundContent={
                loadingTasks
                  ? "Cargando tareas..."
                  : "No hay tareas disponibles"
              }
            >
              {projectTasks.map((task) => (
                <Option key={task.id} value={task.id}>
                  <Space
                    direction="vertical"
                    size={0}
                    style={{ width: "100%" }}
                  >
                    <strong>{task.nombre}</strong>
                    <div style={{ fontSize: "11px", color: "#666" }}>
                      Estado: {task.estatus} | Prioridad:{" "}
                      {task.prioridad || "N/A"}
                      {task.fechaVencimiento &&
                        ` | Vence: ${new Date(task.fechaVencimiento).toLocaleDateString()}`}
                    </div>
                  </Space>
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="file"
            label="Archivo PDF"
            rules={[{ required: true, message: "Seleccione un archivo PDF" }]}
          >
            <Upload.Dragger
              accept=".pdf"
              maxCount={1}
              beforeUpload={() => false}
              disabled={loading}
            >
              <p className="ant-upload-drag-icon">
                <UploadOutlined />
              </p>
              <p className="ant-upload-text">
                Haga clic o arrastre el archivo PDF aquí
              </p>
            </Upload.Dragger>
          </Form.Item>

          <Form.Item
            name="signers"
            label="Firmantes"
            rules={[
              { required: true, message: "Seleccione al menos un firmante" },
            ]}
          >
            <Select
              mode="multiple"
              placeholder="Seleccionar firmantes"
              options={projectUsers.map((user) => ({
                label: user.nombre_completo || user.name,
                value: user.id,
              }))}
              disabled={loading}
            />
          </Form.Item>

          <Form.Item name="comment" label="Comentario (opcional)">
            <TextArea rows={3} disabled={loading} />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={loading}>
                Subir Documento
              </Button>
              <Button onClick={() => closeModal("upload")} disabled={loading}>
                Cancelar
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* NEW: Modal= Subir Nueva Versión (EDITAR) */}
      <Modal
        title={`Editar Documento: ${editingDocument?.nombre_documento || ""}`}
        open={modals.uploadVersion}
        onCancel={closeUploadVersionModal}
        footer={null}
        width={600}
        destroyOnClose
      >
        <Form
          form={uploadVersionForm}
          layout="vertical"
          onFinish={handleUploadNewVersion} // NEW: Cambiar a nueva función
        >
          {/* Mostrar información del documento actual */}
          {editingDocument && (
            <Card
              size="small"
              style={{ marginBottom: 16, backgroundColor: "#f5f5f5" }}
            >
              <Space direction="vertical" size={4} style={{ width: "100%" }}>
                <Text strong>
                  Versión actual: v{editingDocument.numero_version}
                </Text>
                <Text type="secondary">
                  Subido:{" "}
                  {new Date(editingDocument.fecha_subida).toLocaleString()}
                </Text>
                {editingDocument.cambios_realizados && (
                  <Text type="secondary">
                    Comentario anterior: {editingDocument.cambios_realizados}
                  </Text>
                )}

                {/* NEW: Mostrar firmantes actuales */}
                <div style={{ marginTop: 8 }}>
                  <Text type="secondary">Firmantes actuales:</Text>
                  <div style={{ marginTop: 4 }}>
                    {loadingSigners ? (
                      <Spin size="small" />
                    ) : currentSigners.length > 0 ? (
                      <Space wrap>
                        {currentSigners.map((signerId) => {
                          const signer = projectUsers.find(
                            (u) => u.id === signerId,
                          );
                          return (
                            <Tag
                              key={signerId}
                              color="blue"
                              icon={<UserOutlined />}
                            >
                              {signer?.nombre_completo || `Usuario ${signerId}`}
                            </Tag>
                          );
                        })}
                      </Space>
                    ) : (
                      <Text type="danger">No hay firmantes asignados</Text>
                    )}
                  </div>
                </div>
              </Space>
            </Card>
          )}

          <Divider orientation="left">Opciones de edición</Divider>

          {/* Sección: Actualizar firmantes (SIN cambiar versión) */}
          <Card
            size="small"
            style={{ marginBottom: 16, borderColor: "#1890ff" }}
          >
            <Space direction="vertical" style={{ width: "100%" }}>
              <Text strong style={{ color: "#1890ff" }}>
                <UserOutlined /> 1. Actualizar firmantes y comentario
              </Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Esta acción NO crea una nueva versión. Solo actualiza los
                firmantes y el comentario.
              </Text>

              <Form.Item
                name="signers"
                label="Firmantes"
                rules={[
                  {
                    required: true,
                    message: "Seleccione al menos un firmante",
                  },
                ]}
                style={{ marginTop: 8 }}
              >
                <Select
                  mode="multiple"
                  placeholder="Seleccionar firmantes"
                  options={projectUsers.map((u) => ({
                    label: (
                      <Space>
                        <UserOutlined />
                        {u.nombre_completo || u.name}
                        {currentSigners.includes(u.id) && (
                          <Tag color="green" style={{ marginLeft: 8 }}>
                            Actual
                          </Tag>
                        )}
                      </Space>
                    ),
                    value: u.id,
                  }))}
                  disabled={loading || loadingSigners}
                  loading={loadingSigners}
                  showSearch
                />
              </Form.Item>

              <Form.Item name="comment" label="Comentario de cambios">
                <TextArea
                  rows={2}
                  placeholder="Describa los cambios realizados en esta actualización..."
                  disabled={loading}
                />
              </Form.Item>

              <Button
                type="default"
                icon={<UserOutlined />}
                onClick={() => handleUpdateMetadataOnly()}
                loading={loading}
                style={{ alignSelf: "flex-start" }}
              >
                Actualizar solo firmantes/comentario
              </Button>
            </Space>
          </Card>

          {/* Sección: Subir nueva versión (Sí cambia versión) */}
          <Card size="small" style={{ borderColor: "#52c41a" }}>
            <Space direction="vertical" style={{ width: "100%" }}>
              <Text strong style={{ color: "#52c41a" }}>
                <UploadOutlined /> 2. Subir nueva versión del documento
              </Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Esta acción crea una NUEVA VERSIÓN (v
                {editingDocument?.numero_version
                  ? editingDocument.numero_version + 1
                  : "N"}
                ). El archivo anterior se conserva en el historial.
              </Text>

              <Form.Item
                name="file"
                label="Nuevo archivo PDF"
                tooltip="Solo archivos PDF. Si no sube un archivo, no se creará una nueva versión."
              >
                <Upload.Dragger
                  accept=".pdf"
                  maxCount={1}
                  beforeUpload={() => false}
                  disabled={loading}
                >
                  <p className="ant-upload-drag-icon">
                    <UploadOutlined />
                  </p>
                  <p className="ant-upload-text">
                    Haga clic o arrastre el nuevo archivo PDF aquí
                  </p>
                  <p className="ant-upload-hint">
                    Opcional: Solo si desea crear una nueva versión
                  </p>
                </Upload.Dragger>
              </Form.Item>

              <Button
                type="primary"
                icon={<UploadOutlined />}
                onClick={() => handleUploadNewVersionWithData()}
                loading={loading}
                style={{ alignSelf: "flex-start" }}
              >
                Subir Nueva Versión
              </Button>
            </Space>
          </Card>

          <Divider />

          <Form.Item>
            <Space>
              <Button onClick={closeUploadVersionModal} disabled={loading}>
                Cancelar
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal: Visor PDF y firma */}
      <Modal
        title={`Ver Documento: ${currentDocument?.nombre_documento || currentDocument?.name}`}
        open={modals.pdfViewer}
        onCancel={() => closeModal("pdfViewer")}
        width="95vw"
        style={{ top: 20, maxWidth: "1200px" }}
        footer={
          showSignature
            ? [
                <Button
                  key="clear"
                  onClick={() => signatureRef?.clear()}
                  disabled={loading}
                >
                  Limpiar Firma
                </Button>,
                <Button
                  key="cancel"
                  onClick={() => closeModal("pdfViewer")}
                  disabled={loading}
                >
                  Cancelar
                </Button>,
                <Button
                  key="sign"
                  type="primary"
                  onClick={handleSignDocument}
                  loading={loading}
                >
                  Firmar Documento
                </Button>,
              ]
            : null
        }
        destroyOnClose
        bodyStyle={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          className="pdf-viewer-container"
          style={{ textAlign: "center", width: "100%" }}
        >
          {pdfLoadError ? (
            <div
              style={{ textAlign: "center", padding: "50px", color: "#ff4d4f" }}
            >
              <FileTextOutlined
                style={{ fontSize: "48px", marginBottom: "16px" }}
              />
              <div>Error al cargar el documento: {pdfLoadError}</div>
              <div
                style={{ marginTop: "8px", fontSize: "14px", color: "#666" }}
              >
                Verifique que el archivo existe y es un PDF válido
              </div>
            </div>
          ) : pdfFile ? (
            <div
              ref={pdfWrapperRef}
              style={{
                margin: "0 auto",
                position: "relative",
                display: "inline-block",
              }}
              onClick={handlePdfClick}
            >
              <Document
                file={pdfFile}
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={onDocumentLoadError}
                loading="Cargando documento..."
                error="Error al cargar el documento"
                options={{
                  httpHeaders: { "Access-Control-Allow-Origin": "*" },
                  withCredentials: false,
                }}
              >
                <Page
                  pageNumber={pageNumber}
                  width={Math.min(window.innerWidth * 0.8, 1000)}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                  loading="Cargando página..."
                  error="Error al cargar la página"
                  onRenderSuccess={handlePDFPageRenderSuccess}
                />
                {/* Firma visual */}
                {showSignature && pdfPageRendered && (
                  <div
                    style={{
                      position: "absolute",
                      left: signaturePosition.x - 50,
                      top: signaturePosition.y - 25,
                      pointerEvents: "none",
                      zIndex: 10,
                      width: 100,
                      height: 50,
                      border: "2px dashed #1890ff",
                      background: "rgba(24,144,255,0.08)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#1890ff",
                      fontWeight: "bold",
                    }}
                  >
                    Firma aquí
                  </div>
                )}
              </Document>
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "50px" }}>
              Cargando documento...
            </div>
          )}

          {numPages && (
            <div className="pdf-controls" style={{ margin: "20px 0" }}>
              <Button
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber(pageNumber - 1)}
              >
                Anterior
              </Button>
              <span style={{ margin: "0 16px" }}>
                Página {pageNumber} de {numPages}
              </span>
              <Button
                disabled={pageNumber >= numPages}
                onClick={() => setPageNumber(pageNumber + 1)}
              >
                Siguiente
              </Button>
            </div>
          )}

          {showSignature && (
            <div className="signature-container" style={{ marginTop: 20 }}>
              <Divider>Firmar Documento</Divider>
              <div style={{ textAlign: "center" }}>
                <p>
                  <b>1.</b> Haz <span style={{ color: "#1890ff" }}>click</span>{" "}
                  en el PDF donde deseas incrustar la firma.
                  <br />
                  <b>2.</b> Dibuja tu firma en el recuadro.
                  <br />
                  <b>3.</b> Presiona <b>Firmar Documento</b>.
                </p>
                <div
                  className="signature-canvas-wrapper"
                  style={{ display: "flex", justifyContent: "center" }}
                >
                  <SignatureCanvas
                    ref={(ref) => setSignatureRef(ref)}
                    canvasProps={{
                      width: 500,
                      height: 200,
                      className: "signature-canvas",
                    }}
                  />
                </div>
                <div style={{ margin: "10px 0", fontSize: 14 }}>
                  <b>Posición seleccionada:</b> X:{" "}
                  {Math.round(signaturePosition.x)}, Y:{" "}
                  {Math.round(signaturePosition.y)}
                </div>
                <span style={{ color: "#999", fontSize: 12 }}>
                  (Si no seleccionas, la firma se colocará en la posición por
                  defecto)
                </span>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Modal: Lista Maestra */}
      <Modal
        title="Lista Maestra - Documentos Firmados"
        open={modals.masterList}
        onCancel={() => closeModal("masterList")}
        width={1000}
        footer={null}
        destroyOnClose
      >
        <Table
          columns={[
            {
              title: "Nombre",
              dataIndex: "nombre_documento",
              key: "nombre_documento",
            },
            {
              title: "Versión",
              dataIndex: "numero_version",
              key: "numero_version",
              render: (v) => <Tag>v{v}</Tag>,
            },
            {
              title: "Firmado por",
              dataIndex: "subido_por",
              key: "subido_por",
            },
            {
              title: "Fecha",
              dataIndex: "fecha_inclusion",
              key: "fecha_inclusion",
              render: (d) => new Date(d).toLocaleDateString(),
            },
            {
              title: "Descargar",
              key: "download",
              render: (_, record) => {
                // Usa ruta absoluta si existe, si no concatena con backendBaseUrl
                const downloadUrl = record.ruta_archivo.startsWith("http")
                  ? record.ruta_archivo
                  : `${backendBaseUrl}${record.ruta_archivo}`;
                return (
                  <Button
                    icon={<DownloadOutlined />}
                    onClick={() => window.open(downloadUrl, "_blank")}
                  >
                    Descargar
                  </Button>
                );
              },
            },
          ]}
          dataSource={signedDocuments}
          rowKey="id"
          pagination={{ pageSize: 5 }}
        />
      </Modal>

      {/* Modal: Rechazar documento */}
      <Modal
        title="Rechazar Documento"
        open={modals.reject}
        onCancel={() => closeModal("reject")}
        footer={null}
        destroyOnClose
      >
        <Form
          form={rejectForm}
          layout="vertical"
          onFinish={handleRejectDocument}
        >
          <Form.Item
            name="reason"
            label="Motivo del rechazo"
            rules={[
              { required: true, message: "Ingrese el motivo del rechazo" },
            ]}
          >
            <TextArea
              rows={4}
              placeholder="Explique por qué rechaza este documento..."
              disabled={loading}
            />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" danger htmlType="submit" loading={loading}>
                Rechazar Documento
              </Button>
              <Button onClick={() => closeModal("reject")} disabled={loading}>
                Cancelar
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal: Historial de versiones */}
      <Modal
        title={`Historial de versiones: ${selectedVersionDoc?.nombre_documento || ""}`}
        open={modals.versions}
        onCancel={() => closeModal("versions")}
        footer={null}
        width={800}
        destroyOnClose
      >
        <Table
          columns={[
            {
              title: "Versión",
              dataIndex: "numero_version",
              key: "numero_version",
              render: (v) => <Tag>v{v}</Tag>,
            },
            { title: "Subido por", dataIndex: "subido_por", key: "subido_por" },
            {
              title: "Fecha",
              dataIndex: "fecha_subida",
              key: "fecha_subida",
              render: (d) => new Date(d).toLocaleDateString(),
            },
            {
              title: "Estatus",
              dataIndex: "estatus",
              key: "estatus",
              render: (s) => <Tag>{s}</Tag>,
            },
            {
              title: "Firmantes",
              dataIndex: "total_firmantes",
              key: "total_firmantes",
              render: (t, r) => `${r.firmados || 0}/${t}`,
            },
          ]}
          dataSource={versionHistory}
          rowKey="id"
          pagination={false}
        />
      </Modal>
      {/*}
      <Modal
        title="Subir Nueva Versión"
        open={modals.uploadVersion}
        onCancel={closeUploadVersionModal}
        footer={null}
        width={600}
        destroyOnClose
      >
        <Form
          form={uploadVersionForm}
          layout="vertical"
          onFinish={handleUploadNewVersion}
        >
          <Form.Item
            name="file"
            label="Archivo PDF"
            rules={[{ required: true, message: "Seleccione un archivo PDF" }]}
          >
            <Upload.Dragger
              accept=".pdf"
              maxCount={1}
              beforeUpload={() => false}
              disabled={loading}
            >
              <p className="ant-upload-drag-icon">
                <UploadOutlined />
              </p>
              <p className="ant-upload-text">
                Haga clic o arrastre el archivo PDF aquí
              </p>
            </Upload.Dragger>
          </Form.Item>
          <Form.Item
            name="signers"
            label="Firmantes"
            rules={[
              { required: true, message: "Seleccione al menos un firmante" },
            ]}
          >
            <Select
              mode="multiple"
              placeholder="Seleccionar firmantes"
              options={projectUsers.map((user) => ({
                label: user.nombre_completo || user.name,
                value: user.id,
              }))}
              disabled={loading}
            />
          </Form.Item>
          <Form.Item name="comment" label="Comentario (opcional)">
            <TextArea rows={3} disabled={loading} />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={loading}>
                Subir Versión
              </Button>
              <Button onClick={closeUploadVersionModal} disabled={loading}>
                Cancelar
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>*/}

      {/* NEW: Modal de confirmación para eliminar documento */}
      <Modal
        title="Confirmar eliminación"
        open={modals.deleteConfirm}
        onCancel={() => closeModal("deleteConfirm")}
        footer={[
          <Button
            key="cancel"
            onClick={() => closeModal("deleteConfirm")}
            disabled={loading}
          >
            Cancelar
          </Button>,
          <Button
            key="delete"
            type="primary"
            danger
            onClick={handleDeleteDocument}
            loading={loading}
          >
            Eliminar
          </Button>,
        ]}
        destroyOnClose
      >
        <p>¿Estás seguro de que deseas eliminar el documento?</p>
        <p>
          <strong>{documentToDelete?.nombre_documento}</strong>
        </p>
        <p style={{ color: "#ff4d4f", marginTop: 16 }}>
          ⚠️ Esta acción no se puede deshacer. El documento será marcado como
          eliminado y no estará visible en la lista.
        </p>
      </Modal>
    </div>
  );
};

export default DocumentsContent;
