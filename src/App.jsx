
import React, { useMemo, useState, useEffect } from "react";

// Simple, dependency‑free prototype (React + Tailwind).
// What you can try right away:
// - Add/editar pacientes, asignarlos a un box, liberar box, marcar prioridad.
// - Ver colas por triage (ESI/NTS), ocupación de boxes y estado del equipo clínico.
// - Simular eventos de congestión ("Taco") y ver indicadores en tiempo real.
// - Esto es un prototipo: no persiste datos y es deliberadamente simple.

// ---------- Tipos ----------
const TRIAGE = [
  { key: "rojo", label: "Rojo (crítico)", slaMin: 0 },
  { key: "naranja", label: "Naranja (emergente)", slaMin: 10 },
  { key: "amarillo", label: "Amarillo (urgente)", slaMin: 30 },
  { key: "verde", label: "Verde (menor)", slaMin: 60 },
  { key: "azul", label: "Azul (no urgente)", slaMin: 120 },
];

function nowISO() { return new Date().toISOString(); }

function minsSince(ts) {
  return Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
}

const initialBoxes = Array.from({ length: 8 }).map((_, i) => ({
  id: i + 1,
  name: `Box ${i + 1}`,
  occupied: false,
  patientId: null,
  since: null,
}));

const initialStaff = [
  { id: "m1", name: "Dra. Gómez", role: "Médico", status: "Disponible" },
  { id: "e1", name: "Enf. Rojas", role: "Enfermera", status: "En box" },
  { id: "t1", name: "TENS Díaz", role: "TENS", status: "Disponible" },
];

const initialPatients = [
  { id: "p1", name: "Juan Pérez", triage: "naranja", arrival: nowISO(), notes: "Dolor torácico" },
  { id: "p2", name: "María Soto", triage: "amarillo", arrival: nowISO(), notes: "Fx probable muñeca" },
  { id: "p3", name: "Carlos Ruiz", triage: "rojo", arrival: nowISO(), notes: "Politrauma" },
  { id: "p4", name: "Ana López", triage: "verde", arrival: nowISO(), notes: "Cefalea" },
];

