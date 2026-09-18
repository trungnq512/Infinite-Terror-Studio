import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  TacticalMapData,
  TacticalMapSector,
  TacticalMapObject,
  TacticalMapHazard,
  TacticalMapExit,
  TacticalMapPerspective
} from '../models/tactical-map';
import { ProviderProfile } from '../../../types';

@Injectable({
  providedIn: 'root'
})
export class TacticalMapService {
  private http = inject(HttpClient);

  /**
   * Fetches an AI-generated tactical map based on real-time narrative context
   */
  public async fetchAIGeneratedMap(
    campaign: any,
    userPrompt?: string,
    profile?: ProviderProfile | null
  ): Promise<TacticalMapData> {
    const sceneContext = campaign?.sidebar?.sceneContext || {};
    const narratives = Array.isArray(campaign?.narratives) ? campaign.narratives : [];
    const missions = Array.isArray(campaign?.missions) ? campaign.missions : [];
    const activeMissionsText = missions
      .filter((m: any) => m.status === 'active')
      .map((m: any) => `${m.title}: ${m.goal}`)
      .join('; ');

    const recentNarrativesText = narratives
      .slice(-4)
      .map((n: any) => n.text || n.content || '')
      .join(' ');

    const payload = {
      providerId: profile?.providerId || 'google',
      modelId: profile?.modelId || 'gemini-3.8-flash',
      apiKey: profile?.apiKey,
      userPrompt: userPrompt || '',
      campaignContext: {
        worldTitle: campaign?.name || 'Vô Hạn Khủng Bố',
        facilityName: sceneContext.locationLabel || 'Cơ Sở Khảo Sát',
        locationLabel: sceneContext.locationLabel || 'Khu Vực Hiện Tại',
        locationDetail: sceneContext.locationDetail || '',
        timeLabel: sceneContext.timeLabel || '',
        characterName: campaign?.sidebar?.character?.name || 'Người chơi',
        statusSummary: campaign?.sidebar?.statusSummary?.bodyState?.label || 'Bình thường',
        recentNarrative: recentNarrativesText.slice(0, 1500),
        activeMissions: activeMissionsText || 'Sinh tồn',
      }
    };

    const res: any = await firstValueFrom(
      this.http.post('/api/generate-tactical-map', payload)
    );

    if (res && res.success && res.mapData) {
      return this.normalizeAITacticalMapData(res.mapData, campaign);
    }

    throw new Error(res?.error || 'Không nhận được dữ liệu bản đồ từ AI.');
  }

  /**
   * Validates and normalizes the AI model's response into a strictly conformant TacticalMapData
   */
  public normalizeAITacticalMapData(raw: any, campaign: any): TacticalMapData {
    const sceneContext = campaign?.sidebar?.sceneContext || {};
    const locLabel = String(sceneContext.locationLabel || raw.playerLocationName || raw.facilityName || '').trim();

    const worldTitle = String(raw.worldTitle || campaign?.name || '').trim();
    const facilityName = String(raw.facilityName || locLabel || '').trim();
    const currentFloor = String(raw.currentFloor || sceneContext.timeLabel || '').trim();
    const playerLocationName = String(raw.playerLocationName || locLabel || '').trim();
    const overviewSummary = String(raw.overviewSummary || '').trim();
    const securityLevel = String(raw.securityLevel || '').trim();
    const rawRating = String(raw.environmentalHazardRating || 'moderate').toLowerCase();
    const environmentalHazardRating: 'safe' | 'low' | 'moderate' | 'high' | 'extreme' | 'lethal' =
      ['safe', 'low', 'moderate', 'high', 'extreme', 'lethal'].includes(rawRating)
        ? (rawRating as any)
        : 'moderate';

    // Normalize sectors - if there is no scan or info, do NOT inject fallback sectors, pools, or defaults
    const rawSectors: any[] = Array.isArray(raw.sectors) ? raw.sectors : [];

    let hasCurrentLoc = false;
    const sectors: TacticalMapSector[] = rawSectors.map((s: any, idx: number) => {
      const id = String(s.id || `sec_${idx + 1}`);
      const isCur = Boolean(s.isCurrentLocation);
      if (isCur) hasCurrentLoc = true;

      // Safe rect bounding (canvas is 880x540)
      const rawRect = s.rect || {};
      const rx = typeof rawRect.x === 'number' ? Math.max(20, Math.min(680, rawRect.x)) : 40 + (idx % 3) * 260;
      const ry = typeof rawRect.y === 'number' ? Math.max(20, Math.min(380, rawRect.y)) : 40 + Math.floor(idx / 3) * 200;
      const rw = typeof rawRect.width === 'number' ? Math.max(120, Math.min(320, rawRect.width)) : 220;
      const rh = typeof rawRect.height === 'number' ? Math.max(90, Math.min(240, rawRect.height)) : 160;

      // Safe objects
      const rawObjs = Array.isArray(s.objects) ? s.objects : [];
      const objects: TacticalMapObject[] = rawObjs.map((o: any, oIdx: number) => ({
        id: String(o.id || `obj_${id}_${oIdx + 1}`),
        name: String(o.name || 'Vật thể trinh sát'),
        icon: String(o.icon || 'inventory_2'),
        category: o.category || 'loot',
        description: String(o.description || ''),
        status: o.status || 'interactive',
        actionPrompt: o.actionPrompt || `Tôi lại gần kiểm tra ${o.name || 'vật thể'}.`,
        coords: {
          x: Math.max(10, Math.min(90, typeof o.coords?.x === 'number' ? o.coords.x : 20 + (oIdx * 20) % 60)),
          y: Math.max(10, Math.min(90, typeof o.coords?.y === 'number' ? o.coords.y : 30 + (oIdx * 25) % 60)),
        }
      }));

      // Safe hazards
      const rawHazards = Array.isArray(s.hazards) ? s.hazards : [];
      const hazards: TacticalMapHazard[] = rawHazards.map((h: any, hIdx: number) => ({
        id: String(h.id || `haz_${id}_${hIdx + 1}`),
        name: String(h.name || 'Mối đe dọa tiềm tàng'),
        icon: String(h.icon || 'warning'),
        threatLevel: h.threatLevel || 'moderate',
        description: String(h.description || ''),
        hazardType: h.hazardType || 'bio',
        countermeasure: h.countermeasure || 'Cần thận trọng tiếp cận hoặc giữ cự ly an toàn',
        coords: {
          x: Math.max(10, Math.min(90, typeof h.coords?.x === 'number' ? h.coords.x : 50 + (hIdx * 20) % 40)),
          y: Math.max(10, Math.min(90, typeof h.coords?.y === 'number' ? h.coords.y : 50 + (hIdx * 20) % 40)),
        },
        radius: typeof h.radius === 'number' ? Math.max(16, Math.min(50, h.radius)) : 28,
      }));

      // Safe exits
      const rawExits = Array.isArray(s.exits) ? s.exits : [];
      const exits: TacticalMapExit[] = rawExits.map((e: any, eIdx: number) => ({
        id: String(e.id || `exit_${id}_${eIdx + 1}`),
        targetRoomId: String(e.targetRoomId || ''),
        targetRoomName: String(e.targetRoomName || 'Khu vực kế tiếp'),
        direction: e.direction || 'north',
        status: e.status || 'open',
        requiresKeyOrHack: Boolean(e.requiresKeyOrHack),
        description: String(e.description || '')
      }));

      return {
        id,
        name: String(s.name || `Khu Vực ${idx + 1}`),
        code: String(s.code || `SEC-0${idx + 1}`),
        floorLevel: String(s.floorLevel || currentFloor),
        type: s.type || 'corridor',
        description: String(s.description || ''),
        environmentNotes: String(s.environmentNotes || ''),
        securityStatus: s.securityStatus || 'normal',
        isCurrentLocation: isCur,
        rect: { x: rx, y: ry, width: rw, height: rh },
        hazards,
        objects,
        exits
      };
    });

    // Ensure at least one current location
    if (!hasCurrentLoc && sectors.length > 0) {
      sectors[0].isCurrentLocation = true;
    }

    const currentSector = sectors.find(s => s.isCurrentLocation) || sectors[0];
    const playerSectorId = currentSector.id;

    // Relative coords
    const relX = typeof raw.playerRelativeCoords?.x === 'number' ? Math.max(10, Math.min(90, raw.playerRelativeCoords.x)) : 50;
    const relY = typeof raw.playerRelativeCoords?.y === 'number' ? Math.max(10, Math.min(90, raw.playerRelativeCoords.y)) : 50;
    const playerRelativeCoords = { x: relX, y: relY };

    // Absolute canvas coordinates matching current room's rect
    const playerCoordinates = {
      x: Math.round(currentSector.rect.x + (currentSector.rect.width * relX) / 100),
      y: Math.round(currentSector.rect.y + (currentSector.rect.height * relY) / 100),
    };

    // Perspective
    const rawPersp = raw.perspective || {};
    const facingAngleDeg = typeof rawPersp.facingAngleDeg === 'number' ? (rawPersp.facingAngleDeg % 360) : 0;
    const perspective: TacticalMapPerspective = {
      facingDirection: rawPersp.facingDirection || 'N',
      facingAngleDeg,
      fieldOfViewDeg: typeof rawPersp.fieldOfViewDeg === 'number' ? rawPersp.fieldOfViewDeg : 78,
      viewDistance: typeof rawPersp.viewDistance === 'number' ? rawPersp.viewDistance : 95,
      currentActionTarget: rawPersp.currentActionTarget || 'Không gian phía trước',
      lightingCondition: rawPersp.lightingCondition || 'dim_emergency',
      bearingDescription: rawPersp.bearingDescription || `Hướng nhìn ${rawPersp.facingDirection || 'Bắc'} (${facingAngleDeg}°)`,
      compassHeading: rawPersp.compassHeading || `${String(facingAngleDeg).padStart(3, '0')}° ${rawPersp.facingDirection || 'N'}`
    };

    // Connections
    let rawConn = Array.isArray(raw.connections) ? raw.connections : [];
    let connections = rawConn.map((c: any) => ({
      fromId: String(c.fromId || ''),
      toId: String(c.toId || ''),
      type: c.type || 'corridor',
      isPassable: c.isPassable !== false,
      pathD: String(c.pathD || '')
    }));

    // Auto-generate corridor links if none provided or missing SVG path
    if (connections.length === 0 && sectors.length > 1) {
      for (let i = 0; i < sectors.length - 1; i++) {
        const s1 = sectors[i];
        const s2 = sectors[i + 1];
        const c1x = Math.round(s1.rect.x + s1.rect.width / 2);
        const c1y = Math.round(s1.rect.y + s1.rect.height / 2);
        const c2x = Math.round(s2.rect.x + s2.rect.width / 2);
        const c2y = Math.round(s2.rect.y + s2.rect.height / 2);
        connections.push({
          fromId: s1.id,
          toId: s2.id,
          type: 'corridor',
          isPassable: true,
          pathD: `M ${c1x} ${c1y} L ${c2x} ${c2y}`
        });
      }
    } else {
      // Ensure all connections have a valid pathD
      connections = connections.map(c => {
        if (!c.pathD || c.pathD.trim().length === 0) {
          const s1 = sectors.find(s => s.id === c.fromId);
          const s2 = sectors.find(s => s.id === c.toId);
          if (s1 && s2) {
            const c1x = Math.round(s1.rect.x + s1.rect.width / 2);
            const c1y = Math.round(s1.rect.y + s1.rect.height / 2);
            const c2x = Math.round(s2.rect.x + s2.rect.width / 2);
            const c2y = Math.round(s2.rect.y + s2.rect.height / 2);
            return { ...c, pathD: `M ${c1x} ${c1y} L ${c2x} ${c2y}` };
          }
        }
        return c;
      });
    }

    return {
      worldTitle,
      facilityName,
      currentFloor,
      playerLocationName,
      playerSectorId,
      playerCoordinates,
      playerRelativeCoords,
      perspective,
      overviewSummary,
      securityLevel,
      environmentalHazardRating,
      sectors,
      connections
    };
  }

  /**
   * Returns existing campaign tactical map data if present, or null if no scan/info exists.
   * Does NOT use hardcoded archetypes, constants, pools, or fallbacks.
   */
  public generateTacticalMap(campaign: any): TacticalMapData | null {
    if (campaign?.tacticalMap && Array.isArray(campaign.tacticalMap.sectors) && campaign.tacticalMap.sectors.length > 0) {
      return campaign.tacticalMap;
    }
    return null;
  }

