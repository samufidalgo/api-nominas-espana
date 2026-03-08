/**
 * API REST: Cálculo de nómina (IRPF y Seguridad Social España)
 * POST /api/nomina
 * Tramos IRPF 2025/2026 oficiales. Deducciones por hijos y situación familiar.
 */

// Tramos IRPF 2025/2026 (estatal + autonómico) - Agencia Tributaria
const TRAMOS_IRPF = [
  { hasta: 12450, tipo: 0.19 },
  { hasta: 20200, tipo: 0.24 },
  { hasta: 35200, tipo: 0.30 },
  { hasta: 60000, tipo: 0.37 },
  { hasta: 300000, tipo: 0.45 },
  { hasta: Infinity, tipo: 0.47 }
];

// Mínimo personal 2025 (BOE) - por situación familiar
const MINIMO_PERSONAL = {
  soltero: 15876,
  casado: 31752,   // dos titulares (cónyuge sin ingresos o conjunto)
  divorciado: 15876,
  viudo: 15876
};

// Mínimo por descendientes (orden: 1º, 2º, 3º, 4º y siguientes) - IRPF 2025
const MINIMO_POR_HIJO = [2400, 2700, 4000, 4500];
const REDUCCION_RENDIMIENTOS_TRABAJO = 2000;

// Cotización Seguridad Social 2025 (contingencias comunes + desempleo + formación + MEI)
const PORCENTAJE_SS_TRABAJADOR = 6.35;
const PORCENTAJE_SS_EMPRESA = 29.9;

// Base máxima cotización mensual 2025 (opcional: aplicar tope)
const BASE_MAXIMA_COTIZACION_ANUAL = 12 * 4909.50;

function calcularMinimoDescendientes(numHijos) {
  let total = 0;
  for (let i = 0; i < numHijos && i < MINIMO_POR_HIJO.length; i++) {
    total += MINIMO_POR_HIJO[i];
  }
  if (numHijos > MINIMO_POR_HIJO.length) {
    total += (numHijos - MINIMO_POR_HIJO.length) * MINIMO_POR_HIJO[MINIMO_POR_HIJO.length - 1];
  }
  return total;
}

function cuotaIntegraPorTramos(baseLiquidable) {
  if (baseLiquidable <= 0) return 0;
  let cuota = 0;
  let restante = baseLiquidable;
  let limiteAnterior = 0;

  for (const tramo of TRAMOS_IRPF) {
    const baseEnTramo = Math.min(restante, tramo.hasta - limiteAnterior);
    if (baseEnTramo <= 0) break;
    cuota += baseEnTramo * tramo.tipo;
    restante -= baseEnTramo;
    limiteAnterior = tramo.hasta;
    if (restante <= 0) break;
  }
  return Math.round(cuota * 100) / 100;
}

function calcularIrpf(salarioBrutoAnual, situacionFamiliar, hijosMenores, cuotaSSAnual) {
  const situacion = (situacionFamiliar || '').toLowerCase();
  const minimoPersonal = MINIMO_PERSONAL[situacion] ?? MINIMO_PERSONAL.soltero;
  const minimoDescendientes = calcularMinimoDescendientes(Number(hijosMenores) || 0);

  // Renta neta del trabajo (art. 18 LIRPF: cotizaciones SS reducen la base)
  const rentaNetaTrabajo = salarioBrutoAnual - cuotaSSAnual;
  const baseLiquidable = rentaNetaTrabajo - REDUCCION_RENDIMIENTOS_TRABAJO - minimoPersonal - minimoDescendientes;
  const baseLiquidablePositiva = Math.max(0, baseLiquidable);

  const retencionAnual = cuotaIntegraPorTramos(baseLiquidablePositiva);
  const porcentaje = salarioBrutoAnual > 0
    ? Math.round((retencionAnual / salarioBrutoAnual) * 1000) / 10
    : 0;
  const retencionMensual = Math.round((retencionAnual / 12) * 100) / 100;

  return {
    porcentaje,
    retencionAnual,
    retencionMensual
  };
}

module.exports = function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método no permitido. Use POST.' });
    return;
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  } catch {
    res.status(400).json({ error: 'Body JSON no válido' });
    return;
  }

  const salarioBrutoAnual = Number(body.salarioBrutoAnual);
  if (Number.isNaN(salarioBrutoAnual) || salarioBrutoAnual < 0) {
    res.status(400).json({ error: 'salarioBrutoAnual es obligatorio y debe ser un número >= 0' });
    return;
  }

  const pagas = Number(body.pagas) || 12;
  const comunidad = body.comunidad || 'madrid';
  const situacionFamiliar = body.situacionFamiliar || 'soltero';
  const hijosmenores = Math.max(0, Math.floor(Number(body.hijosmenores) || 0));
  const tipoContrato = body.tipoContrato || 'indefinido';

  // Base de cotización (con tope legal)
  const baseCotizacionAnual = Math.min(salarioBrutoAnual, BASE_MAXIMA_COTIZACION_ANUAL);
  const cuotaSSAnualTrabajador = Math.round((baseCotizacionAnual * PORCENTAJE_SS_TRABAJADOR / 100) * 100) / 100;
  const cuotaSSAnualEmpresa = Math.round((baseCotizacionAnual * PORCENTAJE_SS_EMPRESA / 100) * 100) / 100;
  const cuotaSSMensualTrabajador = Math.round((cuotaSSAnualTrabajador / 12) * 100) / 100;
  const cuotaSSMensualEmpresa = Math.round((cuotaSSAnualEmpresa / 12) * 100) / 100;

  const irpf = calcularIrpf(salarioBrutoAnual, situacionFamiliar, hijosmenores, cuotaSSAnualTrabajador);

  const salarioBrutoMensual = Math.round((salarioBrutoAnual / pagas) * 100) / 100;
  const salarioNetoAnual = Math.round((salarioBrutoAnual - cuotaSSAnualTrabajador - irpf.retencionAnual) * 100) / 100;
  const salarioNetoMensual = Math.round((salarioNetoAnual / pagas) * 100) / 100;

  const respuesta = {
    salarioBrutoAnual,
    salarioBrutoMensual,
    irpf: {
      porcentaje: irpf.porcentaje,
      retencionAnual: irpf.retencionAnual,
      retencionMensual: irpf.retencionMensual
    },
    seguridadSocialTrabajador: {
      porcentaje: PORCENTAJE_SS_TRABAJADOR,
      cuotaAnual: cuotaSSAnualTrabajador,
      cuotaMensual: cuotaSSMensualTrabajador
    },
    seguridadSocialEmpresa: {
      porcentaje: PORCENTAJE_SS_EMPRESA,
      cuotaAnual: cuotaSSAnualEmpresa,
      cuotaMensual: cuotaSSMensualEmpresa
    },
    salarioNetoAnual,
    salarioNetoMensual,
    pagas
  };

  res.status(200).json(respuesta);
}
