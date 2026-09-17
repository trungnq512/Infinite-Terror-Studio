import { NewbieEntityModel, CharacterProfileUtil } from '../models/character-profile.models.js';
import { NpcStatus } from '../../app/core/models/NPC.js';

export interface NewbieData extends Partial<NewbieEntityModel> {
  entityId?: string;
  npcId?: string;
  appearance: string;
  name: string;
  age: number;
  occupation: string;
  background: string;
  talent: string;
  status: NpcStatus;
  isNameKnown: boolean;
  isDetailsKnown: boolean;
}

export interface ScenarioGuideData {
  guideName: string;
  guideDesc: string;
  worldName: string;
  location: string;
  worldRole?: string;
  context: string;
}

export class SquadPipelineService {
  /**
   * Normalizes the guide's perceived name to be a natural demographic/stranger description.
   * Strictly removes any leaks of "phục chế" / "reconstructed" so the player does not know this secret.
   */
  public static sanitizeGuideName(scenario: ScenarioGuideData): void {
    if (!scenario) return;
    const nameLower = (scenario.guideName || '').toLowerCase();
    const descLower = (scenario.guideDesc || '').toLowerCase();
    const bannedTitles = ['dẫn đường', 'cựu binh bí ẩn', 'guide', 'người dẫn đường', 'phục chế', 'reconstruct', 'bản sao', 'snapshot'];
    
    if (!scenario.guideName || bannedTitles.some(banned => nameLower.includes(banned))) {
      scenario.guideName = 'Người đàn ông sẹo';
    }

    if (bannedTitles.some(banned => descLower.includes(banned))) {
      scenario.guideDesc = 'Cựu binh từng trải qua các thế giới luân hồi trước đó, ánh mắt sắc bén và luôn cảnh giác.';
    }
  }

  /**
   * Sanitizes newcomer list to ensure anonymous stranger status at start.
   * Maps entityId and npcId consistently to squad teammates while retaining full private identity.
   */
  public static sanitizeNewbies(newbies: Array<NewbieData | any>): NewbieData[] {
    if (!Array.isArray(newbies)) return [];

    return newbies.map((n, idx) => {
      const unified: NewbieEntityModel = CharacterProfileUtil.unifyNewbie(n, idx);
      return {
        ...unified,
        entityId: unified.entityId,
        npcId: unified.npcId,
        name: unified.name,
        appearance: unified.appearance,
        age: unified.age,
        occupation: unified.occupation,
        background: unified.background,
        talent: unified.talent,
        status: unified.status,
        isNameKnown: unified.isNameKnown,
        isDetailsKnown: unified.isDetailsKnown,
      };
    });
  }
}