export default function ERBoxesPrototype() {
  const [boxes, setBoxes] = useState(initialBoxes);
  const [staff, setStaff] = useState(initialStaff);
  const [patients, setPatients] = useState(initialPatients);
  const [filterTriage, setFilterTriage] = useState("all");
  const [tab, setTab] = useState("dashboard");
  const [newPatient, setNewPatient] = useState({ name: "", triage: "amarillo", notes: "" });

  // KPI simples
  const kpis = useMemo(() => {
    const waiting = patients.filter(p => !boxes.some(b => b.patientId === p.id));
    const occupancy = boxes.filter(b => b.occupied).length / boxes.length;
    const avgWait = waiting.length
      ? Math.round(waiting.reduce((acc, p) => acc + minsSince(p.arrival), 0) / waiting.length)
      : 0;
    const critInQueue = waiting.filter(p => p.triage === "rojo" || p.triage === "naranja").length;
    return { waiting: waiting.length, occupancy, avgWait, critInQueue };
  }, [boxes, patients]);

  // Simulador de congestión: incrementa tiempos y crea alertas visuales
  const congestedBoxes = useMemo(() => boxes.filter(b => b.occupied && b.since && minsSince(b.since) > 45).map(b => b.id), [boxes]);
  const slaBreaches = useMemo(() => {
    const waiting = patients.filter(p => !boxes.some(b => b.patientId === p.id));
    return waiting.filter(w => minsSince(w.arrival) > (TRIAGE.find(t => t.key === w.triage)?.slaMin ?? 999)).map(w => w.id);
  }, [patients, boxes]);

  // Auto‑refresco para KPI/tiempos
  useEffect(() => {
    const t = setInterval(() => {
      // Forzamos render para refrescar minsSince
      setStaff(s => [...s]);
    }, 60000);
    return () => clearInterval(t);
  }, []);

  function assignPatientToBox(patientId, boxId) {
    setBoxes(prev => prev.map(b => b.id === boxId ? { ...b, occupied: true, patientId, since: nowISO() } : b));
  }

  function freeBox(boxId) {
    setBoxes(prev => prev.map(b => b.id === boxId ? { ...b, occupied: false, patientId: null, since: null } : b));
  }

  function addPatient(e) {
    e.preventDefault();
    if (!newPatient.name.trim()) return;
    const id = `p${Math.random().toString(36).slice(2, 7)}`;
    setPatients(prev => [...prev, { id, name: newPatient.name.trim(), triage: newPatient.triage, arrival: nowISO(), notes: newPatient.notes }]);
    setNewPatient({ name: "", triage: "amarillo", notes: "" });
  }

  const queue = useMemo(() => {
    let q = patients.filter(p => !boxes.some(b => b.patientId === p.id));
    if (filterTriage !== "all") q = q.filter(p => p.triage === filterTriage);
    // Orden: rojo, naranja, amarillo, verde, azul, luego por llegada
    const order = { rojo: 0, naranja: 1, amarillo: 2, verde: 3, azul: 4 };
    return [...q].sort((a, b) => (order[a.triage] - order[b.triage]) || (new Date(a.arrival) - new Date(b.arrival)));
  }, [patients, boxes, filterTriage]);

  function triageBadge(t) {
    const map = {
      rojo: "bg-red-600/15 text-red-600 border-red-600/30",
      naranja: "bg-orange-600/15 text-orange-600 border-orange-600/30",
      amarillo: "bg-yellow-500/20 text-yellow-700 border-yellow-600/30",
      verde: "bg-green-600/15 text-green-600 border-green-600/30",
      azul: "bg-blue-600/15 text-blue-600 border-blue-600/30",
    };
    return `inline-flex items-center px-2 py-0.5 rounded-full text-xs border ${map[t] || "bg-slate-200 text-slate-700"}`;
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold">Gestión Inteligente – Urgencias</h1>
        <p className="text-sm text-slate-500">Prototipo interactivo: boxes, cola de pacientes y equipo clínico.</p>
      </header>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        {[
          { id: "dashboard", label: "Dashboard" },
          { id: "boxes", label: "Boxes" },
          { id: "queue", label: "Cola" },
          { id: "staff", label: "Equipo" },
          { id: "admin", label: "Admin (demo)" },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-xl text-sm border ${tab === t.id ? "bg-slate-900 text-white" : "bg-white hover:bg-slate-50"}`}
          >{t.label}</button>
        ))}
      </div>

      {tab === "dashboard" && (
        <div className="grid md:grid-cols-3 gap-4">
          {/* KPIs */}
          <div className="p-4 rounded-2xl border bg-white shadow-sm">
            <div className="text-xs text-slate-500">Pacientes en espera</div>
            <div className="text-3xl font-semibold">{kpis.waiting}</div>
          </div>
          <div className="p-4 rounded-2xl border bg-white shadow-sm">
            <div className="text-xs text-slate-500">Ocupación boxes</div>
            <div className="text-3xl font-semibold">{Math.round(kpis.occupancy * 100)}%</div>
          </div>
          <div className="p-4 rounded-2xl border bg-white shadow-sm">
            <div className="text-xs text-slate-500">Espera promedio</div>
            <div className="text-3xl font-semibold">{kpis.avgWait} min</div>
          </div>

          {/* Alerta SLA */}
          <div className={`md:col-span-3 p-4 rounded-2xl border ${slaBreaches.length ? "bg-red-50 border-red-200" : "bg-green-50 border-green-200"}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">SLA triage</p>
                <p className="text-sm text-slate-600">{slaBreaches.length ? `Pacientes fuera de SLA: ${slaBreaches.length}` : "Todo dentro de SLA"}</p>
              </div>
              {slaBreaches.length > 0 && (
                <button onClick={() => setTab("queue")} className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-sm">Ver cola</button>
              )}
            </div>
          </div>

          {/* Mapa simple de boxes */}
          <div className="md:col-span-2 p-4 rounded-2xl border bg-white">
            <p className="font-medium mb-3">Mapa de boxes</p>
            <div className="grid grid-cols-4 gap-3">
              {boxes.map(b => (
                <div key={b.id} className={`rounded-xl p-3 border ${b.occupied ? (congestedBoxes.includes(b.id) ? "bg-red-50 border-red-300" : "bg-yellow-50 border-yellow-300") : "bg-green-50 border-green-300"}`}>
                  <div className="text-sm font-medium">{b.name}</div>
                  <div className="text-xs text-slate-600">{b.occupied ? `Ocupado • ${minsSince(b.since)} min` : "Libre"}</div>
                  <div className="mt-2 flex gap-2">
                    {b.occupied ? (
                      <button onClick={() => freeBox(b.id)} className="text-xs px-2 py-1 rounded-lg border bg-white hover:bg-slate-50">Liberar</button>
                    ) : (
                      <AssignDropdown patients={queue} onAssign={(pId) => assignPatientToBox(pId, b.id)} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cola por triage */}
          <div className="p-4 rounded-2xl border bg-white">
            <p className="font-medium mb-3">Cola de pacientes</p>
            <div className="flex gap-2 mb-3 flex-wrap">
              <select value={filterTriage} onChange={e => setFilterTriage(e.target.value)} className="px-3 py-1.5 rounded-lg border text-sm">
                <option value="all">Todos</option>
                {TRIAGE.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
            </div>
            <div className="space-y-2 max-h-72 overflow-auto pr-1">
              {queue.map(p => (
                <div key={p.id} className={`rounded-xl border p-3 ${slaBreaches.includes(p.id) ? "border-red-300 bg-red-50" : "bg-white"}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-sm">{p.name}</div>
                      <div className="text-xs text-slate-600">Espera: {minsSince(p.arrival)} min • {p.notes}</div>
                    </div>
                    <span className={triageBadge(p.triage)}>{TRIAGE.find(t => t.key === p.triage)?.label}</span>
                  </div>
                </div>
              ))}
              {!queue.length && <p className="text-sm text-slate-500">Sin pacientes en espera.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "boxes" && (
        <div className="grid md:grid-cols-4 gap-3">
          {boxes.map(b => (
            <div key={b.id} className={`rounded-2xl p-4 border ${b.occupied ? "bg-yellow-50 border-yellow-300" : "bg-white"}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="font-medium">{b.name}</div>
                <span className={`text-xs ${b.occupied ? "text-yellow-700" : "text-green-700"}`}>{b.occupied ? "Ocupado" : "Libre"}</span>
              </div>
              <div className="text-xs text-slate-600 mb-3">{b.occupied ? `Desde hace ${minsSince(b.since)} min` : "Disponible"}</div>
              <div className="flex gap-2">
                {b.occupied ? (
                  <button onClick={() => freeBox(b.id)} className="px-3 py-1.5 text-sm rounded-lg border bg-white hover:bg-slate-50">Liberar</button>
                ) : (
                  <AssignDropdown patients={queue} onAssign={(pId) => assignPatientToBox(pId, b.id)} />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "queue" && (
        <div className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2 p-4 rounded-2xl border bg-white">
            <div className="flex items-center justify-between mb-3">
              <p className="font-medium">Pacientes en espera</p>
              <select value={filterTriage} onChange={e => setFilterTriage(e.target.value)} className="px-3 py-1.5 rounded-lg border text-sm">
                <option value="all">Todos</option>
                {TRIAGE.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="py-2">Paciente</th>
                  <th>Prioridad</th>
                  <th>Espera</th>
                  <th>Notas</th>
                </tr>
              </thead>
              <tbody>
                {queue.map(p => (
                  <tr key={p.id} className={`border-t ${slaBreaches.includes(p.id) ? "bg-red-50" : ""}`}>
                    <td className="py-2">{p.name}</td>
                    <td><span className={triageBadge(p.triage)}>{TRIAGE.find(t => t.key === p.triage)?.label}</span></td>
                    <td>{minsSince(p.arrival)} min</td>
                    <td className="text-slate-600">{p.notes}</td>
                  </tr>
                ))}
                {!queue.length && (
                  <tr><td colSpan={4} className="py-4 text-center text-slate-500">Sin pacientes en espera.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="p-4 rounded-2xl border bg-white">
            <p className="font-medium mb-3">Agregar paciente</p>
            <form onSubmit={addPatient} className="space-y-3">
              <input value={newPatient.name} onChange={e => setNewPatient(v => ({ ...v, name: e.target.value }))} placeholder="Nombre" className="w-full px-3 py-2 rounded-lg border" />
              <select value={newPatient.triage} onChange={e => setNewPatient(v => ({ ...v, triage: e.target.value }))} className="w-full px-3 py-2 rounded-lg border">
                {TRIAGE.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
              <textarea value={newPatient.notes} onChange={e => setNewPatient(v => ({ ...v, notes: e.target.value }))} placeholder="Motivo" className="w-full px-3 py-2 rounded-lg border" />
              <button type="submit" className="w-full px-3 py-2 rounded-lg bg-slate-900 text-white">Añadir a la cola</button>
            </form>
          </div>
        </div>
      )}

      {tab === "staff" && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl border bg-white">
            <p className="font-medium mb-3">Equipo clínico</p>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="py-2">Nombre</th>
                  <th>Rol</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {staff.map(s => (
                  <tr key={s.id} className="border-t">
                    <td className="py-2">{s.name}</td>
                    <td>{s.role}</td>
                    <td>
                      <select value={s.status} onChange={e => setStaff(prev => prev.map(x => x.id === s.id ? { ...x, status: e.target.value } : x))} className="px-2 py-1 rounded-lg border text-xs">
                        <option>Disponible</option>
                        <option>En box</option>
                        <option>En traslado</option>
                        <option>En pausa</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-4 rounded-2xl border bg-white">
            <p className="font-medium mb-3">Simulador de tags (BLE/UWB) – demo</p>
            <p className="text-sm text-slate-600 mb-3">Haz clic para simular que un paciente con tag ingresa a un box libre.</p>
            <div className="flex flex-wrap gap-2">
              {patients.filter(p => !boxes.some(b => b.patientId === p.id)).slice(0, 6).map(p => (
                <button key={p.id} onClick={() => {
                  const free = boxes.find(b => !b.occupied);
                  if (free) assignPatientToBox(p.id, free.id);
                }} className="px-3 py-1.5 rounded-lg border text-sm bg-white hover:bg-slate-50">
                  Entrar {p.name}
                </button>
              ))}
              {!patients.filter(p => !boxes.some(b => b.patientId === p.id)).length && (
                <span className="text-sm text-slate-500">Sin pacientes en espera.</span>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "admin" && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl border bg-white">
            <p className="font-medium mb-3">Configuración (ejemplo)</p>
            <div className="space-y-3">
              {TRIAGE.map(t => (
                <div key={t.key} className="flex items-center justify-between">
                  <div className="text-sm">SLA {t.label}</div>
                  <div className="flex items-center gap-2">
                    <input type="number" defaultValue={t.slaMin} className="w-20 px-2 py-1 rounded-lg border text-sm" />
                    <span className="text-xs text-slate-500">min</span>
                  </div>
                </div>
              ))}
              <p className="text-xs text-slate-500">(No persiste, solo ilustrativo)</p>
            </div>
          </div>

          <div className="p-4 rounded-2xl border bg-white">
            <p className="font-medium mb-3">Exportar/Integrar (mock)</p>
            <ul className="list-disc list-inside text-sm text-slate-700 space-y-1">
              <li>FHIR (Patient, Encounter, Location) – REST</li>
              <li>HL7 v2 ADT (ingreso/alta) – cola de mensajes</li>
              <li>CSV ocupación histórica</li>
            </ul>
            <button className="mt-3 px-3 py-2 rounded-lg bg-slate-900 text-white text-sm">Exportar CSV (mock)</button>
          </div>
        </div>
      )}

      <footer className="mt-8 text-xs text-slate-500">
        Prototipo sin datos reales. Considere privacidad y Ley 19.628 (tratamiento de datos personales) en etapas posteriores.
      </footer>
    </div>
  );
}

function AssignDropdown({ patients, onAssign }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen(o => !o)} className="text-xs px-2 py-1 rounded-lg border bg-white hover:bg-slate-50">Asignar</button>
      {open && (
        <div className="absolute z-10 mt-1 w-56 max-h-60 overflow-auto bg-white border rounded-xl shadow">
          {patients.length ? patients.map(p => (
            <button key={p.id} onClick={() => { onAssign(p.id); setOpen(false); }} className="w-full text-left px-3 py-2 hover:bg-slate-50">
              <div className="flex items-center justify-between">
                <span className="text-sm">{p.name}</span>
                <span className={`ml-2 ${triageDot(p.triage)}`}></span>
              </div>
              <div className="text-xs text-slate-500">{TRIAGE.find(t => t.key === p.triage)?.label} • {minsSince(p.arrival)} min</div>
            </button>
          )) : (
            <div className="px-3 py-2 text-sm text-slate-500">No hay pacientes en cola</div>
          )}
        </div>
      )}
    </div>
  );
}

function triageDot(t) {
  const map = {
    rojo: "h-2.5 w-2.5 rounded-full bg-red-600",
    naranja: "h-2.5 w-2.5 rounded-full bg-orange-500",
    amarillo: "h-2.5 w-2.5 rounded-full bg-yellow-400",
    verde: "h-2.5 w-2.5 rounded-full bg-green-500",
    azul: "h-2.5 w-2.5 rounded-full bg-blue-500",
  };
  return map[t] || "h-2.5 w-2.5 rounded-full bg-slate-400";
}
