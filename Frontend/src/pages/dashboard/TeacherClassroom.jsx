import React,{useEffect,useState} from 'react'
import {toast} from 'sonner'
import {api} from '../../services/api.js'

const blank = () => ({text:'', type:'mcq', choices:'', key:0, marks:1, rubric:''})
const field = 'block w-full rounded-lg border border-slate-700 bg-slate-950 p-2 mt-1'

export function TeacherClassroom({onSubjects}){
  const [subjects,setSubjects]=useState([])
  const [subject,setSubject]=useState('')
  const [materials,setMaterials]=useState([])
  const [selected,setSelected]=useState('')
  const [questions,setQuestions]=useState([blank()])
  const [busy,setBusy]=useState(false)
  useEffect(()=>{api.get('/subjects').then(rows=>{setSubjects(rows);setSubject(rows[0]?.id||'')}).catch(e=>toast.error(e.message))},[])
  useEffect(()=>{
    let active=true
    setMaterials([]);setSelected('')
    if(subject) api.get('/classroom/materials/'+subject).then(rows=>{if(active){setMaterials(rows);setSelected(rows[0]?.id||'')}}).catch(e=>{if(active)toast.error(e.message)})
    return ()=>{active=false}
  },[subject])
  function change(i,delta){setQuestions(current=>current.map((q,j)=>i===j?{...q,...delta}:q))}
  async function upload(e){
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    data.set('subject_id',subject)
    setBusy(true);toast.info('Extracting PDF pages…')
    try{
      const row=await api.post('/classroom/materials',data,{isFormData:true})
      setMaterials(m=>[...m,row]);setSelected(row.id);toast.success(`Saved ${row.chunk_count} source passages.`)
    }catch(err){toast.error(err.message)}finally{setBusy(false)}
  }
  async function assign(e){
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    setBusy(true)
    try{
      await api.post('/classroom/assign',{material_id:selected,title:data.get('title'),student_email:data.get('email'),questions:questions.map(q=>({
        text:q.text,marks:Number(q.marks),rubric:q.type==='written'?q.rubric:'',
        key:q.type==='mcq'?Number(q.key):null,options:q.type==='mcq'?q.choices.split('\n').map(x=>x.trim()).filter(Boolean):[]
      }))})
      toast.success('Assigned. The paper is in the student’s subject history.')
    }catch(err){toast.error(err.message)}finally{setBusy(false)}
  }
  return <section id="classroom" className="space-y-4 rounded-2xl border border-slate-700 p-6">
    <h2 className="text-lg font-semibold">Teaching materials and assessments</h2>
    <button className="text-sky-300" onClick={onSubjects}>Manage subjects</button>
    {subjects.length>0 && <fieldset disabled={busy} className="space-y-4">
      <label>Subject<select className={field} value={subject} onChange={e=>setSubject(e.target.value)}>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <form onSubmit={upload} className="space-y-2"><label>PDF resource<input className={field} required type="file" accept=".pdf" name="file"/></label>
        <label>OCR language<select name="medium" className={field}><option value="en">English</option><option value="si">Sinhala</option><option value="ta">Tamil</option></select></label>
        <button className="rounded bg-indigo-700 p-2">Upload and index</button></form>
      {materials.length>0 && <form onSubmit={assign} className="space-y-3"><label>Assessment source<select className={field} value={selected} onChange={e=>setSelected(e.target.value)}>{materials.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
        <label>Paper title<input name="title" required maxLength={200} className={field}/></label>
        <label>Linked student email<input name="email" type="email" required className={field}/></label>
        {questions.map((q,i)=><fieldset key={i} className="space-y-2 rounded border border-slate-800 p-3"><legend>Question {i+1}</legend>
          <input aria-label="Question text" required placeholder="Question" className={field} value={q.text} onChange={e=>change(i,{text:e.target.value})}/>
          <select aria-label="Question type" className={field} value={q.type} onChange={e=>change(i,{type:e.target.value})}><option value="mcq">Multiple choice</option><option value="written">Written answer</option></select>
          {q.type==='mcq'? <><label>Options, one per line<textarea required className={field} value={q.choices} onChange={e=>change(i,{choices:e.target.value})}/></label>
            <label>Correct option number<input type="number" required min="1" max={q.choices.split('\n').filter(x=>x.trim()).length||1} className={field} value={Number(q.key)+1} onChange={e=>change(i,{key:Number(e.target.value)-1})}/></label></>
          : <label>Marking rubric<textarea required className={field} value={q.rubric} onChange={e=>change(i,{rubric:e.target.value})}/></label>}
          <label>Marks<input required min="1" max="100" type="number" className={field} value={q.marks} onChange={e=>change(i,{marks:e.target.value})}/></label>
          {questions.length>1 && <button type="button" onClick={()=>setQuestions(questions.filter((_,j)=>i!==j))}>Remove question</button>}
        </fieldset>)}
        <button type="button" disabled={questions.length>=20} className="mr-4 text-sky-300" onClick={()=>setQuestions([...questions,blank()])}>Add question</button>
        <button className="rounded bg-indigo-700 p-2">Assign paper</button>
      </form>}
    </fieldset>}
  </section>
}

