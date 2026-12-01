import type { NativeModule } from "@sveltenative/swiftui/native";

/** Whether the person lets the app show notifications: `granted`, `denied`, `provisional` for quiet delivery to Notification Center, `ephemeral` for an App Clip, or `notDetermined` before the app asks. */
export type NotificationPermission =
  | "granted"
  | "denied"
  | "provisional"
  | "ephemeral"
  | "notDetermined";

/** A notification that arrived or that the person tapped. */
export type DeliveredNotification = {
  /** The notification's identifier: the `id` it was scheduled with, or the one APNs gave it. */
  id: string;
  title: string;
  subtitle: string;
  body: string;
  /** The `url` field of the payload. Tapping the notification opens it as a deep link. */
  url: string | null;
  /** The payload's fields other than `aps`, including `url`. */
  data: Record<string, unknown>;
};

/** A person's response to a notification. */
export type NotificationTap = {
  notification: DeliveredNotification;
  /** `default` when they tapped the notification, `dismiss` when they dismissed it, or the identifier of the action they chose. */
  action: string;
};

export type NotificationsModule = {
  /** Reads whether the app may show notifications, without asking. */
  permission(): Promise<NotificationPermission>;
  /** Asks the person to allow notifications, and resolves with whether they did. iOS asks only once; after that, it resolves with the earlier answer. `provisional` delivers quietly to Notification Center without asking. */
  requestPermission(options?: {
    alert?: boolean;
    sound?: boolean;
    badge?: boolean;
    provisional?: boolean;
  }): Promise<boolean>;
  /** Registers with APNs, and resolves with the device token as a hex string for your server. */
  registerForRemoteNotifications(): Promise<string>;
  /** Schedules a local notification `after` seconds from now, or right away, and resolves with its identifier. Tapping it opens `url` as a deep link, and `data` arrives with it. */
  schedule(notification: {
    id?: string;
    title: string;
    subtitle?: string;
    body?: string;
    url?: string;
    data?: Record<string, unknown>;
    after?: number;
  }): Promise<string>;
  /** Cancels a scheduled notification and removes it from Notification Center. */
  cancel(id: string): Promise<void>;
  /** Each notification that arrives while the app is open. */
  received(): AsyncIterable<DeliveredNotification>;
  /** Each tap on a notification. A tap that launches the app waits for the first reader. */
  tapped(): AsyncIterable<NotificationTap>;
};

/** The `notifications` module, which `SvelteNotifications.module` registers in Swift. */
export declare const notifications: NativeModule<"notifications">;

declare module "@sveltenative/swiftui/native" {
  interface NativeModules {
    notifications: NotificationsModule;
  }

  interface NativeErrors {
    notifications: { registrationFailed: undefined };
  }
}
