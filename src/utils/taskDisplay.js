import { format } from 'date-fns';
import { Circle, Loader2, Eye, CheckCircle2 } from 'lucide-react';

// How tasks look wherever they're listed (Deadlines, Calendar…), in the
// brand blues. The word always says what the colour means.

export const STATUS = {
  todo: { label: 'To do', color: '#90A4AE', Icon: Circle },
  in_progress: { label: 'In progress', color: '#1E88E5', Icon: Loader2 },
  review: { label: 'In review', color: '#42A5F5', Icon: Eye },
  done: { label: 'Done', color: '#0D47A1', Icon: CheckCircle2 },
};
export const STATUS_CYCLE = ['todo', 'in_progress', 'review', 'done'];
// Blue shades, darker = more pressing; the word says which.
export const PRIORITY = {
  urgent: { label: 'Urgent', color: '#0D47A1' },
  high: { label: 'High', color: '#1565C0' },
  medium: { label: 'Medium', color: '#1E88E5' },
  low: { label: 'Low', color: '#90A4AE' },
};
export const OVERDUE = '#D32F2F';

// A due date saved without a time comes back as midnight UTC. Treat that as
// "that day" everywhere, instead of shifting it by the viewer's time zone.
export function dueInfo(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  const dateOnly = d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
  const day = dateOnly ? new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return { day, key: format(day, 'yyyy-MM-dd'), time: dateOnly ? null : format(d, 'h:mm a') };
}

