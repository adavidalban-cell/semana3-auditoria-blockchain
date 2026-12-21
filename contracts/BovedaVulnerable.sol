// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice Contrato deliberadamente vulnerable para una EVM local de aula.
/// @dev Revisar tres hallazgos: orden del retiro, pausa pública y depósito cero.
contract BovedaVulnerable {
    mapping(address => uint256) public saldos;
    uint256 public totalObligaciones;
    bool public pausado;

    function depositar() external payable {
        require(!pausado, "Pausado");
        // Se acepta cero: el evento puede aparentar actividad sin aportar fondos.
        saldos[msg.sender] += msg.value;
        totalObligaciones += msg.value;
    }

    function retirarTodo() external {
        require(!pausado, "Pausado");
        uint256 cantidad = saldos[msg.sender];
        require(cantidad > 0, "Sin saldo");
        // Falla intencional: se entrega el control antes de consumir el saldo.
        (bool ok, ) = payable(msg.sender).call{value: cantidad}("");
        require(ok, "Transferencia fallida");
        saldos[msg.sender] = 0;
        totalObligaciones -= cantidad;
    }

    function pausar() external { pausado = true; }
    function reanudar() external { pausado = false; }
}
