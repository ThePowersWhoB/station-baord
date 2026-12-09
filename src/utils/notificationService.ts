import { GoogleCalendarEvent, CardItem, NotificationPreferences } from '../types';
import {
  playChime,
  playActiveEventChime,
  playAlertChime,
  playSuccessChime
} from './audioNotification';

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  browserEnabled: true,
  soundEnabled: true,
  soundVolume: 0.7,
  eventReminder15m: true,
  eventReminder5m: true,
  activeEventStart: true,
  expiringTasks: true,
  tasksInReview: true,
  taskDoneSuccess: true,
  webhookDispatch: false,
};

/**
 * Checks if HTML5 desktop notification API is supported
 */
export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/**
 * Gets current notification permission status ('default' | 'granted' | 'denied')
 */
export function getNotificationPermissionStatus(): NotificationPermission {
  if (!isNotificationSupported()) return 'denied';
  return Notification.permission;
}

/**
 * Requests desktop notification permissions
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!isNotificationSupported()) return false;
  try {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  } catch (err) {
    console.warn('Failed to request notification permission:', err);
    return false;
  }
}

/**
 * Sends a native desktop notification if permission is granted
 */
export function sendDesktopNotification(
  title: string,
  options?: { body?: string; icon?: string; tag?: string; onClick?: () => void }
): boolean {
  if (!isNotificationSupported()) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    const notif = new Notification(title, {
      body: options?.body,
      icon: options?.icon || '/favicon.ico',
      tag: options?.tag || 'station-hub-notification',
    });

    notif.onclick = () => {
      try {
        window.focus();
        if (options?.onClick) options.onClick();
      } catch {}
      notif.close();
    };

    // Auto close after 10 seconds
    setTimeout(() => {
      try {
        notif.close();
      } catch {}
    }, 10000);

    return true;
  } catch (err) {
    console.warn('Failed to dispatch desktop notification:', err);
    return false;
  }
}

/**
 * Plays the synthetic notification chime (volume scaled 0.0 - 1.0)
 */
export function playNotificationChime(volume: number = 0.7): void {
  playChime(volume * 0.25);
}

/**
 * Test sound notification with user preference volume
 */
export function testNotificationAudio(prefs?: Partial<NotificationPreferences>): void {
  const vol = (prefs?.soundVolume ?? 0.7) * 0.25;
  playChime(vol);
}

/**
 * 1. 15-minute or 5-minute Upcoming Event Reminder
 */
export function notifyUpcomingEvent(
  event: GoogleCalendarEvent,
  minutesAway: number,
  prefs: NotificationPreferences = DEFAULT_NOTIFICATION_PREFERENCES
): void {
  if (minutesAway >= 10 && !prefs.eventReminder15m) return;
  if (minutesAway < 10 && !prefs.eventReminder5m) return;

  if (prefs.soundEnabled) {
    playChime(prefs.soundVolume * 0.25);
  }

  if (prefs.browserEnabled) {
    const title = minutesAway >= 10
      ? `📅 In 15m: ${event.title}`
      : `⏳ Starting in 5m: ${event.title}`;
    const body = `${event.calendarStation || 'Station Routine'} • Starts at ${event.startTime}.\nPlanned mandate of the time!`;
    sendDesktopNotification(title, {
      body,
      tag: `event-${event.id}-${minutesAway >= 10 ? '15m' : '5m'}`
    });
  }
}

/**
 * 2. Active Event Start Announcement ("Planned mandate of the time")
 */
export function notifyActiveEventStart(
  event: GoogleCalendarEvent,
  prefs: NotificationPreferences = DEFAULT_NOTIFICATION_PREFERENCES
): void {
  if (!prefs.activeEventStart) return;

  if (prefs.soundEnabled) {
    playActiveEventChime(prefs.soundVolume * 0.25);
  }

  if (prefs.browserEnabled) {
    const title = `🎯 Active Now: ${event.title}`;
    const body = `${event.calendarStation || 'Station Routine'} (${event.startTime} - ${event.endTime}).\nExecute the planned mandate of the time!`;
    sendDesktopNotification(title, {
      body,
      tag: `event-active-${event.id}`
    });
  }
}

/**
 * 3. Soon-Expiring Task Card Alert (Needs End Date Re-adjustment)
 */
