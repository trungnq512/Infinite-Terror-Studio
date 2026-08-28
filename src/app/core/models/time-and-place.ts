export interface TimeAndPlaceModel {
  /**
   * Thời gian hiện tại thực tế theo bối cảnh phim (ví dụ: "20:00" hoặc "Ngày 1 - 20:00")
   */
  time: string;

  /**
   * Countdown thời gian của nhiệm vụ chính (dạng xx:xx:xx hoặc 03:45:00)
   */
  deadline?: string;

  /**
   * Vị trí/Địa điểm chính xác nơi người chơi (user) đang ở
   */
  place: string;
}

export class TimeAndPlaceUtil {
  public static extractTimeAndPlace(sceneContext: any, missions: any[] = []): TimeAndPlaceModel {
    const time = sceneContext?.timeLabel || sceneContext?.time || '20:00';
    const place = sceneContext?.locationLabel || sceneContext?.place || 'Bối cảnh Phim';

    let deadline = sceneContext?.deadline;
    if (!deadline && Array.isArray(missions)) {
      const mainMission = missions.find(m => m.isMainMission && m.status !== 'completed' && m.status !== 'failed');
      if (mainMission && mainMission.deadline) {
        deadline = mainMission.deadline;
      }
    }

    return {
      time,
      deadline: deadline || undefined,
      place
    };
  }
}
