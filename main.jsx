import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwRYvw75VtESWZPsN8T5oaFbowg76Mw59BmEJ-cypE61IQyYfljKTOzyIOAnye0IXVNfw/exec'
const ADMIN_CODE = 'vvs2026'
const TOTAL_FIELDS = 100

function App() {
  const [reservations, setReservations] = useState([])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [field, setField] = useState('')
  const [message, setMessage] = useState('')
  const [adminCode, setAdminCode] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [view, setView] = useState('form')
  const [loading, setLoading] = useState(false)

  const numbers = useMemo(() => Array.from({ length: TOTAL_FIELDS }, (_, i) => i + 1), [])

  const soldByField = useMemo(() => {
    return reservations.reduce((acc, item) => {
      acc[Number(item.field)] = item
      return acc
    }, {})
  }, [reservations])

  const freeNumbers = numbers.filter((number) => !soldByField[number])

  useEffect(() => {
    loadReservations()
  }, [])

  async function callApi(payload) {
    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify(payload)
    })
    const data = await response.json()
    if (!data.success) throw new Error(data.message || 'Er ging iets mis.')
    return data
  }

  async function loadReservations() {
    setLoading(true)
    setMessage('')
    try {
      const data = await callApi({ action: 'list' })
      setReservations(data.reservations || [])
    } catch (error) {
      setMessage(error.message || 'Reserveringen konden niet worden geladen.')
    } finally {
      setLoading(false)
    }
  }

  async function reserveField() {
    setMessage('')
    if (!name.trim() || !phone.trim() || !field) {
      setMessage('Vul je naam, telefoonnummer en vaknummer in.')
      return
    }
    if (soldByField[Number(field)]) {
      setMessage('Dit vak is helaas al gekozen. Kies een ander vak.')
      return
    }
    const newReservation = {
      id: String(Date.now()),
      field: Number(field),
      name: name.trim(),
      phone: phone.trim(),
      paid: false,
      createdAt: new Date().toLocaleString('nl-NL')
    }
    setLoading(true)
    try {
      await callApi({ action: 'reserve', reservation: newReservation })
      await loadReservations()
      setName('')
      setPhone('')
      setField('')
      setMessage(`Vak ${newReservation.field} is gereserveerd.`)
    } catch (error) {
      setMessage(error.message || 'Reserveren is niet gelukt.')
    } finally {
      setLoading(false)
    }
  }

  async function deleteReservation(id) {
    setLoading(true)
    try {
      await callApi({ action: 'delete', id })
      await loadReservations()
    } catch (error) {
      setMessage(error.message || 'Verwijderen is niet gelukt.')
    } finally {
      setLoading(false)
    }
  }

  async function togglePaid(id) {
    const item = reservations.find((reservation) => reservation.id === id)
    if (!item) return
    setLoading(true)
    try {
      await callApi({ action: 'paid', id, paid: !item.paid })
      await loadReservations()
    } catch (error) {
      setMessage(error.message || 'Betaalstatus wijzigen is niet gelukt.')
    } finally {
      setLoading(false)
    }
  }

  function loginAdmin() {
    if (adminCode === ADMIN_CODE) {
      setIsAdmin(true)
      setAdminCode('')
      setView('admin')
    } else {
      setMessage('Onjuiste beheercode.')
    }
  }

  function exportCsv() {
    const header = 'Vak,Naam,Telefoon,Betaald,Aangemaakt\n'
    const rows = reservations.map((item) => `${item.field},${item.name},${item.phone},${item.paid ? 'Ja' : 'Nee'},${item.createdAt}`).join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'waar-schijt-de-koe-reserveringen.csv'
    link.click()
  }

  return (
    <div className="page">
      <main className="container">
        <section className="hero">
          <div>
            <h1>🐄 Waar schijt de koe?</h1>
            <p>Kies hieronder jouw vak. Een vak kan maar één keer gekozen worden.</p>
          </div>
          <div className="tabs">
            <button className={view === 'form' ? 'active' : ''} onClick={() => setView('form')}>Deelnemen</button>
            <button className={view !== 'form' ? 'active' : ''} onClick={() => setView(isAdmin ? 'admin' : 'login')}>Beheer</button>
          </div>
          <div className="stats">
            <span>🟩 Vrij: {freeNumbers.length}</span>
            <span>🟥 Gereserveerd: {reservations.length}</span>
            {loading && <span>Bezig...</span>}
          </div>
        </section>

        {message && <div className="message">{message}</div>}

        <section className="grid">
          {numbers.map((number) => {
            const sold = soldByField[number]
            return (
              <button key={number} onClick={() => !sold && setField(number)} className={`field ${sold ? 'sold' : ''} ${Number(field) === number ? 'selected' : ''}`}>
                <strong>{number}</strong>
                <small>{sold ? sold.name : 'Vrij'}</small>
              </button>
            )
          })}
        </section>

        {view === 'form' && (
          <section className="card">
            <h2>Deelnemen</h2>
            <div className="formgrid">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Naam" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Telefoonnummer" />
            </div>
            <select value={field} onChange={(e) => setField(e.target.value)}>
              <option value="">Kies een vak</option>
              {freeNumbers.map((number) => <option key={number} value={number}>Vak {number}</option>)}
            </select>
            <button className="primary" onClick={reserveField} disabled={loading}>Vak reserveren</button>
          </section>
        )}

        {view === 'login' && !isAdmin && (
          <section className="card">
            <h2>Beheer</h2>
            <p>Vul de beheercode in om reserveringen te bekijken en aan te passen.</p>
            <div className="loginrow">
              <input value={adminCode} onChange={(e) => setAdminCode(e.target.value)} placeholder="Beheercode" type="password" />
              <button className="primary" onClick={loginAdmin}>Inloggen</button>
            </div>
          </section>
        )}

        {isAdmin && view === 'admin' && (
          <section className="card">
            <div className="adminhead">
              <div>
                <h2>Beheerpagina</h2>
                <p>Totaal gereserveerd: {reservations.length} van {TOTAL_FIELDS}</p>
              </div>
              <div className="actions">
                <button onClick={loadReservations}>Vernieuwen</button>
                <button onClick={exportCsv}>Export</button>
              </div>
            </div>
            <div className="tablewrap">
              <table>
                <thead><tr><th>Vak</th><th>Naam</th><th>Telefoon</th><th>Betaald</th><th>Aangemaakt</th><th>Actie</th></tr></thead>
                <tbody>
                  {reservations.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.field}</strong></td>
                      <td>{item.name}</td>
                      <td>{item.phone}</td>
                      <td><button className={item.paid ? 'paid' : 'unpaid'} onClick={() => togglePaid(item.id)}>{item.paid ? 'Ja' : 'Nee'}</button></td>
                      <td>{item.createdAt}</td>
                      <td><button className="delete" onClick={() => deleteReservation(item.id)}>Verwijderen</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        <footer>VVS Oostwold • Waar schijt de koe 2026</footer>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