export function notifyExpiringTask(
  card: CardItem,
  prefs: NotificationPreferences = DEFAULT_NOTIFICATION_PREFERENCES
): void {
  if (!prefs.expiringTasks) return;

  if (prefs.soundEnabled) {
    playAlertChime(prefs.soundVolume * 0.25);
  }

  if (prefs.browserEnabled) {
    const title = `⚠️ Task Expiring Soon: ${card.id}`;
    const body = `"${card.title}" is due today (${card.due}).\nPlease review or re-adjust the end date!`;
    sendDesktopNotification(title, {
      body,
      tag: `task-expiring-${card.id}`
    });
  }
}

/**
 * 4. Task Under Review Alert (Needs User Approval to Move to Done)
 */
export function notifyTaskInReview(
  card: CardItem,
  prefs: NotificationPreferences = DEFAULT_NOTIFICATION_PREFERENCES
): void {
  if (!prefs.tasksInReview) return;

  if (prefs.soundEnabled) {
    playAlertChime(prefs.soundVolume * 0.25);
  }

  if (prefs.browserEnabled) {
    const title = `🔍 Review Required: ${card.id}`;
    const body = `"${card.title}" is currently under review.\nUser approval required to move this card to Done!`;
    sendDesktopNotification(title, {
      body,
      tag: `task-review-${card.id}`
    });
  }
}

/**
 * 5. Task Completed / Reached O&M Success Celebration
 */
export function notifyTaskCompleted(
  card: CardItem,
  reachedOM: boolean = false,
  prefs: NotificationPreferences = DEFAULT_NOTIFICATION_PREFERENCES
): void {
  if (!prefs.taskDoneSuccess) return;

  if (prefs.soundEnabled) {
    playSuccessChime(prefs.soundVolume * 0.25);
  }

  if (prefs.browserEnabled) {
    const title = reachedOM
      ? `🏆 Reached O&M: ${card.id}`
      : `🎉 Task Completed: ${card.id}`;
    const body = reachedOM
      ? `"${card.title}" has reached Operations & Maintenance status!`
      : `"${card.title}" moved to Done! Fantastic velocity.`;
    sendDesktopNotification(title, {
      body,
      tag: `task-done-${card.id}`
    });
  }
}

/**
 * Sends automation payload to a Zapier, n8n, or Make webhook URL
 */
export async function sendWebhookPayload(
  url: string,
  payload: any
): Promise<{ success: boolean; status?: number; error?: string }> {
  if (!url || !url.trim()) {
    return { success: false, error: 'No webhook URL provided.' };
  }

  try {
    const res = await fetch(url.trim(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      return { success: true, status: res.status };
    } else {
      return { success: false, status: res.status, error: `Webhook returned status ${res.status}: ${res.statusText}` };
    }
  } catch (err: any) {
    // Due to browser CORS policies, some external webhooks accept POST in no-cors mode
    try {
      await fetch(url.trim(), {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return { success: true, status: 200 };
    } catch (fallbackErr: any) {
      return { success: false, error: fallbackErr?.message || err?.message || 'Network request failed.' };
    }
  }
}

/**
 * Builds standard webhook payload for Zapier or n8n
 */
export function buildWebhookEventPayload(
  eventType: 'timeblock_reminder' | 'timeblock_sync' | 'task_completed' | 'test_ping',
  eventData: {
    event?: GoogleCalendarEvent;
    card?: CardItem;
    userEmail?: string;
    totalEventsCount?: number;
    notes?: string;
  }
) {
  return {
    source: 'Station Hub Ecomach',
    version: '2.0',
    eventType,
    timestamp: new Date().toISOString(),
    userEmail: eventData.userEmail || 'BongaKJ@gmail.com',
    event: eventData.event
      ? {
          id: eventData.event.id,
          title: eventData.event.title,
          station: eventData.event.calendarStation,
          startTime: eventData.event.startTime,
          endTime: eventData.event.endTime,
          recurrence: eventData.event.recurrenceLabel,
          description: eventData.event.description,
          notifications: eventData.event.notifications,
        }
      : null,
    card: eventData.card
      ? {
          id: eventData.card.id,
          title: eventData.card.title,
          station: eventData.card.station,
          status: eventData.card.status,
          bursts: eventData.card.bursts,
        }
      : null,
    totalEventsCount: eventData.totalEventsCount,
    notes: eventData.notes,
  };
}
