export interface NewbieData {
  entityId?: string;
  npcId?: string;
  appearance: string;
  name: string;
  age: number;
  occupation: string;
  background: string;
  talent: string;
  status: 'active' | 'separated' | 'deceased';
  isNameKnown: boolean;
  isDetailsKnown: boolean;
}

export interface ScenarioGuideData {
  guideName: string;
  guideDesc: string;
  worldName: string;
  location: string;
  worldRole: string;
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
   * Maps entityId and npcId consistently to squad teammates.
   */
  public static sanitizeNewbies(newbies: NewbieData[]): NewbieData[] {
    if (!Array.isArray(newbies)) return [];

    return newbies.map((n, idx) => {
      const eid = n.entityId || n.npcId || `squad_${idx + 2}`;
      return {
        entityId: eid,
        npcId: eid,
        ...n,
        appearance: n.appearance || 'Một người lạ ngơ ngác',
        name: n.name || `Tân binh #${idx + 1}`,
        age: n.age || 25,
        occupation: n.occupation || 'Dân thường',
        background: n.background || 'Không rõ',
        talent: n.talent || 'Không có năng khiếu đặc biệt',
        status: n.status || 'active',
        isNameKnown: !!n.isNameKnown,
        isDetailsKnown: !!n.isDetailsKnown,
      };
    });
  }
}
