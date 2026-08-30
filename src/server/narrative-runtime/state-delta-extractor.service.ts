import { StoryStateDeltaV1 } from './story-state.schemas.js';

/** Converts the existing simulation JSON into a typed delta before legacy mutation code consumes it. */
export class StateDeltaExtractorService {
  fromSimulation(simulation: any, baseEventSeq: number): StoryStateDeltaV1 {
    const sidebar = simulation?.sidebarDelta || {}; const mission = simulation?.missionDelta || {};
    return { schemaVersion: 1, baseEventSeq, fatigueChange: Number(sidebar.fatigueChange || 0), missionUpdates: Array.isArray(mission.update) ? mission.update.map((update: any) => ({ id: String(update.id || ''), status: update.status })).filter((update: any) => update.id && ['active', 'completed', 'failed'].includes(update.status)) : [], codexAdds: Array.isArray(simulation?.codexDelta?.add) ? simulation.codexDelta.add.map((entry: any) => ({ name: String(entry.name || ''), kind: String(entry.kind || 'lore') })).filter((entry: any) => entry.name) : [], codexRemovals: Array.isArray(sidebar.removedItems) ? sidebar.removedItems.map(String) : [], npcUpdates: Array.isArray(sidebar.npcUpdates) ? sidebar.npcUpdates.map((update: any) => ({ npcId: update.npcId, npcName: update.npcName, trustChange: Number(update.trustChange || 0), affectionChange: Number(update.affectionChange || 0), status: update.status })) : [] };
  }
}
