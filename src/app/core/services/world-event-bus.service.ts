import { Injectable, signal } from '@angular/core';
import { Subject, Observable } from 'rxjs';

export type WorldEventType =
  | 'EVENT_ACTION_VALIDATION_FAILED'
  | 'EVENT_ITEM_FRAGMENTED'
  | 'EVENT_STATUS_RESOLVED'
  | 'EVENT_BOSS_HELLMODE_TRIGGERED'
  | 'EVENT_GOD_SYSTEM_BROADCAST'
  | 'EVENT_STATE_UPDATED';

export interface WorldEvent<T = unknown> {
  type: WorldEventType;
  timestamp: string;
  source: string;
  payload: T;
}

export interface ActionValidationEventPayload {
  actionText: string;
  severity: 'VALID' | 'WARNING' | 'REJECTED' | 'FATAL';
  reason: string;
  userFacingMessage: string;
}

export interface GodSystemBroadcastPayload {
  notificationId: string;
  source: 'LORD_GOD_WATCH' | 'GOD_SYSTEM_GLOBAL';
  title: string;
  message: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
}

@Injectable({
  providedIn: 'root'
})
export class WorldEventBusService {
  private readonly eventSubject = new Subject<WorldEvent>();
  
  // Signal containing the last emitted event for reactive UI bindings
  public readonly lastEvent = signal<WorldEvent | null>(null);

  /**
   * Observable stream of all world events
   */
  public readonly events$: Observable<WorldEvent> = this.eventSubject.asObservable();

  /**
   * Publish a new world event to all subscribers
   */
  public emit<T = unknown>(type: WorldEventType, source: string, payload: T): void {
    const event: WorldEvent<T> = {
      type,
      timestamp: new Date().toISOString(),
      source,
      payload
    };
    this.lastEvent.set(event as WorldEvent);
    this.eventSubject.next(event as WorldEvent);
  }

  /**
   * Convenience trigger for Action Validation Failures
   */
  public emitValidationFailure(payload: ActionValidationEventPayload): void {
    this.emit('EVENT_ACTION_VALIDATION_FAILED', 'ValidationEngineService', payload);
  }

  /**
   * Convenience trigger for Lord God / Watch Broadcasts
   */
  public emitGodSystemBroadcast(payload: GodSystemBroadcastPayload): void {
    this.emit('EVENT_GOD_SYSTEM_BROADCAST', payload.source, payload);
  }
}
