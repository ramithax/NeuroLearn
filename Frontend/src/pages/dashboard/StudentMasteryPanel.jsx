import React, { useEffect, useState } from 'react'
import { CalendarClock, Target } from 'lucide-react'
import { api } from '../../services/api.js'

export function StudentMasteryPanel() {
  const [items, setItems] = useState([])

  const [invites,setInvites]=useState([])
  const [error,setError]=useState('')
  useEffect(()=>{api.get('/papers/invitations').then(setInvites).catch(e=>setError(e.message))},[])
  async function accept(id){
    try{await api.post('/papers/invitations/'+id,{});setInvites(rows=>rows.filter(r=>r.id!==id))}
    catch(e){setError(e.message)}
  }
  useEffect(() => {
    api.listMastery().then(setItems).catch(e=>setError(e.message))
  }, [])

  if (!items.length && !invites.length && !error) return null

  return (
    <section className="rounded-3xl border border-indigo-500/20 bg-slate-900/70 p-6 shadow-xl sm:p-8">
      {error && <p role="alert">{error}</p>}
      {invites.map(i=><p key={i.id} className="mb-4">{i.full_name} invites you to share submissions for review. <button className="text-sky-300" onClick={()=>accept(i.id)}>Accept invitation</button></p>)}
      <div className="mb-5 flex items-center gap-2"><Target className="h-5 w-5 text-indigo-300" /><h2 className="text-lg font-semibold text-white">Learning mastery and revision</h2></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <article key={item.subject_id} className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
            <div className="flex items-center justify-between gap-3"><h3 className="font-medium text-slate-100">{item.subject_name}</h3><span className="text-sm font-semibold text-indigo-300">{Math.round(item.mastery_level * 100)}%</span></div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500" style={{ width: `${Math.min(100, Math.max(0, item.mastery_level * 100))}%` }} /></div>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><CalendarClock className="h-3.5 w-3.5" />Review {item.next_review_due ? new Date(item.next_review_due).toLocaleDateString() : 'scheduled after approval'}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
