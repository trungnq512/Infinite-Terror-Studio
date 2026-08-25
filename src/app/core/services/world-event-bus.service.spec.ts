import { TestBed } from '@angular/core/testing';
import { WorldEventBusService, WorldEvent } from './world-event-bus.service';

describe('WorldEventBusService', () => {
  let service: WorldEventBusService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [WorldEventBusService]
    });
    service = TestBed.inject(WorldEventBusService);
  });

  it('should be created and emit world events through signal and observable', () => {
    expect(service).toBeTruthy();

    let received: WorldEvent | null = null;
    service.events$.subscribe((event: WorldEvent) => {
      received = event;
    });

    service.emitGodSystemBroadcast({
      notificationId: 'notif_001',
      source: 'LORD_GOD_WATCH',
      title: 'CẢNH BÁO CHỦ THẦN',
      message: 'Vòng bảo hộ tân thủ đếm ngược 05:00',
      priority: 'URGENT'
    });

    expect(received).not.toBeNull();
    expect((received as any)?.type).toBe('EVENT_GOD_SYSTEM_BROADCAST');
    expect(service.lastEvent()?.type).toBe('EVENT_GOD_SYSTEM_BROADCAST');
  });
});
