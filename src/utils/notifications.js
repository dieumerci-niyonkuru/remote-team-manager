import { CheckSquare, MessageSquare, AtSign, CalendarOff, Mail, FolderKanban, Bell, Smile, Zap, Timer, Gamepad2, UserCheck, BarChart3, ClipboardList, PhoneMissed } from 'lucide-react';

// One place that knows how each kind of notification looks and where it opens.
export const NOTIFICATION_KINDS = {
  task: { label: 'Task', Icon: CheckSquare },
  comment: { label: 'Comment', Icon: MessageSquare },
  mention: { label: 'Mention', Icon: AtSign },
  message: { label: 'Message', Icon: MessageSquare },
  reaction: { label: 'Reaction', Icon: Smile },
  time_off: { label: 'Time off', Icon: CalendarOff },
  time: { label: 'Time tracking', Icon: Timer },
  game: { label: 'Game Room', Icon: Gamepad2 },
  hiring: { label: 'Hiring', Icon: UserCheck },
  poll: { label: 'Polls', Icon: BarChart3 },
  survey: { label: 'Surveys', Icon: ClipboardList },
  call: { label: 'Call', Icon: PhoneMissed },
  invite: { label: 'Team', Icon: Mail },
  project: { label: 'Project', Icon: FolderKanban },
  system: { label: 'Automation', Icon: Zap },
};

export const kindOf = (category) => NOTIFICATION_KINDS[category] || { label: 'Update', Icon: Bell };

// Where clicking a notification should take you, or null if nowhere.
export function notificationHref(n) {
  let link = (n && n.deep_link) || '';
  // Older chat notifications pointed at /chat/<room>, which isn't a page.
  const oldChat = link.match(/^\/chat\/(\d+)\/?$/);
  if (oldChat) link = `/chat?channel=${oldChat[1]}`;
  return link.startsWith('/') ? link : null;
}

// "Dieu Merci assigned you "Fix login"" — the actor's name leads when known.
export function notificationText(n) {
  const verb = n?.verb || 'sent you an update';
  return n?.actor_name ? `${n.actor_name} ${verb}` : verb.charAt(0).toUpperCase() + verb.slice(1);
}

// Tell the bell (and anything else listening) that read/unread changed.
export const NOTIFICATIONS_CHANGED = 'rtm:notifications-changed';
export const announceNotificationsChanged = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
