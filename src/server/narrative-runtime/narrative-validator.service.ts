import { CampaignSnapshot } from '../../types.js';
import { ContextPackV1, NarrativeValidationResultV1, StoryStateDeltaV1 } from './story-state.schemas.js';
import { NarrativeSanitizerUtil } from '../../app/core/utils/narrative-sanitizer.util.js';
import { NarrativeArbiterService } from './narrative-arbiter.service.js';
import { ResolvedTurnPacket } from '../services/prompt-builder.service.js';

export class NarrativeValidatorService {
  private arbiter = new NarrativeArbiterService();

  validateNarrative(narrative: unknown, context: ContextPackV1, packet?: ResolvedTurnPacket): NarrativeValidationResultV1 {
    const text = typeof narrative === 'string' ? narrative.trim() : '';
    const issues: NarrativeValidationResultV1['issues'] = [];
    if (!text) issues.push({ code: 'NV-EMPTY', message: 'Narrative is empty.' });
    if (text.length < context.contract.minimumNarrativeCharacters) issues.push({ code: 'NV-MIN-LENGTH', message: 'Narrative is shorter than the contract minimum.' });
    for (const character of context.contract.requiredCharacters) if (!text.toLowerCase().includes(String(character || '').toLowerCase())) issues.push({ code: 'NV-REQUIRED-CHARACTER', message: 'Required character is absent: ' + character });
    
    // Check for ending question violating Open Scene Protocol
    if (/\?\s*$/.test(text)) {
      issues.push({ code: 'NV-ENDING-QUESTION', message: 'Narrative violates Open Scene Protocol by ending with a question mark.' });
    }

    // Check for AI internal memory / JSON leaks in narrative prose
    if (NarrativeSanitizerUtil.detectAIMemoryLeaks(text)) {
      issues.push({ code: 'NV-MEMORY-LEAK', message: 'Narrative contains leaked internal AI memory, JSON structures, or mechanical tags.' });
    }

    // Arbiter Pass: Deep physical consistency, inventory integrity, NPC agency and secrecy
    if (packet && text) {
      const arbiterResult = this.arbiter.arbitrate(text, packet);
      if (!arbiterResult.valid) {
        for (const issue of arbiterResult.issues) {
          issues.push({
            code: issue.code,
            message: `${issue.message} (Yêu cầu sửa: ${issue.suggestedCorrection})`,
          });
        }
      }
    }

    return { valid: issues.length === 0, issues };
  }
  validateDelta(delta: StoryStateDeltaV1, campaign: CampaignSnapshot): NarrativeValidationResultV1 {
    const issues: NarrativeValidationResultV1['issues'] = [];
    if (delta.baseEventSeq !== campaign.eventSeq) issues.push({ code: 'DV-STALE-BASE', message: 'State delta has a stale base sequence.' });
    if (!Number.isFinite(delta.fatigueChange) || delta.fatigueChange < -35 || delta.fatigueChange > 30) issues.push({ code: 'DV-FATIGUE-RANGE', message: 'Fatigue change is outside the allowed range.' });
    const missionIds = new Set((campaign.missions || []).map((mission) => mission.id));
    for (const update of delta.missionUpdates) if (!missionIds.has(update.id)) issues.push({ code: 'DV-UNKNOWN-MISSION', message: 'Unknown mission: ' + update.id });
    const npcIds = new Set((campaign.npcs || []).map((npc) => npc.npcId));
    for (const update of delta.npcUpdates) if (update.npcId && !npcIds.has(update.npcId) && !update.npcName) issues.push({ code: 'DV-UNKNOWN-NPC', message: 'Unknown NPC: ' + update.npcId });
    return { valid: issues.length === 0, issues };
  }
}