  // --- ARCHETYPE: THE HIVE (Resident Evil Underground Facility) ---
  private buildTheHiveMap(
    locationLabel: string,
    locationDetail: string,
    timeLabel: string,
    narratives: any[],
    codex: any[],
    missions: any[]
  ): TacticalMapData {
    const isSubway = /tàu|subway|toa tàu|ga tàu|lối vào|platform/i.test(locationLabel + ' ' + locationDetail);
    const isLaser = /laser|hành lang|corridor|bẫy/i.test(locationLabel + ' ' + locationDetail);
    const isRedQueen = /nữ hoàng đỏ|red queen|máy chủ|server|phòng điều khiển/i.test(locationLabel + ' ' + locationDetail);
    const isLab = /lab|thí nghiệm|virus|b4|mẫu phẩm/i.test(locationLabel + ' ' + locationDetail);
    const isDining = /dining|nhà ăn|kho|cryo|đông lạnh/i.test(locationLabel + ' ' + locationDetail);
    const isVent = /thông gió|vent|hầm thoát|escape/i.test(locationLabel + ' ' + locationDetail);

    const activeSectorId: string = isLaser
      ? 'sector_laser'
      : isRedQueen
      ? 'sector_red_queen'
      : isLab
      ? 'sector_lab_b4'
      : isDining
      ? 'sector_dining_b'
      : isVent
      ? 'sector_vents'
      : 'sector_subway';

    const sectors: TacticalMapSector[] = [
      {
        id: 'sector_subway',
        name: 'Toa Tàu Ngầm & Ga Nhập Cảnh',
        code: 'SEC-A01',
        floorLevel: 'Tầng B1 (Độ sâu -200m)',
        type: 'hub',
        description: 'Ga đầu mối tàu điện ngầm ngầm kết nối từ Biệt thự Spencer xuống Tổ Ong The Hive. Tuyến đường sắt cao thế ngầm đã ngừng cấp điện một phần.',
        environmentNotes: 'Ánh đèn khẩn cấp màu vàng mờ, hơi nước rò rỉ từ đường ống hơi áp lực cao, không khí lạnh ẩm 14°C.',
        securityStatus: 'normal',
        isCurrentLocation: activeSectorId === 'sector_subway',
        rect: { x: 40, y: 40, width: 230, height: 140 },
        hazards: [
          {
            id: 'h_subway_rail',
            name: 'Đường ray cao thế hở mạch',
            icon: '⚡',
            threatLevel: 'moderate',
            description: 'Đường ray điện thế ngầm có dòng điện rò rỉ 750V do nước ngập nhẹ.',
            hazardType: 'environmental',
            countermeasure: 'Tuyệt đối không bước chân trần xuống vũng nước ngập cạnh thanh ray tiếp xúc.',
            coords: { x: 50, y: 86 },
            radius: 35
          }
        ],
        objects: [
          {
            id: 'obj_subway_train',
            name: 'Toa Tàu Điện Umbrella 07',
            icon: '🚆',
            category: 'fixture',
            description: 'Đoàn tàu bọc thép vận chuyển nhân sự Umbrella, thân tàu bám đầy bụi than.',
            status: 'operational',
            detailNote: 'Động cơ phụ trợ vẫn có thể khởi động nếu đóng cầu dao điện chính.',
            coords: { x: 48, y: 48 }
          },
          {
            id: 'obj_subway_door',
            name: 'Cửa Thép Toa Tàu Khẩn Cấp',
            icon: '🚪',
            category: 'door',
            description: 'Cửa trượt khí nén của toa tàu số hiệu Umbrella 07. Có thể mở bằng cần gạt thủ công.',
            status: 'interactive',
            actionPrompt: 'Kéo cần gạt xả áp suất khí nén để mở cửa',
            coords: { x: 18, y: 42 }
          },
          {
            id: 'obj_subway_power_switch',
            name: 'Cầu Dao Điện Lưới Tàu Ngầm',
            icon: '🔌',
            category: 'mechanism',
            description: 'Tủ cầu dao đóng mở dòng điện tiếp xúc ray ngầm.',
            status: 'interactive',
            actionPrompt: 'Gạt cầu dao để cấp điện cho toa tàu thoát hiểm',
            coords: { x: 82, y: 32 }
          },
          {
            id: 'obj_subway_locker',
            name: 'Hòm Đồ Cứu Hộ Ga Tàu',
            icon: '🧰',
            category: 'loot',
            description: 'Tủ thép dán tem chữ thập đỏ khẩn cấp của lực lượng an ninh Umbrella.',
            status: 'operational',
            actionPrompt: 'Mở tủ kiểm tra bình xịt cầm máu và đạn 9mm dự phòng',
            coords: { x: 80, y: 72 }
          },
          {
            id: 'obj_subway_bench',
            name: 'Băng Ghế Chờ & Vali Bỏ Rơi',
            icon: '🧳',
            category: 'loot',
            description: 'Băng ghế hành khách có chiếc vali da khóa số của một nhà nghiên cứu bỏ chạy.',
            status: 'interactive',
            actionPrompt: 'Cạy khóa vali tìm thẻ nhận dạng ID Card',
            coords: { x: 22, y: 78 }
          }
        ],
        exits: [
          {
            id: 'ex_subway_to_dining',
            targetRoomId: 'sector_dining_b',
            targetRoomName: 'Phòng Ăn B & Kho Đông Lạnh',
            direction: 'east',
            status: 'open',
            description: 'Cửa áp suất dẫn thẳng vào khu vực Phòng Ăn B qua hành lang khử khuẩn.'
          }
        ]
      },
      {
        id: 'sector_dining_b',
        name: 'Phòng Ăn B & Nhà Kho Đông Lạnh',
        code: 'SEC-B02',
        floorLevel: 'Tầng B2 (Độ sâu -350m)',
        type: 'danger_zone',
        description: 'Khu vực bếp ăn tập thể và kho đông lạnh chứa hàng trăm lồng ấp sinh học ngầm của dự án Licker/Tyrant.',
        environmentNotes: 'Nhiệt độ âm 5°C, sương mù lạnh bốc lên từ các van nitơ lỏng rò rỉ, mùi tanh nồng nặc.',
        securityStatus: 'alert',
        isCurrentLocation: activeSectorId === 'sector_dining_b',
        rect: { x: 310, y: 40, width: 250, height: 140 },
        hazards: [
          {
            id: 'h_dining_lickers',
            name: 'Kén Ấp Sinh Học Licker Đột Biến',
            icon: '⚠️',
            threatLevel: 'critical',
            description: 'Hàng loạt kén chứa Licker treo trên trần nhà. Khi hệ thống làm lạnh sụp đổ, chúng sẽ thức tỉnh.',
            hazardType: 'monster_nest',
            countermeasure: 'Không tạo ra tiếng động mạnh, tránh bắn súng bừa bãi đánh thức các kén trên trần.',
            coords: { x: 74, y: 36 },
            radius: 40
          },
          {
            id: 'h_dining_cold',
            name: 'Rò rỉ Nitơ Lỏng Cực Lạnh',
            icon: '❄️',
            threatLevel: 'high',
            description: 'Đường ống khí đông lạnh bị nứt, tạo thành các vũng khí âm 196°C.',
            hazardType: 'environmental',
            countermeasure: 'Di chuyển vòng qua các luồng khói trắng mù mịt.',
            coords: { x: 34, y: 75 },
            radius: 35
          }
        ],
        objects: [
          {
            id: 'obj_dining_console',
            name: 'Trạm Kiểm Soát Nhiệt Độ Nitơ',
            icon: '🖥️',
            category: 'terminal',
            description: 'Màn hình cảm ứng an ninh cho phép điều chỉnh áp suất làm mát của phòng chứa kén.',
            status: 'interactive',
            actionPrompt: 'Kích hoạt van xả khẩn cấp để làm chậm quá trình ấp nở',
            coords: { x: 20, y: 35 }
          },
          {
            id: 'obj_dining_table',
            name: 'Bàn Bếp Inox & Dụng Cụ Phẫu Thuật',
            icon: '🍽️',
            category: 'fixture',
            description: 'Bàn chế biến thức ăn bằng thép không gỉ bị đổ nghiêng, có dao rựa và khay nhôm dính máu.',
            status: 'operational',
            detailNote: 'Dùng làm vật chắn hỏa lực tầm thấp cực tốt.',
            coords: { x: 50, y: 55 }
          },
          {
            id: 'obj_dining_rations',
            name: 'Kho Quân Lương & Hộp Cứu Thương',
            icon: '🥫',
            category: 'medical',
            description: 'Thùng cấp dưỡng sinh tồn chiến thuật và băng gạc vô trùng.',
            status: 'operational',
            actionPrompt: 'Thu thập đồ ăn dinh dưỡng và vật tư y tế',
            coords: { x: 86, y: 75 }
          },
          {
            id: 'obj_dining_meat_hooks',
            name: 'Giá Treo Móc Mẫu Sinh Học',
            icon: '🥩',
            category: 'specimen',
            description: 'Hàng móc xích rỉ sét treo xác động vật thí nghiệm đông cứng.',
            status: 'damaged',
            coords: { x: 18, y: 65 }
          }
        ],
        exits: [
          {
            id: 'ex_dining_to_laser',
            targetRoomId: 'sector_laser',
            targetRoomName: 'Hành Lang Laser Tử Thần',
            direction: 'south',
            status: 'locked',
            requiresKeyOrHack: 'Mật mã hack hệ thống Nữ Hoàng Đỏ',
            description: 'Cửa kính cường lực chống đạn dẫn vào hành lang phòng thủ laser.'
          },
          {
            id: 'ex_dining_to_lab',
            targetRoomId: 'sector_lab_b4',
            targetRoomName: 'Khu Nghiên Cứu Virus B4',
            direction: 'east',
            status: 'open',
            description: 'Lối đi tắt qua thang nâng hàng xuống khu thí nghiệm vi sinh.'
          }
        ]
      },
      {
        id: 'sector_laser',
        name: 'Hành Lang Laser Tử Thần',
        code: 'SEC-D04',
        floorLevel: 'Tầng B3 (Tiền đồn Lõi Nữ Hoàng)',
        type: 'danger_zone',
        description: 'Hành lang hẹp bọc hợp kim chống phản xạ dài 15 mét được trang bị hệ thống cắt laser phân tử tự động.',
        environmentNotes: 'Tường gương phản chiếu hoàn hảo, ánh sáng trắng xanh lạnh buốt, mùi ozon nồng nặc khi tụ điện nạp.',
        securityStatus: 'lockdown',
        isCurrentLocation: activeSectorId === 'sector_laser',
        rect: { x: 310, y: 220, width: 250, height: 110 },
        hazards: [
          {
            id: 'h_laser_grid',
            name: 'Hệ Thống Lưới Cắt Laser Đa Hướng',
            icon: '⚡',
            threatLevel: 'critical',
            description: 'Chùm tia laser công suất 100kW quét liên tục dạng lưới mắt cáo. Có thể cắt đứt kim loại trong 0.01 giây.',
            hazardType: 'security_system',
            countermeasure: 'Sử dụng thiết bị vô hiệu hóa EMP hoặc ngắt chip điều khiển Nữ Hoàng Đỏ trước khi bước qua.',
            coords: { x: 50, y: 48 },
            radius: 45
          }
        ],
        objects: [
          {
            id: 'obj_laser_emitters',
            name: 'Dàn Đèn Chiếu Thấu Kính Laser',
            icon: '🔴',
            category: 'hazard_device',
            description: 'Hàng chục thấu kính sapphire tinh khiết gắn chìm vào vách tường đối xứng.',
            status: 'interactive',
            coords: { x: 18, y: 48 }
          },
          {
            id: 'obj_laser_breaker',
            name: 'Hộp Ngắt Mạch Nguồn Laser Dự Phòng',
            icon: '🔌',
            category: 'mechanism',
            description: 'Bảng điện cầu dao bảo dưỡng giấu sau tấm ốp trần hành lang.',
            status: 'interactive',
            actionPrompt: 'Chập mạch cầu chì để trì hoãn đợt quét laser tiếp theo',
            coords: { x: 38, y: 24 }
          },
          {
            id: 'obj_laser_soldier_corpse',
            name: 'Thi Thể Lính Đặc Nhiệm H.U.N.K',
            icon: '💀',
            category: 'loot',
            description: 'Thi thể đặc nhiệm Umbrella bị laser cắt đứt, cạnh tay còn giữ một khẩu MP5 và thẻ an ninh Level 3.',
            status: 'operational',
            actionPrompt: 'Nhặt súng tiểu liên MP5, 2 băng đạn và thẻ quẹt',
            coords: { x: 80, y: 64 }
          },
          {
            id: 'obj_laser_sensor',
            name: 'Cảm Biến Khúc Xạ Hồng Ngoại',
            icon: '👁️',
            category: 'terminal',
            description: 'Cảm biến chuyển động siêu nhạy kích hoạt đợt quét laser khi có vật thể tiến vào.',
            status: 'online',
            coords: { x: 86, y: 28 }
          }
        ],
        exits: [
          {
            id: 'ex_laser_to_rq',
            targetRoomId: 'sector_red_queen',
            targetRoomName: 'Phòng Máy Chủ Nữ Hoàng Đỏ',
            direction: 'south',
            status: 'locked',
            requiresKeyOrHack: 'Vô hiệu hóa lưới laser hoàn toàn',
            description: 'Cửa hầm hợp kim dẫn vào lõi trí tuệ nhân tạo Red Queen.'
          }
        ]
      },
      {
        id: 'sector_red_queen',
        name: 'Phòng Máy Chủ Nữ Hoàng Đỏ',
        code: 'SEC-CORE',
        floorLevel: 'Tầng B3 (Trung tâm Điều khiển Lõi)',
        type: 'command',
        description: 'Lõi siêu máy tính lượng tử của AI Nữ Hoàng Đỏ với màn hình holographic chiếu hình ảnh bé gái đầm đỏ.',
        environmentNotes: 'Tiếng quạt làm mát siêu thanh rù rù, ánh sáng đỏ holographic huyền ảo bao phủ cả căn phòng.',
        securityStatus: 'lockdown',
        isCurrentLocation: activeSectorId === 'sector_red_queen',
        rect: { x: 310, y: 370, width: 250, height: 140 },
        hazards: [
          {
            id: 'h_rq_emp_shock',
            name: 'Phòng Vệ Xung Điện Xâm Nhập',
            icon: '⚡',
            threatLevel: 'high',
            description: 'Hệ thống phóng điện cao áp bảo vệ bo mạch chủ chống can thiệp vật lý.',
            hazardType: 'security_system',
            countermeasure: 'Đeo găng tay cách điện và sử dụng chip EMP phá mã.',
            coords: { x: 50, y: 70 },
            radius: 35
          }
        ],
        objects: [
          {
            id: 'obj_rq_holo_projector',
            name: 'Máy Chiếu Hologram Nữ Hoàng Đỏ',
            icon: '👧',
            category: 'terminal',
            description: 'Lăng kính 3D chiếu hình chiếu AI Nữ Hoàng Đỏ cảnh báo: "Tất cả các người sẽ chết ở đây".',
            status: 'online',
            coords: { x: 50, y: 38 }
          },
          {
            id: 'obj_rq_main_console',
            name: 'Bàn Điều Khiển Lõi AI Red Queen',
            icon: '💻',
            category: 'terminal',
            description: 'Bàn phím quang học điều khiển toàn bộ hệ thống phong tỏa, camera và cửa ra vào của The Hive.',
            status: 'interactive',
            actionPrompt: 'Truy cập cơ sở dữ liệu để mở khóa toàn bộ cửa thoát hiểm và tắt laser',
            coords: { x: 50, y: 75 }
          },
          {
            id: 'obj_rq_servers_left',
            name: 'Dãy Tủ Rack Lượng Tử Phía Tây',
            icon: '🗄️',
            category: 'fixture',
            description: 'Các phiến máy chủ ngâm trong dầu tản nhiệt fluorine phát sáng lập lòe.',
            status: 'operational',
            coords: { x: 18, y: 45 }
          },
          {
            id: 'obj_rq_servers_right',
            name: 'Dãy Tủ Rack Lượng Tử Phía Đông',
            icon: '🗄️',
            category: 'fixture',
            description: 'Hệ thống lưu trữ các công thức đột biến di truyền của virus sinh học Umbrella.',
            status: 'operational',
            coords: { x: 82, y: 45 }
          },
          {
            id: 'obj_rq_chip_drive',
            name: 'Khe Cắm Ổ Chip Mạch Chủ',
            icon: '💾',
            category: 'key_item',
            description: 'Khe chứa ổ cứng lưu trữ mã nguồn và bản đồ nghiên cứu virus T-002.',
            status: 'operational',
            actionPrompt: 'Tháo ổ cứng Red Queen để đem về Không Gian Chủ Thần đổi điểm thưởng',
            coords: { x: 78, y: 75 }
          },
          {
            id: 'obj_rq_halon_valve',
            name: 'Van Xả Khí Dập Lửa Halon',
            icon: '🧯',
            category: 'mechanism',
            description: 'Van dập lửa áp lực cao có thể dùng làm vũ khí ngạt khí.',
            status: 'interactive',
            actionPrompt: 'Xả khí làm mù camera an ninh',
            coords: { x: 22, y: 75 }
          }
        ],
        exits: [
          {
            id: 'ex_rq_to_vent',
            targetRoomId: 'sector_vents',
            targetRoomName: 'Ống Thông Gió & Lối Thoát Khẩn Cấp',
            direction: 'west',
            status: 'open',
            description: 'Cửa thông gió bảo trì kích thước 1x1m dẫn vòng ra hầm thoát hiểm.'
          }
        ]
      },
      {
        id: 'sector_lab_b4',
        name: 'Khu Nghiên Cứu Virus B4',
        code: 'SEC-LAB04',
        floorLevel: 'Tầng B4 (Khu Sinh học Nguy hiểm Nhất)',
        type: 'lab',
        description: 'Phòng thí nghiệm cách ly sinh học cấp 4 nơi sản xuất virus T và thuốc giải Antivirus màu xanh lục.',
        environmentNotes: 'Kính vỡ vương vãi, dung dịch sinh học xanh lè chảy trên sàn, đèn cấp cứu đỏ chớp tắt.',
        securityStatus: 'breached',
        isCurrentLocation: activeSectorId === 'sector_lab_b4',
        rect: { x: 600, y: 40, width: 240, height: 190 },
        hazards: [
          {
            id: 'h_lab_virus_air',
            name: 'Nồng Độ Khí Dung T-Virus Đột Biến',
            icon: '☣️',
            threatLevel: 'critical',
            description: 'Khí quyển bị ô nhiễm hạt virus hoạt tính cao. Nhiễm độc nếu không đeo mặt nạ phòng độc quá 3 phút.',
            hazardType: 'bio',
            countermeasure: 'Đeo mặt nạ lọc khí hoặc tiêm ngay huyết thanh kháng thể Antivirus.',
            coords: { x: 58, y: 55 },
            radius: 45
          },
          {
            id: 'h_lab_zombie_corpses',
            name: 'Xác Các Nhà Khoa Học Đột Biến',
            icon: '🧟',
            threatLevel: 'high',
            description: 'Các xác chết mặc áo blouse trắng có thể bật dậy cắn xé bất cứ lúc nào.',
            hazardType: 'monster_nest',
            countermeasure: 'Bắn phá hủy phần đầu hoặc giữ khoảng cách tối thiểu 3 mét.',
            coords: { x: 30, y: 78 },
            radius: 35
          }
        ],
        objects: [
          {
            id: 'obj_antivirus_case',
            name: 'Vali Thép Chứa Ống Tiêm Antivirus',
            icon: '💉',
            category: 'key_item',
            description: 'Vali chuyên dụng chống va đập chứa 3 ống xoắn ốc T-Virus (xanh dương) và 3 ống Antivirus (xanh lá).',
            status: 'interactive',
            actionPrompt: 'Lấy Antivirus để cứu chữa đồng đội hoặc nộp cho Chủ Thần',
            coords: { x: 42, y: 35 }
          },
          {
            id: 'obj_lab_incubator',
            name: 'Lồng Kính Nuôi Cấy Mẫu Phẩm T-002',
            icon: '🧪',
            category: 'specimen',
            description: 'Cột trụ thủy tinh chứa dung dịch ối và mô tế bào đột biến tăng sinh.',
            status: 'damaged',
            coords: { x: 75, y: 35 }
          },
          {
            id: 'obj_lab_microscope',
            name: 'Kính Hiển Vi Điện Tử & Ghi Chép',
            icon: '🔬',
            category: 'loot',
            description: 'Bàn nghiên cứu chứa tài liệu ghi lại điểm yếu thính giác của quái vật Licker.',
            status: 'operational',
            actionPrompt: 'Đọc tài liệu để mở khóa Lore trong Từ điển Codex',
            coords: { x: 80, y: 65 }
          },
          {
            id: 'obj_lab_decon_shower',
            name: 'Trạm Tắm Khử Trùng Khẩn Cấp',
            icon: '🚿',
            category: 'medical',
            description: 'Vòi phun dung dịch trung hòa độc tố sinh học gắn trên vách kính.',
            status: 'operational',
            actionPrompt: 'Kéo cần gạt để gột rửa bùn đất và mầm bệnh',
            coords: { x: 18, y: 40 }
          },
          {
            id: 'obj_lab_hazmat_suit',
            name: 'Tủ Kính Đựng Bộ Đồ Bảo Hộ Hazmat',
            icon: '🥼',
            category: 'loot',
            description: 'Bộ đồ chống độc sinh hóa cấp 4 kèm mặt nạ dưỡng khí nguyên vẹn.',
            status: 'operational',
            actionPrompt: 'Đập kính lấy bộ đồ bảo hộ',
            coords: { x: 18, y: 75 }
          }
        ],
        exits: [
          {
            id: 'ex_lab_to_vents',
            targetRoomId: 'sector_vents',
            targetRoomName: 'Ống Thông Gió & Lối Thoát Khẩn Cấp',
            direction: 'south',
            status: 'open',
            description: 'Cửa sập kim loại trên trần nhà nối thẳng với trục thông gió.'
          }
        ]
      },
      {
        id: 'sector_vents',
        name: 'Ống Thông Gió & Hầm Thoát Hiểm',
        code: 'SEC-VENT',
        floorLevel: 'Trục Thông Gió Toàn Cơ Sở',
        type: 'escape',
        description: 'Mạng lưới đường ống kim loại chật hẹp chạy xuyên suốt giữa các tầng của The Hive. Lối thoát duy nhất khi các cửa chính bị niêm phong.',
        environmentNotes: 'Tối tăm, bụi bặm, tiếng gió rít qua cánh quạt hút khí và tiếng cào móng vuốt trên vách kim loại.',
        securityStatus: 'normal',
        isCurrentLocation: activeSectorId === 'sector_vents',
        rect: { x: 600, y: 280, width: 240, height: 230 },
        hazards: [
          {
            id: 'h_vent_fan',
            name: 'Cánh Quạt Hút Gió Công Nghiệp Khổng Lồ',
            icon: '⚙️',
            threatLevel: 'high',
            description: 'Cánh quạt thép xoay với vận tốc 1500 RPM, chắn ngang đường thoát.',
            hazardType: 'mechanical_trap',
            countermeasure: 'Bắn gãy chốt trục hoặc dùng thanh sắt kẹt vào khe bánh răng.',
            coords: { x: 50, y: 48 },
            radius: 40
          },
          {
            id: 'h_vent_live_wire',
            name: 'Dây Điện Cao Thế Rơi Đứt Đánh Lửa',
            icon: '⚡',
            threatLevel: 'moderate',
            description: 'Dây cáp 380V bị đứt văng liên tục tạo tia lửa điện sáng lóa trong bóng tối.',
            hazardType: 'environmental',
            countermeasure: 'Chờ nhịp ngắt tia lửa rồi bò nhanh qua gờ ống kim loại.',
            coords: { x: 78, y: 75 },
            radius: 30
          }
        ],
        objects: [
          {
            id: 'obj_vent_grate',
            name: 'Lưới Chắn Gió Tháo Rời',
            icon: '🪜',
            category: 'door',
            description: 'Khung lưới thép giữ bằng 4 đai ốc có thể vặn mở bằng tuốc-nơ-vít hoặc dao găm.',
            status: 'interactive',
            actionPrompt: 'Cạy nắp lưới để nhảy xuống toa tàu thoát hiểm',
            coords: { x: 26, y: 80 }
          },
          {
            id: 'obj_vent_toolbox',
            name: 'Hộp Dụng Cụ Thợ Bảo Trì',
            icon: '🔧',
            category: 'loot',
            description: 'Hộp đồ nghề chứa kìm cộng lực, mỏ lết và đèn pin quân sự cực sáng.',
            status: 'operational',
            actionPrompt: 'Lấy kìm cộng lực và đèn pin',
            coords: { x: 75, y: 35 }
          },
          {
            id: 'obj_vent_escape_ladder',
            name: 'Thang Leo Khẩn Cấp Lên Ga Tàu',
            icon: '🪜',
            category: 'mechanism',
            description: 'Bậc thang sắt gắn chặt vào vách bê tông nối ngược lên sân ga B1.',
            status: 'operational',
            coords: { x: 25, y: 35 }
          }
        ],
        exits: [
          {
            id: 'ex_vent_to_subway',
            targetRoomId: 'sector_subway',
            targetRoomName: 'Toa Tàu Ngầm & Ga Nhập Cảnh',
            direction: 'west',
            status: 'open',
            description: 'Thả người xuống thẳng nóc toa tàu điện ngầm.'
          }
        ]
      }
    ];

    const currentSector = sectors.find((s) => s.id === activeSectorId) || sectors[0];
    const playerRelativeCoords = { x: 50, y: 55 };
    const playerCoordinates = {
      x: currentSector.rect.x + (playerRelativeCoords.x / 100) * currentSector.rect.width,
      y: currentSector.rect.y + (playerRelativeCoords.y / 100) * currentSector.rect.height
    };

    // Determine realistic tactical perspective
    const perspective: TacticalMapPerspective = isLaser
      ? {
          facingDirection: 'S',
          facingAngleDeg: 180,
          fieldOfViewDeg: 75,
          viewDistance: 95,
          currentActionTarget: 'Lưới Tia Laser Phân Tử & Cửa Lõi Red Queen',
          lightingCondition: 'flickering',
          bearingDescription: '180° NAM · Đối diện Lưới Tia Laser Phân Tử',
          compassHeading: '180° S'
        }
      : isRedQueen
      ? {
          facingDirection: 'E',
          facingAngleDeg: 90,
          fieldOfViewDeg: 80,
          viewDistance: 110,
          currentActionTarget: 'Bàn Điều Khiển Lõi AI Red Queen & Khe Cắm Chip',
          lightingCondition: 'dim_emergency',
          bearingDescription: '090° ĐÔNG · Quan sát Bàn Điều Khiển Lõi AI',
          compassHeading: '090° E'
        }
      : isLab
      ? {
          facingDirection: 'N',
          facingAngleDeg: 0,
          fieldOfViewDeg: 75,
          viewDistance: 100,
          currentActionTarget: 'Vali Thép Chứa Ống Tiêm Antivirus & Bể Kén',
          lightingCondition: 'flickering',
          bearingDescription: '000° BẮC · Hướng về Bàn Cách Ly Virus B4',
          compassHeading: '000° N'
        }
      : isDining
      ? {
          facingDirection: 'SE',
          facingAngleDeg: 135,
          fieldOfViewDeg: 70,
          viewDistance: 90,
          currentActionTarget: 'Kén Ấp Sinh Học Licker & Kho Lạnh Nitơ',
          lightingCondition: 'dim_emergency',
          bearingDescription: '135° ĐÔNG NAM · Cảnh giới Kén Licker trên trần',
          compassHeading: '135° SE'
        }
      : {
          facingDirection: 'E',
          facingAngleDeg: 90,
          fieldOfViewDeg: 75,
          viewDistance: 100,
          currentActionTarget: 'Cửa Áp Suất Sang Phòng Ăn B & Đường Ray Ga',
          lightingCondition: 'dim_emergency',
          bearingDescription: '090° ĐÔNG · Nhìn về Hành lang Khử khuẩn',
          compassHeading: '090° E'
        };

    const connections = [
      { fromId: 'sector_subway', toId: 'sector_dining_b', type: 'corridor' as const, isPassable: true, pathD: 'M 270 110 L 310 110' },
      { fromId: 'sector_dining_b', toId: 'sector_laser', type: 'door' as const, isPassable: false, pathD: 'M 435 180 L 435 220' },
      { fromId: 'sector_laser', toId: 'sector_red_queen', type: 'door' as const, isPassable: false, pathD: 'M 435 330 L 435 370' },
      { fromId: 'sector_dining_b', toId: 'sector_lab_b4', type: 'corridor' as const, isPassable: true, pathD: 'M 560 110 L 600 110' },
      { fromId: 'sector_lab_b4', toId: 'sector_vents', type: 'vent' as const, isPassable: true, pathD: 'M 720 230 L 720 280' },
      { fromId: 'sector_red_queen', toId: 'sector_vents', type: 'vent' as const, isPassable: true, pathD: 'M 560 440 L 600 440' }
    ];

    return {
      worldTitle: 'Resident Evil (Thế Giới Tổ Ong The Hive)',
      facilityName: 'Cơ Sở Nghiên Cứu Ngầm The Hive - Umbrella Corp',
      currentFloor: currentSector.floorLevel,
      playerLocationName: currentSector.name,
      playerSectorId: currentSector.id,
      playerCoordinates,
      playerRelativeCoords,
      perspective,
      overviewSummary: `Bạn đang ở [${currentSector.name}] thuộc ${currentSector.floorLevel}. Toàn bộ cơ sở đang trong tình trạng ${
        currentSector.securityStatus === 'lockdown' ? 'PHONG TỎA KHẨN CẤP' : 'CẢNH BÁO ĐỎ'
      }. Lối thoát khả thi duy nhất là mở khóa toa tàu ngầm hoặc men theo trục thông gió.`,
      securityLevel: 'Cấp 4 (Bio-Hazard Code Red)',
      environmentalHazardRating: isLab || isLaser ? 'lethal' : isDining ? 'extreme' : 'high',
      sectors,
      connections
    };
  }

