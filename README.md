# API Calculadora de Nóminas

API REST desplegable en Vercel para el cálculo de nómina en España: IRPF (tramos 2025/2026) y Seguridad Social, con deducciones por hijos y situación familiar.

## Endpoint

### `POST /api/nomina`

**Body (JSON):**

| Campo                | Tipo   | Obligatorio | Descripción                                      |
|---------------------|--------|-------------|--------------------------------------------------|
| `salarioBrutoAnual` | number | Sí          | Salario bruto anual en euros                     |
| `comunidad`         | string | No          | Comunidad autónoma (ej. `"madrid"`)              |
| `situacionFamiliar` | string | No          | `soltero`, `casado`, `divorciado`, `viudo`       |
| `hijosmenores`      | number | No          | Número de hijos menores (deducción por descendientes) |
| `tipoContrato`      | string | No          | Ej. `indefinido`                                 |
| `pagas`             | number | No          | Número de pagas al año (por defecto 12)          |

**Ejemplo de respuesta:**

```json
{
  "salarioBrutoAnual": 30000,
  "salarioBrutoMensual": 2500,
  "irpf": {
    "porcentaje": 15.5,
    "retencionAnual": 4650,
    "retencionMensual": 387.50
  },
  "seguridadSocialTrabajador": {
    "porcentaje": 6.35,
    "cuotaAnual": 1905,
    "cuotaMensual": 158.75
  },
  "seguridadSocialEmpresa": {
    "porcentaje": 29.9,
    "cuotaAnual": 8970,
    "cuotaMensual": 747.50
  },
  "salarioNetoAnual": 23445,
  "salarioNetoMensual": 1953.75,
  "pagas": 12
}
```

## Cálculos aplicados

- **IRPF:** Tramos oficiales 2025/2026 (Agencia Tributaria), reducción por rendimientos del trabajo (2.000 €), mínimo personal y mínimo por descendientes (2.400 € / 2.700 € / 4.000 € / 4.500 € por hijo).
- **Seguridad Social:** Porcentajes 2025 (trabajador 6,35 %, empresa 29,9 %), con tope de base de cotización.

## Despliegue en Vercel

1. Instala la CLI: `npm i -g vercel`
2. En la raíz del proyecto: `vercel`
3. La ruta del endpoint será: `https://tu-proyecto.vercel.app/api/nomina`

## Prueba local

```bash
npm i -g vercel
vercel dev
```

Luego:

```bash
curl -X POST http://localhost:3000/api/nomina -H "Content-Type: application/json" -d "{\"salarioBrutoAnual\":30000,\"comunidad\":\"madrid\",\"situacionFamiliar\":\"soltero\",\"hijosmenores\":0,\"tipoContrato\":\"indefinido\"}"
```
