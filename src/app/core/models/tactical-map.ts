export interface TacticalMapObject {
  id: string;
  name: string;
  icon: string;
  category: 'terminal' | 'loot' | 'door' | 'specimen' | 'hazard_device' | 'mechanism' | 'key_item' | 'medical' | 'fixture' | 'barricade';
  description: string;
  status: 'interactive' | 'locked' | 'operational' | 'damaged' | 'looted' | 'online' | 'offline';
  actionPrompt?: string;
  coords: { x: number; y: number }; // Percentage (0 - 100) within room width and height
  detailNote?: string;
}

export interface TacticalMapHazard {
  id: string;
  name: string;
  icon: string;
  threatLevel: 'critical' | 'high' | 'moderate' | 'low';
  description: string;
  hazardType: 'bio' | 'mechanical_trap' | 'monster_nest' | 'environmental' | 'security_system';
  countermeasure: string;
  coords: { x: number; y: number }; // Percentage (0 - 100) within room width and height
  radius?: number; // Visual hazard radius in px
}

export interface TacticalMapExit {
  id: string;
  targetRoomId: string;
  targetRoomName: string;
  direction: 'north' | 'south' | 'east' | 'west' | 'up' | 'down' | 'vent' | 'tunnel';
  status: 'open' | 'locked' | 'blocked' | 'sealed';
  requiresKeyOrHack?: string;
  description: string;
}

export interface TacticalMapPerspective {
  facingDirection: 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
  facingAngleDeg: number; // 0 = N, 90 = E, 180 = S, 270 = W
  fieldOfViewDeg: number; // e.g. 75 degrees
  viewDistance: number;   // radius of vision cone
  currentActionTarget?: string; // what the player is looking directly at
  lightingCondition: 'darkness' | 'dim_emergency' | 'flickering' | 'illuminated' | 'infrared';
  bearingDescription: string;
  compassHeading: string;
}

export interface TacticalMapSector {
  id: string;
  name: string;
  code: string;
  floorLevel: string;
  type: 'hub' | 'corridor' | 'lab' | 'command' | 'storage' | 'danger_zone' | 'escape' | 'safe_room';
  description: string;
  environmentNotes: string;
  securityStatus: 'normal' | 'alert' | 'lockdown' | 'breached';
  isCurrentLocation: boolean;
  rect: { x: number; y: number; width: number; height: number };
  hazards: TacticalMapHazard[];
  objects: TacticalMapObject[];
  exits: TacticalMapExit[];
}

export interface TacticalMapData {
  worldTitle: string;
  facilityName: string;
  currentFloor: string;
  playerLocationName: string;
  playerSectorId: string;
  playerCoordinates: { x: number; y: number };
  playerRelativeCoords?: { x: number; y: number }; // Percentage inside current sector
  perspective: TacticalMapPerspective;
  overviewSummary: string;
  securityLevel: string;
  environmentalHazardRating: 'safe' | 'low' | 'moderate' | 'high' | 'extreme' | 'lethal';
  sectors: TacticalMapSector[];
  connections: Array<{
    fromId: string;
    toId: string;
    type: 'corridor' | 'door' | 'vent' | 'elevator';
    isPassable: boolean;
    pathD: string;
  }>;
}
