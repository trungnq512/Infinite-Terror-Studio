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
    const rawConn = Array.isArray(raw.connections) ? raw.connections : [];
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
}
