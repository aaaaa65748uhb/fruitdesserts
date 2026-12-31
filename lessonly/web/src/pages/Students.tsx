import { UserPlus, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { count } from '../../../shared/text.ts';
import { fmtMin, fmtRelative, nowIn } from '../../../shared/time.ts';
import type { Student } from '../../../shared/types.ts';
import { useApi, useMe } from '../api.ts';
import { useSheets } from '../sheets.tsx';
import { Avatar, Button, Empty, Money, Ready, SearchInput, Select, Tag, useDebounced } from '../ui.tsx';

export default function Students() {
  const me = useMe();
  const { open } = useSheets();
  const today = nowIn(me.timezone).date;
  const [text, setText] = useState('');
  const [show, setShow] = useState<'active' | 'debt' | 'archived'>('active');
  const [subject, setSubject] = useState('');
  const q = useDebounced(text);
  const all = useApi<Student[]>('/api/students?show=all');
  const subjects = useMemo(() => [...new Set((all.data ?? []).map((s) => s.subject).filter(Boolean))].sort(), [all.data]);
  const u = new URLSearchParams({ show: show === 'debt' ? 'all' : show });
  if (show === 'debt') u.set('debt', '1');
  if (q.trim()) u.set('q', q.trim());
  if (subject) u.set('subject', subject);
  const list = useApi<Student[]>(`/api/students?${u}`, true);
  const filtered = !!(q || subject || show !== 'active');
  return (
    <>
      <div className="page-head"><h1>תלמידים</h1><Button kind="primary" icon={<UserPlus size={18} />} onClick={() => open({ k: 'student-form' })}>תלמיד חדש</Button></div>
      <div className="filters">
        <SearchInput value={text} onChange={setText} placeholder="שם, טלפון, אימייל או מקצוע" />
        <Select label="הצגה" value={show} onChange={setShow} options={[{ value: 'active', label: 'פעילים' }, { value: 'debt', label: 'עם חוב פתוח' }, { value: 'archived', label: 'בארכיון' }]} />
        {subjects.length > 1 && <Select label="מקצוע" value={subject} onChange={setSubject} options={[{ value: '', label: 'כל המקצועות' }, ...subjects.map((s) => ({ value: s, label: s }))]} />}
      </div>
      <Ready q={list} rows={7}>{(rows) => (rows.length ? (
        <div className="card table people">
          <div className="tr th"><span>תלמיד</span><span>השיעור הבא</span><span>שיעורים</span><span>מחיר</span><span>מצב חשבון</span></div>
          {rows.map((s) => (
            <Link key={s.id} className="tr" to={`/students/${s.id}`}>
              <span className="who"><Avatar name={s.name} /><span><b>{s.name}</b><small>{[s.subject, s.phone].filter(Boolean).join(' · ')}</small></span></span>
              <span data-label="השיעור הבא">{s.next_date ? <>{fmtRelative(s.next_date, today)}, {fmtMin(s.next_min!)}</> : <i>לא נקבע</i>}</span>
              <span data-label="שיעורים" className="num wide-only">{s.lessons_done}</span>
              <span data-label="מחיר" className="wide-only"><Money v={s.price} /></span>
              <span className="end">{s.debt > 0 ? <Tag tone="red">חוב <Money v={s.debt} /></Tag> : s.credit > 0 ? <Tag tone="green">זכות <Money v={s.credit} /></Tag> : <i>מאוזן</i>}</span>
            </Link>
          ))}
        </div>
      ) : filtered ? <Empty icon={<Users size={28} />} title="לא נמצאו תלמידים" action={<Button onClick={() => { setText(''); setSubject(''); setShow('active'); }}>ניקוי הסינון</Button>} />
        : <Empty icon={<Users size={28} />} title="עוד אין תלמידים" action={<Button kind="primary" icon={<UserPlus size={18} />} onClick={() => open({ k: 'student-form' })}>הוספת תלמיד</Button>}>לכל תלמיד נפתח תיק עם השיעורים, התשלומים ושיעורי הבית שלו.</Empty>)}</Ready>
      {list.data && list.data.length > 0 && <p className="hint">{count(list.data.length, 'תלמיד אחד', 'תלמידים')}</p>}
    </>
  );
}