  // --- ARCHETYPE: SPENCER MANSION ---
  private buildSpencerMansionMap(
    locationLabel: string,
    locationDetail: string,
    timeLabel: string,
    narratives: any[],
    codex: any[],
    missions: any[]
  ): TacticalMapData {
    const isEast = /cánh đông|east|phòng tranh|hành lang đông/i.test(locationLabel + ' ' + locationDetail);
    const isDining = /phòng ăn|dining|bếp|bàn tiệc/i.test(locationLabel + ' ' + locationDetail);
    const isGarden = /vườn|nhà kính|greenhouse|plant/i.test(locationLabel + ' ' + locationDetail);
    const isCrypt = /hầm|mộ|crypt|thang máy ngầm|lab/i.test(locationLabel + ' ' + locationDetail);

    const activeSectorId = isEast
      ? 'mansion_east'
      : isDining
      ? 'mansion_dining'
      : isGarden
      ? 'mansion_greenhouse'
      : isCrypt
      ? 'mansion_crypt'
      : 'mansion_hall';

    const sectors: TacticalMapSector[] = [
      {
        id: 'mansion_hall',
        name: 'Đại Sảnh Chính Biệt Thự',
        code: 'MANSION-01',
        floorLevel: 'Tầng Trệt Biệt Thự',
        type: 'hub',
        description: 'Đại sảnh nguy nga với cầu thang đôi bằng gỗ sồi, đồng hồ quả lắc khổng lồ và bức tượng nữ thần cầm bình gốm.',
        environmentNotes: 'Ánh trăng chiếu qua cửa sổ kính màu, tiếng gió rít đập vào cửa chính bằng gỗ lim đã bị khóa chặt.',
        securityStatus: 'normal',
        isCurrentLocation: activeSectorId === 'mansion_hall',
        rect: { x: 310, y: 190, width: 250, height: 150 },
        hazards: [
          {
            id: 'h_mansion_door_dogs',
            name: 'Chó Săn Zombie Cerberus Bên Ngoài',
            icon: '🐕',
            threatLevel: 'high',
            description: 'Đàn chó Doberman nhiễm T-Virus rình rập ngoài sân vườn sẵn sàng phá cửa kính lao vào.',
            hazardType: 'monster_nest',
            countermeasure: 'Không mở cửa chính, tránh đứng sát cửa sổ lớn.',
            coords: { x: 50, y: 88 },
            radius: 35
          }
        ],
        objects: [
          {
            id: 'obj_mansion_clock',
            name: 'Đồng Hồ Quả Lắc Cổ Điển',
            icon: '🕰️',
            category: 'mechanism',
            description: 'Cơ quan bí mật ẩn sau mặt đồng hồ bằng đồng thau.',
            status: 'interactive',
            actionPrompt: 'Xoay bánh răng theo thứ tự Vàng - Bạc để lấy Chìa Khóa Khiên',
            coords: { x: 25, y: 35 }
          },
          {
            id: 'obj_typewriter',
            name: 'Máy Đánh Chữ & Ruy Băng Mực',
            icon: '⌨️',
            category: 'loot',
            description: 'Điểm ghi nhớ vị trí an toàn truyền thống và cuộn ruy băng mực.',
            status: 'operational',
            actionPrompt: 'Kiểm tra hộc bàn để lấy đạn súng lục',
            coords: { x: 80, y: 40 }
          },
          {
            id: 'obj_mansion_stairs',
            name: 'Cầu Thang Đôi Gỗ Sồi Lên Tầng 2',
            icon: '🪜',
            category: 'fixture',
            description: 'Cầu thang uốn cong dẫn lên ban công tầng 2 nơi có các phòng ngủ của khách.',
            status: 'operational',
            coords: { x: 50, y: 45 }
          },
          {
            id: 'obj_mansion_statue',
            name: 'Tượng Nữ Thần Cầm Bình Gốm',
            icon: '🗿',
            category: 'fixture',
            description: 'Bức tượng cẩm thạch trắng có khe nhét Bản đồ biệt thự.',
            status: 'interactive',
            actionPrompt: 'Kiểm tra bình gốm để lấy Bản đồ tầng 1',
            coords: { x: 50, y: 68 }
          }
        ],
        exits: [
          {
            id: 'ex_hall_to_dining',
            targetRoomId: 'mansion_dining',
            targetRoomName: 'Phòng Ăn Lớn & Lò Sưởi',
            direction: 'west',
            status: 'open',
            description: 'Cánh cửa đôi mở rộng dẫn vào phòng ăn.'
          },
          {
            id: 'ex_hall_to_east',
            targetRoomId: 'mansion_east',
            targetRoomName: 'Hành Lang Cánh Đông & Phòng Tranh',
            direction: 'east',
            status: 'locked',
            requiresKeyOrHack: 'Chìa Khóa Kiếm (Sword Key)',
            description: 'Cửa gỗ chạm khắc hình thanh kiếm phong tỏa cánh đông.'
          }
        ]
      },
      {
        id: 'mansion_dining',
        name: 'Phòng Ăn Lớn & Lò Sưởi',
        code: 'MANSION-02',
        floorLevel: 'Tầng Trệt - Cánh Tây',
        type: 'danger_zone',
        description: 'Bàn tiệc dài phủ khăn trắng ngả màu ố vàng, lò sưởi đá hoa cương bám muội than và vết máu tươi trên sàn đá.',
        environmentNotes: 'Mùi máu tanh nồng bốc lên từ góc phòng nơi một thây ma đang quỳ gối ăn xác người.',
        securityStatus: 'breached',
        isCurrentLocation: activeSectorId === 'mansion_dining',
        rect: { x: 40, y: 190, width: 230, height: 150 },
        hazards: [
          {
            id: 'h_dining_first_zombie',
            name: 'Zombie Ăn Xác Đầu Tiên (Kenneth Sullivan)',
            icon: '🧟',
            threatLevel: 'high',
            description: 'Zombie nguyên tác đang quay đầu lại với ánh mắt trắng dã và hàm răng dính máu.',
            hazardType: 'monster_nest',
            countermeasure: 'Nhắm bắn chuẩn xác vào đầu hoặc dùng dao găm đâm xuyên thái dương.',
            coords: { x: 74, y: 65 },
            radius: 35
          }
        ],
        objects: [
          {
            id: 'obj_kenneth_tape',
            name: 'Máy Quay Phim & Cuộn Băng Của Kenneth',
            icon: '📼',
            category: 'loot',
            description: 'Túi cứu thương của đặc nhiệm Kenneth bị cắn xé rơi cạnh lò sưởi.',
            status: 'operational',
            actionPrompt: 'Nhặt 2 băng đạn Beretta 9mm và cuộn phim tài liệu',
            coords: { x: 30, y: 72 }
          },
          {
            id: 'obj_dining_fireplace',
            name: 'Lò Sưởi Đá Hoa Cương & Huy Hiệu Gỗ',
            icon: '🔥',
            category: 'mechanism',
            description: 'Lò sưởi có gắn một Huy Hiệu Gỗ phía trên ống khói.',
            status: 'interactive',
            actionPrompt: 'Gỡ Huy Hiệu Gỗ để chuẩn bị giải đố',
            coords: { x: 50, y: 32 }
          },
          {
            id: 'obj_dining_table',
            name: 'Bàn Tiệc Gỗ Dài & Đĩa Bạc',
            icon: '🍷',
            category: 'fixture',
            description: 'Bàn ăn dài với chân đèn nến rỉ sáp và vết máu kéo lê trên mặt gỗ.',
            status: 'operational',
            coords: { x: 50, y: 55 }
          }
        ],
        exits: [
          {
            id: 'ex_dining_to_hall',
            targetRoomId: 'mansion_hall',
            targetRoomName: 'Đại Sảnh Chính Biệt Thự',
            direction: 'east',
            status: 'open',
            description: 'Quay trở lại Đại sảnh chính.'
          },
          {
            id: 'ex_dining_to_greenhouse',
            targetRoomId: 'mansion_greenhouse',
            targetRoomName: 'Nhà Kính & Vườn Bẫy Thực Vật',
            direction: 'north',
            status: 'open',
            description: 'Lối ra vườn sau qua cửa kính trượt.'
          }
        ]
      },
      {
        id: 'mansion_east',
        name: 'Hành Lang Cánh Đông & Phòng Tranh',
        code: 'MANSION-03',
        floorLevel: 'Tầng Trệt - Cánh Đông',
        type: 'corridor',
        description: 'Hành lang dài trải thảm đỏ treo các bức họa chân dung gia tộc Spencer và tủ trưng bày tiêu bản bướm đêm.',
        environmentNotes: 'Cửa sổ kính rung lắc theo từng đợt sấm chớp, bóng đen quạ đen bám ngoài bệ cửa sổ.',
        securityStatus: 'alert',
        isCurrentLocation: activeSectorId === 'mansion_east',
        rect: { x: 600, y: 190, width: 230, height: 150 },
        hazards: [
          {
            id: 'h_east_crows',
            name: 'Đàn Quạ Nhiễm Virus (Infected Crows)',
            icon: '🦅',
            threatLevel: 'moderate',
            description: 'Hàng chục con quạ đậu trên khung tranh, tấn công điên cuồng nếu nghe tiếng súng nổ.',
            hazardType: 'monster_nest',
            countermeasure: 'Đi rón rén, không nổ súng hoặc dùng đèn pin rọi thẳng vào mắt chúng.',
            coords: { x: 60, y: 35 },
            radius: 35
          }
        ],
        objects: [
          {
            id: 'obj_painting_puzzle',
            name: 'Bức Họa Nữ Thần & Bình Hoa Đá',
            icon: '🖼️',
            category: 'mechanism',
            description: 'Các nút bấm màu sắc theo thứ tự tuổi đời từ ấu thơ đến lúc qua đời.',
            status: 'interactive',
            actionPrompt: 'Nhấn các bức tranh theo thứ tự để nhả ra Mặt Nạ Không Miệng',
            coords: { x: 25, y: 45 }
          },
          {
            id: 'obj_green_herb_pot',
            name: 'Chậu Cây Thảo Dược Xanh (Green Herb)',
            icon: '🌿',
            category: 'medical',
            description: 'Hai nhánh thảo dược xanh tươi tốt giúp phục hồi sinh lực tức thì.',
            status: 'operational',
            actionPrompt: 'Thu hoạch Thảo Dược Xanh',
            coords: { x: 78, y: 75 }
          }
        ],
        exits: [
          {
            id: 'ex_east_to_hall',
            targetRoomId: 'mansion_hall',
            targetRoomName: 'Đại Sảnh Chính Biệt Thự',
            direction: 'west',
            status: 'open',
            description: 'Quay lại Đại sảnh.'
          },
          {
            id: 'ex_east_to_crypt',
            targetRoomId: 'mansion_crypt',
            targetRoomName: 'Hầm Ngầm Mộ Địa & Lối Thí Nghiệm',
            direction: 'south',
            status: 'locked',
            requiresKeyOrHack: 'Đặt đủ 4 Chiếc Mặt Nạ Đá',
            description: 'Cửa sập bằng đá nặng trịch dẫn xuống hầm mộ bên dưới.'
          }
        ]
      },
      {
        id: 'mansion_greenhouse',
        name: 'Nhà Kính & Vườn Bẫy Thực Vật',
        code: 'MANSION-04',
        floorLevel: 'Khu Nhà Kính Sau Vườn',
        type: 'danger_zone',
        description: 'Vườn cây khổng lồ bị rễ của Thực Vật Đột Biến Plant 42 xâm chiếm, dây leo gai góc phủ kín các lối đi.',
        environmentNotes: 'Khí ẩm nhiệt đới đặc quánh, phấn hoa phát sáng lơ lửng gây ảo giác nhẹ.',
        securityStatus: 'breached',
        isCurrentLocation: activeSectorId === 'mansion_greenhouse',
        rect: { x: 40, y: 30, width: 230, height: 130 },
        hazards: [
          {
            id: 'h_plant_vines',
            name: 'Dây Leo Bóp Nghẹt Của Plant 42',
            icon: '🌿',
            threatLevel: 'critical',
            description: 'Các dây leo gai góc rình rập từ trên giàn kính, sẵn sàng quấn cổ kéo người lên cao.',
            hazardType: 'bio',
            countermeasure: 'Sử dụng súng phóng lựu đạn cháy (Incendiary) hoặc pha chế thuốc diệt cỏ V-JOLT.',
            coords: { x: 50, y: 50 },
            radius: 40
          }
        ],
        objects: [
          {
            id: 'obj_chemical_station',
            name: 'Trạm Pha Chế Hóa Chất V-JOLT',
            icon: '🧪',
            category: 'key_item',
            description: 'Bình thủy tinh đong UMB No.3, NP-004 và Nước để pha dung dịch diệt thực vật.',
            status: 'interactive',
            actionPrompt: 'Pha chế thuốc V-JOLT để tiêu diệt rễ chính Plant 42',
            coords: { x: 80, y: 30 }
          },
          {
            id: 'obj_red_herb',
            name: 'Bụi Cây Thảo Dược Đỏ (Red Herb)',
            icon: '🌱',
            category: 'medical',
            description: 'Thảo dược đỏ quý hiếm, kết hợp với Thảo dược xanh để nhân 3 hiệu quả hồi máu.',
            status: 'operational',
            actionPrompt: 'Thu thập Thảo Dược Đỏ',
            coords: { x: 25, y: 70 }
          }
        ],
        exits: [
          {
            id: 'ex_greenhouse_to_dining',
            targetRoomId: 'mansion_dining',
            targetRoomName: 'Phòng Ăn Lớn & Lò Sưởi',
            direction: 'south',
            status: 'open',
            description: 'Lối quay lại phòng ăn.'
          }
        ]
      },
      {
        id: 'mansion_crypt',
        name: 'Hầm Ngầm Mộ Địa & Lối Thí Nghiệm',
        code: 'MANSION-05',
        floorLevel: 'Hầm Sâu - Tầng B1',
        type: 'escape',
        description: 'Mộ địa dưới lòng đất chứa quan tài đá của gia tộc Trevor, nối liền với thang máy xuống phòng thí nghiệm bí mật.',
        environmentNotes: 'Không khí ngột ngạt, tiếng xích sắt va đập trong bóng tối sâu thẳm của hầm mộ.',
        securityStatus: 'alert',
        isCurrentLocation: activeSectorId === 'mansion_crypt',
        rect: { x: 600, y: 380, width: 230, height: 130 },
        hazards: [
          {
            id: 'h_lisa_trevor',
            name: 'Thực Thể Bất Tử Lisa Trevor',
            icon: '⛓️',
            threatLevel: 'critical',
            description: 'Quái vật đeo mặt nạ da người bị xích sắt còng tay, miễn nhiễm với mọi loại đạn đạo thông thường.',
            hazardType: 'monster_nest',
            countermeasure: 'Không lãng phí đạn, đẩy các tảng đá phong ấn quan tài để mở lối thoát.',
            coords: { x: 50, y: 60 },
            radius: 40
          }
        ],
        objects: [
          {
            id: 'obj_stone_coffin',
            name: 'Quan Tài Đá Gia Tộc Trevor',
            icon: '🪦',
            category: 'key_item',
            description: 'Quan tài đá phong ấn lối xuống thang máy ngầm của phòng thí nghiệm Umbrella.',
            status: 'interactive',
            actionPrompt: 'Gạt tảng đá 4 góc để mở nắp quan tài tìm Huy Hiệu Gia Tộc',
            coords: { x: 80, y: 40 }
          },
          {
            id: 'obj_crypt_torch',
            name: 'Đuốc Dầu Cháy Bập Bùng',
            icon: '🕯️',
            category: 'fixture',
            description: 'Nguồn sáng hiếm hoi trên bức tường đá rêu phong.',
            status: 'operational',
            coords: { x: 20, y: 40 }
          }
        ],
        exits: [
          {
            id: 'ex_crypt_to_east',
            targetRoomId: 'mansion_east',
            targetRoomName: 'Hành Lang Cánh Đông & Phòng Tranh',
            direction: 'north',
            status: 'open',
            description: 'Cầu thang đá leo ngược lên cánh đông biệt thự.'
          }
        ]
      }
    ];

    const currentSector = sectors.find((s) => s.id === activeSectorId) || sectors[0];
    const playerRelativeCoords = { x: 50, y: 55 };
    const playerCoordinates = {
      x: currentSector.rect.x + (playerRelativeCoords.x / 100) * currentSector.rect.width,
      y: currentSector.rect.y + (playerRelativeCoords.y / 100) * currentSector.rect.height
    };

    const perspective: TacticalMapPerspective = isDining
      ? {
          facingDirection: 'NE',
          facingAngleDeg: 45,
          fieldOfViewDeg: 75,
          viewDistance: 95,
          currentActionTarget: 'Lò Sưởi & Xác Đặc Nhiệm Kenneth',
          lightingCondition: 'dim_emergency',
          bearingDescription: '045° ĐÔNG BẮC · Hướng về Lò sưởi và Xác Kenneth',
          compassHeading: '045° NE'
        }
      : isGarden
      ? {
          facingDirection: 'N',
          facingAngleDeg: 0,
          fieldOfViewDeg: 80,
          viewDistance: 100,
          currentActionTarget: 'Trạm Hóa Chất V-JOLT & Dây Leo Plant 42',
          lightingCondition: 'flickering',
          bearingDescription: '000° BẮC · Cảnh giác Rễ cây Plant 42 trên cao',
          compassHeading: '000° N'
        }
      : isCrypt
      ? {
          facingDirection: 'SE',
          facingAngleDeg: 135,
          fieldOfViewDeg: 70,
          viewDistance: 85,
          currentActionTarget: 'Quan Tài Đá & Lisa Trevor Trong Bóng Tối',
          lightingCondition: 'darkness',
          bearingDescription: '135° ĐÔNG NAM · Giám sát Chuyển động của Lisa Trevor',
          compassHeading: '135° SE'
        }
      : {
          facingDirection: 'N',
          facingAngleDeg: 0,
          fieldOfViewDeg: 75,
          viewDistance: 100,
          currentActionTarget: 'Cầu Thang Đôi Lên Tầng 2 & Đồng Hồ Cổ',
          lightingCondition: 'illuminated',
          bearingDescription: '000° BẮC · Nhìn thẳng Cầu Thang Gỗ Lên Lầu',
          compassHeading: '000° N'
        };

    const connections = [
      { fromId: 'mansion_dining', toId: 'mansion_hall', type: 'door' as const, isPassable: true, pathD: 'M 270 265 L 310 265' },
      { fromId: 'mansion_hall', toId: 'mansion_east', type: 'door' as const, isPassable: false, pathD: 'M 560 265 L 600 265' },
      { fromId: 'mansion_greenhouse', toId: 'mansion_dining', type: 'corridor' as const, isPassable: true, pathD: 'M 155 160 L 155 190' },
      { fromId: 'mansion_east', toId: 'mansion_crypt', type: 'door' as const, isPassable: false, pathD: 'M 715 340 L 715 380' }
    ];

    return {
      worldTitle: 'Resident Evil (Biệt Thự Spencer)',
      facilityName: 'Biệt Thự Vùng Dãy Núi Arklay - Spencer Estate',
      currentFloor: currentSector.floorLevel,
      playerLocationName: currentSector.name,
      playerSectorId: currentSector.id,
      playerCoordinates,
      playerRelativeCoords,
      perspective,
      overviewSummary: `Bạn đang ở [${currentSector.name}] trong Biệt thự Spencer. Mọi lối thoát ra sân vườn đều bị cản trở bởi sinh vật đột biến. Thu thập các huy hiệu và mở khóa hầm mộ để tìm đường sống sót.`,
      securityLevel: 'Nguy Hiểm Sinh Học Cực Cao',
      environmentalHazardRating: isGarden || isCrypt ? 'lethal' : 'high',
      sectors,
      connections
    };
  }

