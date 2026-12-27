// Tells the header bell to refetch after the Notifications page changes something.
export const NOTIFICATIONS_CHANGED = 'notifications-changed';

export function announceNotificationsChanged() {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
}
