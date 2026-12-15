import { UserPlus } from 'lucide-react';
import Avatar from './Avatar';

// Who is working on a task: their picture (or initials) and name, or a quiet
// "Unassigned". Tasks from the API carry assignee_name and assignee_avatar_url.
export default function AssigneeChip({ task, size = 24, showName = true, me }) {
  const name = task?.assignee_name;
  if (!task?.assignee || !name) {
    return (
      <span title="Nobody is on this yet" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text3)', whiteSpace: 'nowrap' }}>
        <span style={{ width: size, height: size, borderRadius: 8, border: '1.5px dashed var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <UserPlus size={Math.max(11, size * 0.5)} />
        </span>
        {showName && 'Unassigned'}
      </span>
    );
  }
  const isMe = me && String(task.assignee) === String(me);
  return (
    <span title={`${name} is working on this`} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0, whiteSpace: 'nowrap' }}>
      <Avatar user={{ full_name: name, avatar_url: task.assignee_avatar_url }} size={size} />
      {showName && (
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {isMe ? 'You' : name}
        </span>
      )}
    </span>
  );
}