  // --- ARCHETYPE: MAIN GOD SPACE (Không Gian Chủ Thần) ---
  private buildMainGodSpaceMap(locationLabel: string, locationDetail: string, timeLabel: string): TacticalMapData {
    const isOrb = /quả cầu|trung tâm|light|quảng trường/i.test(locationLabel + ' ' + locationDetail);
    const isQuarters = /phòng riêng|phòng|quarters|nghỉ ngơi/i.test(locationLabel + ' ' + locationDetail);
    const isExchange = /trao đổi|sàn|chế tạo|cường hóa/i.test(locationLabel + ' ' + locationDetail);

    const activeSectorId = isQuarters ? 'god_quarters' : isExchange ? 'god_exchange' : 'god_plaza';

    const sectors: TacticalMapSector[] = [
      {
        id: 'god_plaza',
        name: 'Quảng Trường Đá Trắng & Quả Cầu Chủ Thần',
        code: 'GOD-PLAZA',
        floorLevel: 'Khu Vực Trung Tâm Không Gian Vô Hạn',
        type: 'hub',
        description: 'Mặt đất lát bằng những phiến đá trắng tinh khôi vô tận, phía trên lơ lửng Quả Cầu Phát Sáng khổng lồ của Chủ Thần phát ra nguồn năng lượng vô biên.',
        environmentNotes: 'Không khí trong lành tuyệt đối, trọng lực và nhiệt độ 22°C hoàn hảo, trị liệu toàn bộ vết thương khi đứng dưới ánh sáng.',
        securityStatus: 'normal',
        isCurrentLocation: activeSectorId === 'god_plaza',
        rect: { x: 280, y: 150, width: 300, height: 200 },
        hazards: [],
        objects: [
          {
            id: 'obj_god_orb',
            name: 'Quả Cầu Ánh Sáng Chủ Thần (Main God Orb)',
            icon: '✨',
            category: 'terminal',
            description: 'Tâm trí kết nối trực tiếp với Chủ Thần để tra cứu hàng vạn huyết thống, vũ khí khoa học viễn tưởng, công pháp tu chân và ma pháp.',
            status: 'operational',
            actionPrompt: 'Nhắm mắt liên kết ý thức để đổi thưởng, cường hóa và trị liệu toàn thân',
            coords: { x: 50, y: 45 }
          },
          {
            id: 'obj_god_healing_beam',
            name: 'Trụ Quang Phổ Phục Hồi Toàn Diện',
            icon: '🌟',
            category: 'medical',
            description: 'Cột sáng xanh lục tự động quét và phục hồi tứ chi, chữa lành tế bào với chi phí điểm thưởng tương ứng.',
            status: 'operational',
            actionPrompt: 'Hô lệnh "Chủ Thần, chữa trị toàn thân, điểm thưởng tự trừ"',
            coords: { x: 25, y: 70 }
          },
          {
            id: 'obj_god_exchange_pedestal',
            name: 'Bệ Đá Hoán Đổi & Vật Phẩm Chế Tạo',
            icon: '🔮',
            category: 'mechanism',
            description: 'Nơi đặt các nguyên liệu hiếm lấy từ thế giới phim để Chủ Thần định giá.',
            status: 'interactive',
            actionPrompt: 'Đặt vật phẩm để giám định giá trị điểm thưởng',
            coords: { x: 75, y: 70 }
          }
        ],
        exits: [
          {
            id: 'ex_plaza_to_quarters',
            targetRoomId: 'god_quarters',
            targetRoomName: 'Khu Phòng Riêng Của Luân Hồi Giả',
            direction: 'north',
            status: 'open',
            description: 'Các cánh cửa phòng riêng tự do tạo lập không gian theo ý muốn.'
          },
          {
            id: 'ex_plaza_to_exchange',
            targetRoomId: 'god_exchange',
            targetRoomName: 'Sàn Luyện Tập & Chế Tạo Thử Nghiệm',
            direction: 'east',
            status: 'open',
            description: 'Sân huấn luyện giả lập địa hình thế giới phim.'
          }
        ]
      },
      {
        id: 'god_quarters',
        name: 'Khu Phòng Riêng Của Luân Hồi Giả',
        code: 'GOD-ROOMS',
        floorLevel: 'Khu Cư Trú Cá Nhân',
        type: 'safe_room',
        description: 'Mỗi người chơi sở hữu một cánh cửa riêng. Bên trong là thế giới thu nhỏ tự do định hình: biệt thự, bãi biển, sàn bắn súng hay phòng thiền định.',
        environmentNotes: 'Vùng an toàn tuyệt đối, người ngoài không thể xâm nhập nếu chưa có sự đồng ý của chủ nhân.',
        securityStatus: 'normal',
        isCurrentLocation: activeSectorId === 'god_quarters',
        rect: { x: 280, y: 20, width: 300, height: 100 },
        hazards: [],
        objects: [
          {
            id: 'obj_room_door_handle',
            name: 'Nắm Cửa Không Gian Cá Nhân',
            icon: '🚪',
            category: 'door',
            description: 'Nắm cửa nhận diện sóng não sinh học của chủ nhân.',
            status: 'operational',
            actionPrompt: 'Mở cửa bước vào không gian tạo hình tùy ý',
            coords: { x: 50, y: 50 }
          },
          {
            id: 'obj_room_terminal',
            name: 'Bảng Điều Khiển Nội Thất Ảo',
            icon: '🎛️',
            category: 'terminal',
            description: 'Cấu hình trọng lực, nhiệt độ, âm thanh môi trường thư giãn.',
            status: 'operational',
            coords: { x: 80, y: 50 }
          }
        ],
        exits: [
          {
            id: 'ex_quarters_to_plaza',
            targetRoomId: 'god_plaza',
            targetRoomName: 'Quảng Trường Đá Trắng & Quả Cầu Chủ Thần',
            direction: 'south',
            status: 'open',
            description: 'Bước ra Quảng trường trung tâm.'
          }
        ]
      },
      {
        id: 'god_exchange',
        name: 'Sàn Luyện Tập & Chế Tạo Thử Nghiệm',
        code: 'GOD-ARENA',
        floorLevel: 'Khu Diễn Võ & Mô Phỏng',
        type: 'hub',
        description: 'Khu vực thử nghiệm vũ khí công nghệ cao, luyện tập bắn súng đạn thật không giới hạn và kiểm tra uy lực kỹ năng mới cường hóa.',
        environmentNotes: 'Tường hợp kim hấp thụ xung kích lực, bia bắn di động tự động tái tạo.',
        securityStatus: 'normal',
        isCurrentLocation: activeSectorId === 'god_exchange',
        rect: { x: 620, y: 150, width: 220, height: 200 },
        hazards: [],
        objects: [
          {
            id: 'obj_shooting_range',
            name: 'Trường Bắn Thử Nghiệm Tự Động',
            icon: '🎯',
            category: 'mechanism',
            description: 'Bia bắn bia ngắm kiểm tra độ giật, đạn đạo và sát thương súng ống.',
            status: 'operational',
            actionPrompt: 'Bắn thử vũ khí mới đổi từ Chủ Thần',
            coords: { x: 50, y: 40 }
          },
          {
            id: 'obj_craft_bench',
            name: 'Bàn Chế Tạo Đạn Dược & Phù Chú',
            icon: '🔨',
            category: 'fixture',
            description: 'Nơi mài giũa vũ khí cận chiến và khắc bùa chú ma thuật.',
            status: 'operational',
            coords: { x: 50, y: 75 }
          }
        ],
        exits: [
          {
            id: 'ex_exchange_to_plaza',
            targetRoomId: 'god_plaza',
            targetRoomName: 'Quảng Trường Đá Trắng & Quả Cầu Chủ Thần',
            direction: 'west',
            status: 'open',
            description: 'Quay lại Quảng trường Chủ Thần.'
          }
        ]
      }
    ];

    const currentSector = sectors.find((s) => s.id === activeSectorId) || sectors[0];
    const playerRelativeCoords = { x: 50, y: 55 };
    const playerCoordinates = {
      x: currentSector.rect.x + (playerRelativeCoords.x / 100) * currentSector.rect.width,
      y: currentSector.rect.y + (playerRelativeCoords.y / 100) * currentSector.rect.height
    };

    const perspective: TacticalMapPerspective = {
      facingDirection: 'N',
      facingAngleDeg: 0,
      fieldOfViewDeg: 80,
      viewDistance: 110,
      currentActionTarget: 'Quả Cầu Ánh Sáng Chủ Thần Lơ Lửng',
      lightingCondition: 'illuminated',
      bearingDescription: '000° BẮC · Chiêm ngưỡng Quả Cầu Phát Sáng Trung Tâm',
      compassHeading: '000° N'
    };

    const connections = [
      { fromId: 'god_quarters', toId: 'god_plaza', type: 'door' as const, isPassable: true, pathD: 'M 430 120 L 430 150' },
      { fromId: 'god_plaza', toId: 'god_exchange', type: 'corridor' as const, isPassable: true, pathD: 'M 580 250 L 620 250' }
    ];

    return {
      worldTitle: 'Không Gian Chủ Thần (Main God Dimension)',
      facilityName: 'Không Gian Trung Chuyển Luân Hồi Giả',
      currentFloor: currentSector.floorLevel,
      playerLocationName: currentSector.name,
      playerSectorId: currentSector.id,
      playerCoordinates,
      playerRelativeCoords,
      perspective,
      overviewSummary: `Bạn đang ở trong Không Gian Chủ Thần an toàn tuyệt đối. Hãy tận dụng thời gian nghỉ ngơi để phục hồi thể lực, cường hóa kỹ năng và trao đổi trang bị chuẩn bị cho thế giới phim sinh tử tiếp theo.`,
      securityLevel: 'Vùng An Toàn Tuyệt Đối (Safe Zone)',
      environmentalHazardRating: 'safe',
      sectors,
      connections
    };
  }

