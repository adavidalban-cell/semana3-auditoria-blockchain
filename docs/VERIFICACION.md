# Verificación de la entrega

Se comprobó ejecución con Node.js 24.22.1 sobre Linux, compilador solc 0.8.30, objetivo Shanghai, Hardhat 3.0.9, ethers 6.15.0 y OpenZeppelin Contracts 5.4.0. El lockfile fue instalado desde una carpeta limpia con npm ci --ignore-scripts; esa copia aprobó 61 pruebas.

Los repositorios guiado y docente aprobaron ocho pruebas base y 53 de actividad. El autónomo inicial aprobó ocho pruebas base y el recorrido mostró cuatro correctas, 49 pendientes y cero errores. Las tres funciones Solidity pendientes conservan interfaces y modificadores; las cuatro funciones JavaScript señalan PENDIENTE.

La EVM se ejecuta en memoria, sin listener RPC externo. No se probó instalación en todos los sistemas operativos. Las dependencias nativas deben instalarse para el sistema del estudiante. La instalación inicial requiere acceso a npm; no se descarga un compilador durante el recorrido.

La regresión de doce depósitos es determinista. El monitor usa entradas normalizadas preparadas y no representa un servicio de producción. Las cuentas y los recibos se generan en cada sesión, por lo que no se compara gas ni hashes exactos. Los resultados no equivalen a una auditoría exhaustiva ni a autorización de despliegue.
