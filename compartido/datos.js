/* Datos maestros de ejemplo. Se editan desde Ajustes y los usa todo el sistema.
   "id" no cambia nunca: los viajes, las deudas y las liquidaciones apuntan a él aunque se cambie el nombre. */
window.DATOS_INICIALES = {
  camiones: [
    { id: 'C-01', dominio: 'AE412KP', modelo: 'Scania R450', vence: '2026-09-18', cubiertas: 78, service: 4200, novedad: '' },
    { id: 'C-02', dominio: 'AD901MT', modelo: 'Volvo FH 460', vence: '2026-08-12', cubiertas: 65, service: 6100, novedad: '' },
    { id: 'C-03', dominio: 'AC774LP', modelo: 'Scania R450', vence: '2026-07-02', cubiertas: 45, service: 0, novedad: 'Revisar inyectores' },
    { id: 'C-04', dominio: 'AF102BR', modelo: 'Iveco Stralis', vence: '2026-10-28', cubiertas: 82, service: 8900, novedad: '' },
    { id: 'C-05', dominio: 'AE881QW', modelo: 'Mercedes Actros', vence: '2026-11-14', cubiertas: 70, service: 3500, novedad: '' },
    { id: 'C-06', dominio: 'AF330ZX', modelo: 'Volvo FH 460', vence: '2026-09-05', cubiertas: 90, service: 9400, novedad: '' },
    { id: 'C-07', dominio: 'AD519TR', modelo: 'Iveco Stralis', vence: '2026-06-28', cubiertas: 52, service: 1800, novedad: '' },
    { id: 'C-08', dominio: 'AG014MN', modelo: 'Scania R450', vence: '2026-12-20', cubiertas: 95, service: 11200, novedad: '' },
  ],
  bateas: [
    { id: 'B-01', dominio: 'AE118BV', tipo: 'Batea', modelo: 'Hermann 3 ejes', vence: '2026-10-14', cubiertas: 72, novedad: '' },
    { id: 'B-02', dominio: 'AD402CW', tipo: 'Batea', modelo: 'Vulcano 3 ejes', vence: '2026-08-09', cubiertas: 60, novedad: '' },
    { id: 'B-03', dominio: 'AF221KL', tipo: 'Batea', modelo: 'Randon 3 ejes', vence: '2026-11-22', cubiertas: 85, novedad: '' },
    { id: 'B-04', dominio: 'AE905RT', tipo: 'Batea', modelo: 'Hermann 3 ejes', vence: '2026-09-30', cubiertas: 80, novedad: '' },
    { id: 'B-05', dominio: 'AC610GH', tipo: 'Batea', modelo: 'Vulcano 2+1', vence: '2026-07-19', cubiertas: 48, novedad: 'Rotar eje trasero' },
    { id: 'B-06', dominio: 'AD812NM', tipo: 'Batea', modelo: 'Randon 3 ejes', vence: '2026-09-11', cubiertas: 76, novedad: '' },
    { id: 'B-07', dominio: 'AF740PL', tipo: 'Batea', modelo: 'Hermann 3 ejes', vence: '2026-12-03', cubiertas: 91, novedad: '' },
  ],
  choferes: [
    { id: 'M. Gómez', nombre: 'M. Gómez', telefono: '', vence: '2027-03-10', camion: 'C-01', batea: 'B-01' },
    { id: 'J. Ibáñez', nombre: 'J. Ibáñez', telefono: '', vence: '2026-11-05', camion: 'C-02', batea: 'B-05' },
    { id: 'L. Ferreyra', nombre: 'L. Ferreyra', telefono: '', vence: '2026-09-22', camion: 'C-03', batea: 'B-02' },
    { id: 'R. Sosa', nombre: 'R. Sosa', telefono: '', vence: '2027-01-18', camion: 'C-04', batea: 'B-03' },
    { id: 'D. Rojas', nombre: 'D. Rojas', telefono: '', vence: '2026-12-01', camion: 'C-06', batea: 'B-04' },
    { id: 'P. Nieva', nombre: 'P. Nieva', telefono: '', vence: '2026-10-09', camion: 'C-07', batea: 'B-06' },
  ],
  empresas: [
    { id: 'Ingenio Norte', nombre: 'Ingenio Norte', razon: 'Ingenio Norte S.A.', cuit: '', carga: 'Caña', tarifa: 9000, plazo: 15, contacto: '', telefono: '' },
    { id: 'Acopio El Ceibal', nombre: 'Acopio El Ceibal', razon: 'Acopio El Ceibal', cuit: '', carga: 'Soja', tarifa: 32000, plazo: 30, contacto: '', telefono: '' },
    { id: 'Áridos del Valle', nombre: 'Áridos del Valle', razon: 'Áridos del Valle', cuit: '', carga: 'Ripio', tarifa: 8250, plazo: 30, contacto: '', telefono: '' },
    { id: 'Agro Las Lomas', nombre: 'Agro Las Lomas', razon: 'Agro Las Lomas', cuit: '', carga: 'Soja', tarifa: 32000, plazo: 15, contacto: '', telefono: '' },
    { id: 'Cereales Don Luis', nombre: 'Cereales Don Luis', razon: 'Cereales Don Luis', cuit: '', carga: 'Soja', tarifa: 32000, plazo: 7, contacto: '', telefono: '' },
  ],
  proveedores: [
    { id: 'YPF Ruta 9 Km 1290', nombre: 'YPF Ruta 9 Km 1290', rubro: 'Gasoil', cuit: '', contacto: '', telefono: '', pago: 'Cuenta corriente' },
    { id: 'Shell Rosario', nombre: 'Shell Rosario', rubro: 'Gasoil', cuit: '', contacto: '', telefono: '', pago: 'Contado' },
    { id: 'Gomería de ejemplo', nombre: 'Gomería de ejemplo', rubro: 'Cubiertas', cuit: '', contacto: '', telefono: '', pago: 'Cheque a 30 días' },
    { id: 'Taller de ejemplo', nombre: 'Taller de ejemplo', rubro: 'Taller y repuestos', cuit: '', contacto: '', telefono: '', pago: 'Contado' },
  ],
  cargas: [{ id: 'Soja', nombre: 'Soja' }, { id: 'Caña', nombre: 'Caña' }, { id: 'Ripio', nombre: 'Ripio' }],
  modulos: { cisterna: false },              // Arellano no tiene cisterna propia. Se cambia en Ajustes, Módulos
  general: {
    cuit: '', domicilio: '', telefono: '', mail: '',
    tolerancia: 150, valorKg: 90,
    diasAviso: 30, diasUrgente: 7,
    capacidad: 10000, stock: 2200, avisoStock: 25, pedido: 5000, proveedor: 'YPF Ruta 9 Km 1290',
  },
};