  // --- ARCHETYPE: SCI-FI STARSHIP (Alien / Prometheus / Sci-Fi) ---
  private buildSciFiShipMap(
    locationLabel: string,
    locationDetail: string,
    timeLabel: string,
    narratives: any[],
    codex: any[],
    missions: any[]
  ): TacticalMapData {
    const isBridge = /bridge|chỉ huy|khoang lái|cockpit/i.test(locationLabel + ' ' + locationDetail);
    const isEngine = /engine|động cơ|lò phản ứng|reactor/i.test(locationLabel + ' ' + locationDetail);
    const isCargo = /cargo|kho hàng|vent|ống thông gió/i.test(locationLabel + ' ' + locationDetail);
    const isEscape = /shuttle|escape|tàu con|thoát hiểm/i.test(locationLabel + ' ' + locationDetail);

    const activeSectorId = isBridge
      ? 'ship_bridge'
      : isEngine
      ? 'ship_engine'
      : isCargo
      ? 'ship_cargo'
      : isEscape
      ? 'ship_shuttle'
      : 'ship_cryo';

    const sectors: TacticalMapSector[] = [
      {
        id: 'ship_cryo',
        name: 'Khoang Ngủ Đông & Nhà Ăn Phi Hành Đoàn',
        code: 'DECK-A01',
        floorLevel: 'Khoang Boong A (Sinh Hoạt)',
        type: 'hub',
        description: 'Khu vực đặt 7 buồng kén ngủ đông thủy tinh và bàn ăn tập thể trung tâm phi hành đoàn.',
        environmentNotes: 'Đèn huỳnh quang chớp giật, sàn kim loại đọng nước ngưng tụ, nhiệt độ 18°C.',
        securityStatus: 'normal',
        isCurrentLocation: activeSectorId === 'ship_cryo',
        rect: { x: 40, y: 170, width: 230, height: 160 },
        hazards: [
          {
            id: 'h_cryo_chestburster',
            name: 'Dấu Vết Phá Ngực & Vết Axit Trên Sàn',
            icon: '⚠️',
            threatLevel: 'high',
            description: 'Lồng ngực thi thể một thuyền viên bị xé toạc từ bên trong, máu axit ăn mòn thủng sàn kim loại.',
            hazardType: 'monster_nest',
            countermeasure: 'Tuyệt đối không chạm vào chất lỏng màu vàng chanh bốc khói trên sàn.',
            coords: { x: 50, y: 72 },
            radius: 35
          }
        ],
        objects: [
          {
            id: 'obj_motion_tracker',
            name: 'Máy Dò Chuyển Động Sóng Siêu Âm',
            icon: '📟',
            category: 'loot',
            description: 'Thiết bị quét chuyển động tầm quét 30 mét hiển thị chấm sáng xanh trên màn CRT.',
            status: 'operational',
            actionPrompt: 'Nhặt máy dò sóng để phát hiện quái vật Xenomorph ẩn nấp',
            coords: { x: 30, y: 35 }
          },
          {
            id: 'obj_cryo_pods',
            name: 'Hàng Kén Ngủ Đông Thủy Tinh (Cryo Pods)',
            icon: '🧊',
            category: 'fixture',
            description: '7 lồng ngủ đông điều áp bảo tồn sự sống trong các chuyến du hành năm ánh sáng.',
            status: 'damaged',
            coords: { x: 75, y: 35 }
          },
          {
            id: 'obj_crew_table',
            name: 'Bàn Ăn Tròn Kim Loại & Đĩa Thức Ăn Dở',
            icon: '🥣',
            category: 'fixture',
            description: 'Bàn ăn nơi xảy ra thảm kịch đầu tiên với các vết cào xé kim loại.',
            status: 'operational',
            coords: { x: 50, y: 55 }
          }
        ],
        exits: [
          {
            id: 'ex_cryo_to_bridge',
            targetRoomId: 'ship_bridge',
            targetRoomName: 'Khoang Chỉ Huy & Máy Tính Mẹ MU-TH-UR',
            direction: 'north',
            status: 'open',
            description: 'Cửa trượt bọc thép dẫn lên cầu tàu chỉ huy.'
          },
          {
            id: 'ex_cryo_to_cargo',
            targetRoomId: 'ship_cargo',
            targetRoomName: 'Khoang Chứa Hàng & Ống Thông Gió Chính',
            direction: 'east',
            status: 'open',
            description: 'Cửa cách ly dẫn vào kho hàng số 2.'
          }
        ]
      },
      {
        id: 'ship_bridge',
        name: 'Khoang Chỉ Huy & Máy Tính Mẹ MU-TH-UR',
        code: 'DECK-CMD',
        floorLevel: 'Khoang Boong A (Chỉ Huy Tối Cao)',
        type: 'command',
        description: 'Bàn điều khiển hoa tiêu với hàng trăm nút bấm cơ học cổ điển và buồng máy tính chủ Mẹ (MU-TH-UR 6000).',
        environmentNotes: 'Ánh sáng vàng từ màn hình radar quét không gian, tiếng gõ phím lách cách tự động.',
        securityStatus: 'normal',
        isCurrentLocation: activeSectorId === 'ship_bridge',
        rect: { x: 40, y: 20, width: 230, height: 120 },
        hazards: [],
        objects: [
          {
            id: 'obj_mother_console',
            name: 'Giao Diện Lệnh MU-TH-UR 6000',
            icon: '🖥️',
            category: 'terminal',
            description: 'Hệ thống máy tính tàu lưu trữ Chỉ thị Đặc biệt 937 (Ưu tiên bảo tồn sinh vật ngoài hành tinh, mạng sống phi hành đoàn là thứ yếu).',
            status: 'interactive',
            actionPrompt: 'Truy vấn lệnh tự hủy khẩn cấp của con tàu',
            coords: { x: 50, y: 50 }
          },
          {
            id: 'obj_pilot_seat',
            name: 'Ghế Cơ Trưởng & Cần Lái Không Gian',
            icon: '💺',
            category: 'fixture',
            description: 'Ghế bọc da cơ học với màn hình hiển thị tọa độ quỹ đạo bay.',
            status: 'operational',
            coords: { x: 25, y: 50 }
          }
        ],
        exits: [
          {
            id: 'ex_bridge_to_cryo',
            targetRoomId: 'ship_cryo',
            targetRoomName: 'Khoang Ngủ Đông & Nhà Ăn Phi Hành Đoàn',
            direction: 'south',
            status: 'open',
            description: 'Trở lại khoang ngủ đông.'
          }
        ]
      },
      {
        id: 'ship_cargo',
        name: 'Khoang Chứa Hàng & Ống Thông Gió Chính',
        code: 'DECK-B03',
        floorLevel: 'Khoang Boong B (Khoang Hàng Hóa)',
        type: 'danger_zone',
        description: 'Khoang chứa hàng ngàn tấn quặng với xích cẩu rỉ sét và mạng lưới đường ống thông gió đan xen chằng chịt.',
        environmentNotes: 'Tối tăm mù mịt, nhớt dãi nhỏ từng giọt từ miệng ống thông gió trần nhà.',
        securityStatus: 'breached',
        isCurrentLocation: activeSectorId === 'ship_cargo',
        rect: { x: 320, y: 170, width: 250, height: 160 },
        hazards: [
          {
            id: 'h_xeno_nest',
            name: 'Khu Vực Xenomorph Săn Mồi Trên Trần Nhà',
            icon: '👽',
            threatLevel: 'critical',
            description: 'Quái vật Trưởng thành Xenomorph ẩn nấp hoàn hảo trong kết cấu xà thép, sẵn sàng dùng hàm phụ đâm xuyên sọ.',
            hazardType: 'monster_nest',
            countermeasure: 'Dùng súng phun lửa (Flamethrower) xua đuổi, không đi một mình trong bóng tối.',
            coords: { x: 65, y: 40 },
            radius: 40
          }
        ],
        objects: [
          {
            id: 'obj_flamethrower',
            name: 'Súng Phun Lửa Tự Chế & Bình Khí Nén',
            icon: '🔥',
            category: 'loot',
            description: 'Súng phun lửa công nghiệp sử dụng nhiên liệu phản lực kerosene.',
            status: 'operational',
            actionPrompt: 'Nhặt súng phun lửa và 2 bình nhiên liệu dự phòng',
            coords: { x: 30, y: 70 }
          },
          {
            id: 'obj_cargo_crane',
            name: 'Cẩu Treo Quặng Công Nghiệp',
            icon: '🏗️',
            category: 'mechanism',
            description: 'Xích sắt và móc cẩu có thể kích hoạt để kẹp chặt quái vật.',
            status: 'interactive',
            actionPrompt: 'Nhấn nút hạ móc cẩu đè bẹp quái vật',
            coords: { x: 75, y: 70 }
          },
          {
            id: 'obj_airlock_door',
            name: 'Cửa Xả Áp Suất Không Gian (Airlock)',
            icon: '🚪',
            category: 'door',
            description: 'Cửa xả trực tiếp ra chân không vũ trụ có tay gạt cơ học màu vàng.',
            status: 'locked',
            actionPrompt: 'Gạt khóa khẩn cấp để hút mọi thứ ra ngoài không gian',
            coords: { x: 25, y: 40 }
          }
        ],
        exits: [
          {
            id: 'ex_cargo_to_engine',
            targetRoomId: 'ship_engine',
            targetRoomName: 'Khoang Động Cơ & Lò Phản Ứng',
            direction: 'east',
            status: 'open',
            description: 'Cửa ngăn khoang máy chính.'
          },
          {
            id: 'ex_cargo_to_shuttle',
            targetRoomId: 'ship_shuttle',
            targetRoomName: 'Khoang Tàu Thoát Hiểm Narcissus',
            direction: 'south',
            status: 'open',
            description: 'Lối đi hẹp ra khoang phóng tàu thoát hiểm.'
          }
        ]
      },
      {
        id: 'ship_engine',
        name: 'Khoang Động Cơ & Lò Phản Ứng',
        code: 'DECK-ENG',
        floorLevel: 'Boong Động Cơ Đuôi Tàu',
        type: 'danger_zone',
        description: 'Hệ thống 4 động cơ đẩy phân rã nhiệt hạt nhân khổng lồ phát ra tiếng gầm rung chuyển cả thân tàu.',
        environmentNotes: 'Hơi nước nóng 90°C xả định kỳ từ van an toàn, ánh sáng đỏ rực từ buồng đốt.',
        securityStatus: 'alert',
        isCurrentLocation: activeSectorId === 'ship_engine',
        rect: { x: 620, y: 170, width: 220, height: 160 },
        hazards: [
          {
            id: 'h_reactor_meltdown',
            name: 'Nhiệt Lượng Buồng Đốt & Xả Khí Áp Suất Cao',
            icon: '☢️',
            threatLevel: 'high',
            description: 'Các luồng khí xả siêu nhiệt có thể làm bỏng nặng cấp độ 3 ngay lập tức.',
            hazardType: 'environmental',
            countermeasure: 'Quan sát đồng hồ áp suất trước khi băng qua lối đi cạnh buồng đốt.',
            coords: { x: 50, y: 60 },
            radius: 35
          }
        ],
        objects: [
          {
            id: 'obj_coolant_valves',
            name: 'Van Xả Chất Làm Mát Dự Phòng',
            icon: '🎛️',
            category: 'mechanism',
            description: 'Cần gạt thủ công để ổn định nhiệt độ động cơ kéo dài thời gian đếm ngược.',
            status: 'interactive',
            actionPrompt: 'Gạt van làm mát để trì hoãn nổ tàu',
            coords: { x: 75, y: 40 }
          },
          {
            id: 'obj_engine_core',
            name: 'Lõi Phản Ứng Nhiệt Hạch Khổng Lồ',
            icon: '⚛️',
            category: 'fixture',
            description: 'Cột năng lượng phát sáng màu xanh chói lóa nạp năng lượng cho hệ thống warp.',
            status: 'operational',
            coords: { x: 30, y: 40 }
          }
        ],
        exits: [
          {
            id: 'ex_engine_to_cargo',
            targetRoomId: 'ship_cargo',
            targetRoomName: 'Khoang Chứa Hàng & Ống Thông Gió Chính',
            direction: 'west',
            status: 'open',
            description: 'Rút lui về khoang hàng.'
          }
        ]
      },
      {
        id: 'ship_shuttle',
        name: 'Khoang Tàu Thoát Hiểm Narcissus',
        code: 'DECK-SHUTTLE',
        floorLevel: 'Khoang Thoát Hiểm Số 1',
        type: 'escape',
        description: 'Tàu con cứu sinh 3 chỗ ngồi trang bị buồng ngủ đông độc lập và hệ thống động cơ phản lực độc lập.',
        environmentNotes: 'Đèn xanh sẵn sàng phóng, hệ thống kiểm tra niêm phong khí quyển đang hoạt động.',
        securityStatus: 'normal',
        isCurrentLocation: activeSectorId === 'ship_shuttle',
        rect: { x: 320, y: 380, width: 250, height: 120 },
        hazards: [],
        objects: [
          {
            id: 'obj_shuttle_ignition',
            name: 'Cần Gạt Kích Hoạt Phóng Khẩn Cấp',
            icon: '🚀',
            category: 'key_item',
            description: 'Cần gạt nhả chốt neo tàu cứu hộ và khởi động quy trình tách khoang trong 30 giây.',
            status: 'interactive',
            actionPrompt: 'Kéo cần gạt phóng tàu để hoàn thành nhiệm vụ sống sót',
            coords: { x: 50, y: 50 }
          },
          {
            id: 'obj_shuttle_spacesuit',
            name: 'Bộ Đồ Du Hành Vũ Trụ Khẩn Cấp',
            icon: '👨‍🚀',
            category: 'loot',
            description: 'Bộ quần áo phi hành gia kèm bình dưỡng khí 60 phút gắn sẵn cạnh cửa.',
            status: 'operational',
            actionPrompt: 'Mặc bộ đồ du hành vũ trụ',
            coords: { x: 22, y: 50 }
          }
        ],
        exits: [
          {
            id: 'ex_shuttle_to_cargo',
            targetRoomId: 'ship_cargo',
            targetRoomName: 'Khoang Chứa Hàng & Ống Thông Gió Chính',
            direction: 'north',
            status: 'open',
            description: 'Quay lại cửa khoang hàng.'
          }
        ]
      }
    ];

    const currentSector = sectors.find((s) => s.id === activeSectorId) || sectors[0];
    const playerRelativeCoords = { x: 50, y: 55 };
    const playerCoordinates = {
      x: currentSector.rect.x + (playerRelativeCoords.x / 100) * currentSector.rect.width,
      y: currentSector.rect.y + (playerRelativeCoords.y / 100) * currentSector.rect.height
    };

    const perspective: TacticalMapPerspective = isCargo
      ? {
          facingDirection: 'N',
          facingAngleDeg: 0,
          fieldOfViewDeg: 75,
          viewDistance: 95,
          currentActionTarget: 'Khe Trần Xà Thép Nơi Xenomorph Ẩn Nấp',
          lightingCondition: 'darkness',
          bearingDescription: '000° BẮC · Đèn pin quét trần khoang hàng tìm Xenomorph',
          compassHeading: '000° N'
        }
      : isEngine
      ? {
          facingDirection: 'E',
          facingAngleDeg: 90,
          fieldOfViewDeg: 70,
          viewDistance: 90,
          currentActionTarget: 'Đồng Hồ Áp Suất & Van Làm Mát Buồng Đốt',
          lightingCondition: 'flickering',
          bearingDescription: '090° ĐÔNG · Quan sát Buồng Đốt Siêu Nhiệt',
          compassHeading: '090° E'
        }
      : isBridge
      ? {
          facingDirection: 'N',
          facingAngleDeg: 0,
          fieldOfViewDeg: 80,
          viewDistance: 105,
          currentActionTarget: 'Màn Hình Lệnh Máy Tính Mẹ MU-TH-UR 6000',
          lightingCondition: 'dim_emergency',
          bearingDescription: '000° BẮC · Bàn điều khiển trung tâm máy tính Mẹ',
          compassHeading: '000° N'
        }
      : {
          facingDirection: 'E',
          facingAngleDeg: 90,
          fieldOfViewDeg: 75,
          viewDistance: 100,
          currentActionTarget: 'Cửa Khoang Hàng & Máy Dò Chuyển Động',
          lightingCondition: 'dim_emergency',
          bearingDescription: '090° ĐÔNG · Hướng sang Khoang Hàng Hóa',
          compassHeading: '090° E'
        };

    const connections = [
      { fromId: 'ship_bridge', toId: 'ship_cryo', type: 'door' as const, isPassable: true, pathD: 'M 155 140 L 155 170' },
      { fromId: 'ship_cryo', toId: 'ship_cargo', type: 'corridor' as const, isPassable: true, pathD: 'M 270 250 L 320 250' },
      { fromId: 'ship_cargo', toId: 'ship_engine', type: 'door' as const, isPassable: true, pathD: 'M 570 250 L 620 250' },
      { fromId: 'ship_cargo', toId: 'ship_shuttle', type: 'vent' as const, isPassable: true, pathD: 'M 445 330 L 445 380' }
    ];

    return {
      worldTitle: 'Alien / Sci-Fi Deep Space',
      facilityName: 'Tàu Vận Tải Vũ Trụ Thương Mại USCSS Nostromo',
      currentFloor: currentSector.floorLevel,
      playerLocationName: currentSector.name,
      playerSectorId: currentSector.id,
      playerCoordinates,
      playerRelativeCoords,
      perspective,
      overviewSummary: `Bạn đang ở [${currentSector.name}]. Một sinh vật ngoài hành tinh Xenomorph hoàn hảo đang săn lùng toàn bộ sự sống trên tàu. Mục tiêu sống sót tối thượng là kích hoạt tàu con Narcissus để trốn thoát trước khi tàu mẹ phát nổ.`,
      securityLevel: 'Mã Báo Động Cấp Tối Cao (Alien Biohazard)',
      environmentalHazardRating: isCargo ? 'lethal' : 'high',
      sectors,
      connections
    };
  }

