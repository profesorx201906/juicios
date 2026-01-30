// src/App.jsx
import { useEffect, useMemo, useState } from 'react'
import Papa from 'papaparse'
import { Container, Row, Col, Form, Table, Alert, Spinner, Badge } from 'react-bootstrap'

function normalizeHeader(s) {
  return String(s ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '') // quita tildes
    .replace(/\s+/g, ' ')
}

function normalizeRowKeys(row) {
  const out = {}
  for (const k of Object.keys(row)) {
    out[normalizeHeader(k)] = row[k]
  }
  return out
}

function dateOnly(value) {
  const s = String(value ?? '').trim()
  if (!s) return ''
  if (s.includes('T')) return s.split('T')[0]
  return s.split(' ')[0]
}

function isYes(value) {
  const s = String(value ?? '').trim().toLowerCase()
  return s === 'si' || s === 'sí' || s === 'yes' || s === 'true' || s === '1'
}

export default function App() {
  const csvUrl = import.meta.env.VITE_SHEET_CSV_URL

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rows, setRows] = useState([])
  const [query, setQuery] = useState('')

  const keys = useMemo(() => {
    return {
      marca: normalizeHeader('Marca temporal'),
      correo: normalizeHeader('Dirección de correo electrónico'),
      nombre: normalizeHeader('Nombre Instructor'),
      ficha: normalizeHeader('Codigo Ficha'),
      gestionado: normalizeHeader('gestionado'),
      fechaGestion: normalizeHeader('fecha gestion'),
    }
  }, [])

  useEffect(() => {
    async function load() {
      try {
        setLoading(true)
        setError('')

        if (!csvUrl) throw new Error('Falta VITE_SHEET_CSV_URL en el archivo .env')

        const res = await fetch(csvUrl)
        if (!res.ok) {
          throw new Error(
            `No se pudo leer el CSV (HTTP ${res.status}). Verifica que la hoja esté “Publicado en la web”.`
          )
        }

        const csvText = await res.text()
        const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true })
        const normalized = (parsed.data || []).map(normalizeRowKeys)
        setRows(normalized)
      } catch (e) {
        setError(e?.message || 'Error cargando datos')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [csvUrl])

  const hasQuery = useMemo(() => String(query ?? '').trim().length > 0, [query])

  const filtered = useMemo(() => {
    const q = String(query ?? '').trim().toLowerCase()
    if (!q) return [] // <- clave: sin búsqueda, no mostramos nada

    return rows.filter((r) => {
      const nombre = String(r[keys.nombre] ?? '').toLowerCase()
      const correo = String(r[keys.correo] ?? '').toLowerCase()
      const ficha = String(r[keys.ficha] ?? '').toLowerCase()
      return nombre.includes(q) || correo.includes(q) || ficha.includes(q)
    })
  }, [rows, query, keys.nombre, keys.correo, keys.ficha])

  return (
    <Container className="py-4">
      <Row className="mb-3">
        <Col>
          <h3 className="mb-1">Reporte envio de Juicios</h3>
        </Col>
      </Row>

      {error && <Alert variant="danger">{error}</Alert>}

      <Row className="g-3 align-items-end mb-3">
        <Col md={6} lg={5}>
          <Form.Label>Buscar (Nombre / Correo / Ficha)</Form.Label>
          <Form.Control
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Escribe para filtrar…"
            disabled={loading}
          />
        </Col>

        <Col>
          {loading ? (
            <div className="d-flex align-items-center gap-2">
              <Spinner animation="border" size="sm" />
              <span>Cargando…</span>
            </div>
          ) : (
            <div className="d-flex align-items-center gap-2">
              <span className="text-muted">Resultados:</span>
              <Badge bg="secondary">{hasQuery ? filtered.length : 0}</Badge>
            </div>
          )}
        </Col>
      </Row>

      <Table striped bordered hover responsive className="align-middle">
        <thead className="text-center align-middle">
          <tr>
            <th>Marca temporal</th>
            <th>Dirección de correo electrónico</th>
            <th>Nombre Instructor</th>
            <th>Codigo Ficha</th>
            <th>gestionado</th>
            <th>fecha gestión</th>
          </tr>
        </thead>

        <tbody>
          {!hasQuery && !loading && (
            <tr>
              <td colSpan={6} className="text-center text-muted">
                Escribe algo en el filtro para mostrar información.
              </td>
            </tr>
          )}

          {hasQuery &&
            filtered.map((r, idx) => {
              const gestion = r[keys.gestionado]
              const showCheck = isYes(gestion)

              return (
                <tr key={idx}>
                  <td>{dateOnly(r[keys.marca])}</td>
                  <td>{r[keys.correo] || ''}</td>
                  <td>{r[keys.nombre] || ''}</td>
                  <td>{r[keys.ficha] || ''}</td>

                  <td className="text-center">{showCheck ? '✅' : gestion || ''}</td>

                  <td>{dateOnly(r[keys.fechaGestion])}</td>
                </tr>
              )
            })}

          {hasQuery && !loading && filtered.length === 0 && (
            <tr>
              <td colSpan={6} className="text-center text-muted">
                No hay resultados para esa búsqueda.
              </td>
            </tr>
          )}
        </tbody>
      </Table>
    </Container>
  )
}
