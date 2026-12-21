// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

interface IBoveda {
    function depositar() external payable;
    function retirarTodo() external;
    function saldos(address cuenta) external view returns (uint256);
    function totalObligaciones() external view returns (uint256);
}

/// @notice Receptor acotado para reproducir y volver a probar la reentrada local.
contract ReceptorDePrueba {
    IBoveda public immutable boveda;
    bool public immutable tolerarBloqueo;
    uint256 public aporte;
    uint256 public recibido;
    uint256 public callbacks;
    uint256 public bloqueos;
    uint256 public saldoDuranteCallback;
    uint256 public obligacionesDuranteCallback;

    constructor(address objetivo, bool tolerar) {
        boveda = IBoveda(objetivo);
        tolerarBloqueo = tolerar;
    }

    function iniciar() external payable {
        require(msg.value > 0, "Aporte cero");
        aporte = msg.value;
        boveda.depositar{value: msg.value}();
        boveda.retirarTodo();
    }

    receive() external payable {
        recibido += msg.value;
        callbacks++;
        // Observa si el estado ya es consistente al entregar el control.
        saldoDuranteCallback = boveda.saldos(address(this));
        obligacionesDuranteCallback = boveda.totalObligaciones();
        // Límite explícito para que el escenario sea finito y reproducible.
        if (callbacks < 10 && address(boveda).balance >= aporte) {
            try boveda.retirarTodo() {} catch {
                bloqueos++;
                require(tolerarBloqueo, "Callback bloqueado");
            }
        }
    }
}

/// @notice Permite verificar que una transferencia fallida restaura el saldo.
contract ReceptorQueRechaza {
    IBoveda public immutable boveda;
    constructor(address objetivo) { boveda = IBoveda(objetivo); }
    function depositar() external payable { boveda.depositar{value: msg.value}(); }
    function retirar() external { boveda.retirarTodo(); }
    receive() external payable { revert("No recibe"); }
}
