export const LESSON_STATUSES = ['scheduled', 'completed', 'no_show', 'cancelled'] as const;
export const HOMEWORK_STATUSES = ['pending', 'submitted', 'reviewed'] as const;
export const METHODS = ['cash', 'bit', 'paybox', 'transfer', 'card', 'other'] as const;

export type LessonStatus = (typeof LESSON_STATUSES)[number];
export type HomeworkStatus = (typeof HOMEWORK_STATUSES)[number];
export type Method = (typeof METHODS)[number];
/** none = nothing to charge (free, or cancelled without a charge). */
export type PayStatus = 'none' | 'unpaid' | 'partial' | 'paid';

/** All amounts are integers in agorot; all dates are YYYY-MM-DD; times are minutes from midnight. */
export interface Settings {
  default_price: number;
  default_duration: number;
  lesson_reminder_min: number | null;
  payment_reminder_days: number | null;
  homework_reminder: boolean;
  daily_reminder_min: number;
  payment_details: string;
}

export const DEFAULT_SETTINGS: Settings = {
  default_price: 15000,
  default_duration: 60,
  lesson_reminder_min: 30,
  payment_reminder_days: 3,
  homework_reminder: true,
  daily_reminder_min: 18 * 60,
  payment_details: '',
};

export interface Me {
  id: string; name: string; email: string; timezone: string; settings: Settings; vapid_public_key: string;
}

export interface Student {
  id: string; name: string; phone: string; email: string; subject: string;
  price: number; duration: number; notes: string; archived: boolean; created_at: string;
  debt: number; credit: number; next_date: string | null; next_min: number | null;
  last_date: string | null; lessons_done: number; homework_open: number; last_method: Method | null;
}

export interface Lesson {
  id: string; student_id: string; student_name: string; student_phone: string; subject: string;
  date: string; start_min: number; duration: number; price: number;
  status: LessonStatus; billable: boolean; status_reason: string;
  learned: string; topics: string; improve: string; notes: string; documented_at: string | null;
  series_id: string | null; charge: number; paid: number; pay_status: PayStatus; homework_count: number;
}

export interface Payment {
  id: string; student_id: string; student_name: string; lesson_id: string | null;
  lesson_date: string | null; lesson_min: number | null;
  amount: number; method: Method; paid_on: string; note: string; created_at: string;
}

export interface Homework {
  id: string; student_id: string; student_name: string; student_phone: string; lesson_id: string | null;
  lesson_date: string | null; details: string; given_on: string; due_on: string | null;
  status: HomeworkStatus; submitted_on: string | null; reviewed_on: string | null;
  grade: string; feedback: string; overdue: boolean;
}

export interface StudentNote { id: string; student_id: string; date: string; text: string }

export interface LessonDetail extends Lesson {
  payments: Payment[]; homework: Homework[]; series_following: number;
  /** What the student paid ahead and is not set aside for a particular lesson. */
  credit: number;
  last_method: Method | null; next_lesson_date: string | null;
}

export interface StudentDetail extends Student {
  lessons: Lesson[]; payments: Payment[]; homework: Homework[]; progress: StudentNote[];
}

export interface DebtRow {
  student_id: string; student_name: string; student_phone: string; debt: number; lessons: number; since: string;
}

export interface Dashboard {
  today: string; now_min: number; lessons_today: Lesson[]; next_lesson: Lesson | null; to_document: Lesson[];
  students_active: number; students_total: number; income_month: number; income_prev_month: number;
  payments_month: number; debt_total: number; debts: DebtRow[];
  homework_review: Homework[]; homework_overdue: number; lessons_week: number;
}

export interface MonthRow {
  month: number; received: number; value: number; completed: number; missed: number; students: number;
}

export interface Report {
  year: number; month: number | null; years: number[]; months: MonthRow[];
  totals: { received: number; value: number; completed: number; missed: number; students: number; hours_min: number; prev_received: number };
  methods: { method: Method; amount: number; count: number }[];
  students: { student_id: string; student_name: string; lessons: number; value: number; received: number }[];
  debts: DebtRow[]; debt_total: number; students_active: number;
}

export interface Notification {
  id: string; kind: 'lesson' | 'payment' | 'homework'; title: string; body: string;
  student_id: string | null; ref_id: string | null; created_at: string; read_at: string | null;
}

export interface SearchResult { students: Student[]; lessons: Lesson[]; payments: Payment[]; homework: Homework[] }
export interface Snapshot { id: string; kind: 'auto' | 'before_restore'; created_at: string; counts: Record<string, number> }

/** A list never brings more rows than this. The newest come first, and the screen says so when it is full. */
export const LIST_MAX = 1000;
