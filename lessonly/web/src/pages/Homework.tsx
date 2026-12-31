import { BookOpenCheck, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { fmtRelative, nowIn } from '../../../shared/time.ts';
import type { Homework, Student } from '../../../shared/types.ts';
import { useApi, useMe, useSave } from '../api.ts';
import { useSheets } from '../sheets.tsx';
import { toast } from '../toast.tsx';
import { Avatar, Button, Choice, Empty, Full, HomeworkTag, Ready, SearchInput, Select, useDebounced } from '../ui.tsx';

type Filter = 'all' | 'pending' | 'overdue' | 'submitted' | 'reviewed';

export default function HomeworkPage() {
  const me = useMe();
  const { open } = useSheets();
  const [save, busy] = useSave();
  const [params, setParams] = useSearchParams();
  const filter = (['pending', 'overdue', 'submitted', 'reviewed'] as const).find((s) => s === params.get('status')) ?? 'all';
  const [text, setText] = useState('');
  const [student, setStudent] = useState('');
  const q = useDebounced(text);
  const today = nowIn(me.timezone).date;
  const { data: students = [] } = useApi<Student[]>('/api/students?show=all');
  const u = new URLSearchParams();
  if (filter === 'overdue') u.set('overdue', '1'); else if (filter !== 'all') u.set('status', filter);
  if (q.trim()) u.set('q', q.trim());
  if (student) u.set('student', student);
  const res = useApi<Homework[]>(`/api/homework?${u}`, true);
  const setFilter = (v: Filter) => setParams(v === 'all' ? {} : { status: v }, { replace: true });
  const submitted = async (h: Homework) => {
    if (await save('PATCH', `/api/homework/${h.id}`, { status: 'submitted' })) {
      toast(`סומן כהוגש: ${h.student_name}`, { action: { label: 'ביטול', run: () => void save('PATCH', `/api/homework/${h.id}`, { status: 'pending' }) } });
    }
  };
  return (
    <>
      <div className="page-head"><h1>שיעורי בית</h1><Button kind="primary" icon={<Plus size={18} />} onClick={() => open({ k: 'homework-form' })}>משימה חדשה</Button></div>
      <div className="filters">
        <SearchInput value={text} onChange={setText} placeholder="תלמיד, משימה או הערה" />
        <Select label="תלמיד" value={student} onChange={setStudent} options={[{ value: '', label: 'כל התלמידים' }, ...students.map((s) => ({ value: s.id, label: s.name }))]} />
      </div>
      <Choice label="סטטוס" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'הכול' }, { value: 'submitted', label: 'לבדיקה' }, { value: 'pending', label: 'ממתין' }, { value: 'overdue', label: 'באיחור' }, { value: 'reviewed', label: 'נבדק' }]} />
      <Ready q={res} rows={6}>{(list) => (list.length ? (
        <section className="card"><Full n={list.length} /><ul className="rows">{list.map((h) => (
          <li key={h.id}>
            <button className="row-main" onClick={() => open({ k: 'homework-form', id: h.id })}><Avatar name={h.student_name} />
              <span><b>{h.student_name}</b><small className="two-lines">{h.details}</small><small>{[h.due_on && h.status === 'pending' ? `להגשה: ${fmtRelative(h.due_on, today)}` : `ניתן: ${fmtRelative(h.given_on, today)}`, h.submitted_on && `הוגש: ${fmtRelative(h.submitted_on, today)}`, h.grade && `ציון: ${h.grade}`].filter(Boolean).join(' · ')}</small></span>
              <HomeworkTag h={h} /></button>
            {h.status === 'pending' && <Button small busy={busy} onClick={() => submitted(h)}>הוגש</Button>}
            {h.status === 'submitted' && <Button small kind="primary" onClick={() => open({ k: 'homework-form', id: h.id, review: true })}>בדיקה</Button>}
          </li>
        ))}</ul></section>
      ) : filter !== 'all' || q || student ? <Empty icon={<BookOpenCheck size={28} />} title="אין משימות שמתאימות לסינון" action={<Button onClick={() => { setText(''); setStudent(''); setFilter('all'); }}>ניקוי הסינון</Button>} />
        : <Empty icon={<BookOpenCheck size={28} />} title="עוד אין שיעורי בית" action={<Button kind="primary" onClick={() => open({ k: 'homework-form' })}>משימה חדשה</Button>}>אפשר לתת שיעורי בית גם מתוך „סיום שיעור ותיעוד”.</Empty>)}</Ready>
    </>
  );
}