  // --- ARCHETYPE: RACCOON CITY / URBAN SURVIVAL ---
  private buildRaccoonCityMap(
    locationLabel: string,
    locationDetail: string,
    timeLabel: string,
    narratives: any[],
    codex: any[],
    missions: any[]
  ): TacticalMapData {
    return this.buildModularTacticalMap(
      locationLabel,
      locationDetail,
      timeLabel,
      narratives,
      codex,
      missions,
      'Thành Phố Raccoon (Raccoon City Collapse)'
    );
  }

  // --- MODULAR FALLBACK ARCHETYPE (For ANY other movie world or location) ---
  private buildModularTacticalMap(
    locationLabel: string,
    locationDetail: string,
    timeLabel: string,
    narratives: any[],
    codex: any[],
    missions: any[],
    customWorldTitle?: string
  ): TacticalMapData {
    const locName = locationLabel || 'Hiện Trường Sinh Tồn';
    const locDesc = locationDetail || 'Khu vực hoạt động chính trong thế giới phim hiện tại.';

    // Extract objects from narratives if mentioned
    const extractedObjects: TacticalMapObject[] = [];
    const extractedHazards: TacticalMapHazard[] = [];

    const latestNarrative = narratives.length > 0 ? narratives[narratives.length - 1]?.narrative || '' : '';
    const lowerNarrative = latestNarrative.toLowerCase();

    // Weapon / ammo
    if (lowerNarrative.includes('súng') || lowerNarrative.includes('đạn') || lowerNarrative.includes('dao') || lowerNarrative.includes('vũ khí')) {
      extractedObjects.push({
        id: 'obj_dyn_weapon',
        name: 'Trang Bị Chiến Thuật & Đạn Dược Hiện Trường',
        icon: '🔫',
        category: 'loot',
        description: 'Vũ khí và đạn dược rơi rớt trên chiến địa có thể thu thập để phòng thân.',
        status: 'operational',
        actionPrompt: 'Kiểm tra và nạp đạn vào vũ khí',
        coords: { x: 22, y: 75 }
      });
    }

    // Door / barricade
    if (lowerNarrative.includes('cửa') || lowerNarrative.includes('khóa') || lowerNarrative.includes('rào') || lowerNarrative.includes('phong tỏa')) {
      extractedObjects.push({
        id: 'obj_dyn_door',
        name: 'Cửa Kiên Cố / Chốt Phong Tỏa Khu Vực',
        icon: '🚪',
        category: 'door',
        description: 'Cửa kiên cố ngăn cách giữa các khu vực, có thể cần chìa khóa, giải đố hoặc phá hủy.',
        status: 'interactive',
        actionPrompt: 'Tác động hoặc tìm cách mở cửa',
        coords: { x: 50, y: 28 }
      });
    }

    // Console / Terminal
    if (lowerNarrative.includes('máy tính') || lowerNarrative.includes('màn hình') || lowerNarrative.includes('bảng điều khiển') || lowerNarrative.includes('thiết bị')) {
      extractedObjects.push({
        id: 'obj_dyn_console',
        name: 'Bảng Điều Khiển / Thiết Bị Điện Tử',
        icon: '🖥️',
        category: 'terminal',
        description: 'Hệ thống điện tử chứa dữ liệu hoặc cơ chế điều khiển môi trường xung quanh.',
        status: 'interactive',
        actionPrompt: 'Thao tác bảng điều khiển',
        coords: { x: 80, y: 35 }
      });
    }

    // Medical / Supplies
    extractedObjects.push({
      id: 'obj_dyn_supply',
      name: 'Vật Dụng Sinh Tồn & Hộp Cứu Thương Khẩn Cấp',
      icon: '🧰',
      category: 'medical',
      description: 'Túi vật tư cứu hộ khẩn cấp và công cụ hỗ trợ sinh tồn.',
      status: 'operational',
      actionPrompt: 'Sử dụng vật phẩm để bảo toàn sinh lực',
      coords: { x: 25, y: 40 }
    });

    // Key item / clue
    extractedObjects.push({
      id: 'obj_dyn_clue',
      name: 'Vật Phẩm Quan Trọng & Manh Mối Cốt Truyện',
      icon: '📜',
      category: 'key_item',
      description: 'Manh mối quan trọng gắn liền với tiến trình nhiệm vụ của Chủ Thần.',
      status: 'interactive',
      actionPrompt: 'Kiểm tra manh mối để thúc đẩy cốt truyện',
      coords: { x: 75, y: 72 }
    });

    // Hazards
    if (lowerNarrative.includes('quái vật') || lowerNarrative.includes('zombie') || lowerNarrative.includes('kẻ địch') || lowerNarrative.includes('hung thủ') || lowerNarrative.includes('bóng đen')) {
      extractedHazards.push({
        id: 'h_dyn_enemy',
        name: 'Thực Thể Thù Địch Đang Rình Rập',
        icon: '⚠️',
        threatLevel: 'critical',
        description: 'Sinh vật hoặc kẻ thù nguy hiểm có khả năng gây sát thương chí mạng.',
        hazardType: 'monster_nest',
        countermeasure: 'Tận dụng góc khuất ẩn nấp, quan sát hành vi và khai thác điểm yếu.',
        coords: { x: 68, y: 55 },
        radius: 38
      });
    } else {
      extractedHazards.push({
        id: 'h_dyn_trap',
        name: 'Hiểm Họa Môi Trường / Địa Hình Bất Lợi',
        icon: '⚡',
        threatLevel: 'high',
        description: 'Cạm bẫy hoặc yếu tố môi trường hạn chế khả năng cơ động và tầm nhìn.',
        hazardType: 'environmental',
        countermeasure: 'Di chuyển cẩn trọng, kiểm tra bề mặt trước khi tiến lên.',
        coords: { x: 68, y: 55 },
        radius: 35
      });
    }

    const sectors: TacticalMapSector[] = [
      {
        id: 'mod_sector_current',
        name: locName,
        code: 'SEC-CURRENT',
        floorLevel: 'Khu Vực Tiền Tuyến Hiện Tại',
        type: 'hub',
        description: locDesc,
        environmentNotes: 'Tầm nhìn hạn chế, địa hình hỗn loạn, yêu cầu cảnh giác cao độ.',
        securityStatus: 'alert',
        isCurrentLocation: true,
        rect: { x: 300, y: 150, width: 280, height: 180 },
        hazards: extractedHazards,
        objects: extractedObjects,
        exits: [
          {
            id: 'ex_mod_to_north',
            targetRoomId: 'mod_sector_north',
            targetRoomName: 'Khu Vực Phía Trước & Hướng Mục Tiêu',
            direction: 'north',
            status: 'open',
            description: 'Đường tiến công tiếp theo hướng về mục tiêu nhiệm vụ.'
          },
          {
            id: 'ex_mod_to_south',
            targetRoomId: 'mod_sector_south',
            targetRoomName: 'Lối Rút Lui & Tuyến Phòng Thủ Phía Sau',
            direction: 'south',
            status: 'open',
            description: 'Đường lui an toàn về vị trí vừa đi qua.'
          }
        ]
      },
      {
        id: 'mod_sector_north',
        name: 'Khu Vực Phía Trước & Hướng Mục Tiêu',
        code: 'SEC-FORWARD',
        floorLevel: 'Khu Vực Mở Rộng',
        type: 'danger_zone',
        description: 'Khu vực chưa thăm dò phía trước, có thể chứa chìa khóa hoàn thành nhiệm vụ hoặc trùm đầu mục.',
        environmentNotes: 'Chưa rõ tình trạng an ninh, tiềm ẩn rủi ro chạm trán cao.',
        securityStatus: 'breached',
        isCurrentLocation: false,
        rect: { x: 300, y: 20, width: 280, height: 100 },
        hazards: [
          {
            id: 'h_mod_unknown',
            name: 'Khu Vực Chưa Thăm Dò (Unknown Threat)',
            icon: '❓',
            threatLevel: 'high',
            description: 'Mối nguy hiểm chưa xác định đang chờ đón ở phía trước.',
            hazardType: 'security_system',
            countermeasure: 'Trinh sát trước khi toàn đội tiến vào.',
            coords: { x: 50, y: 50 },
            radius: 35
          }
        ],
        objects: [
          {
            id: 'obj_mod_target',
            name: 'Điểm Kích Hoạt Nhiệm Vụ Mục Tiêu',
            icon: '🎯',
            category: 'key_item',
            description: 'Khu vực gắn liền với mục tiêu nhiệm vụ chính của Chủ Thần.',
            status: 'interactive',
            actionPrompt: 'Tiếp cận và thực thi mục tiêu',
            coords: { x: 50, y: 50 }
          }
        ],
        exits: [
          {
            id: 'ex_north_to_current',
            targetRoomId: 'mod_sector_current',
            targetRoomName: locName,
            direction: 'south',
            status: 'open',
            description: 'Quay lại vị trí hiện tại.'
          }
        ]
      },
      {
        id: 'mod_sector_south',
        name: 'Lối Rút Lui & Tuyến Phòng Thủ Phía Sau',
        code: 'SEC-REAR',
        floorLevel: 'Khu Vực Hậu Phương',
        type: 'escape',
        description: 'Tuyến đường đã đi qua, có thể dùng làm vị trí cố thủ hoặc rút lui khẩn cấp.',
        environmentNotes: 'Đã kiểm soát một phần, có thể tổ chức sơ tán.',
        securityStatus: 'normal',
        isCurrentLocation: false,
        rect: { x: 300, y: 360, width: 280, height: 100 },
        hazards: [],
        objects: [
          {
            id: 'obj_mod_barricade',
            name: 'Chiến Lũy Phòng Thủ & Vật Cản',
            icon: '🛡️',
            category: 'mechanism',
            description: 'Vật cản có thể dựng lên để chặn đường truy đuổi của kẻ thù.',
            status: 'interactive',
            actionPrompt: 'Kéo chốt phong tỏa để lập phòng tuyến',
            coords: { x: 50, y: 50 }
          }
        ],
        exits: [
          {
            id: 'ex_south_to_current',
            targetRoomId: 'mod_sector_current',
            targetRoomName: locName,
            direction: 'north',
            status: 'open',
            description: 'Tiến lên vị trí hiện tại.'
          }
        ]
      }
    ];

    const currentSector = sectors[0];
    const playerRelativeCoords = { x: 50, y: 55 };
    const playerCoordinates = {
      x: currentSector.rect.x + (playerRelativeCoords.x / 100) * currentSector.rect.width,
      y: currentSector.rect.y + (playerRelativeCoords.y / 100) * currentSector.rect.height
    };

    const perspective: TacticalMapPerspective = {
      facingDirection: 'N',
      facingAngleDeg: 0,
      fieldOfViewDeg: 75,
      viewDistance: 100,
      currentActionTarget: 'Lối Tiến Công Phía Trước & Mục Tiêu Nhiệm Vụ',
      lightingCondition: 'dim_emergency',
      bearingDescription: '000° BẮC · Hướng về Khu Vực Tiến Công Mục Tiêu',
      compassHeading: '000° N'
    };

    const connections = [
      { fromId: 'mod_sector_north', toId: 'mod_sector_current', type: 'corridor' as const, isPassable: true, pathD: 'M 440 120 L 440 150' },
      { fromId: 'mod_sector_current', toId: 'mod_sector_south', type: 'corridor' as const, isPassable: true, pathD: 'M 440 330 L 440 360' }
    ];

    return {
      worldTitle: customWorldTitle || `Thế Giới Phim: ${locName}`,
      facilityName: locName,
      currentFloor: currentSector.floorLevel,
      playerLocationName: currentSector.name,
      playerSectorId: currentSector.id,
      playerCoordinates,
      playerRelativeCoords,
      perspective,
      overviewSummary: `Bạn đang ở [${currentSector.name}]. ${locDesc}`,
      securityLevel: 'Cảnh Báo Chiến Thuật (Tactical Alert)',
      environmentalHazardRating: 'high',
      sectors,
      connections
    };
  }
}
