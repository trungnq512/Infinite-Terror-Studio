export interface NewbieData {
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
   */
  public static sanitizeGuideName(scenario: ScenarioGuideData): void {
    if (!scenario) return;
    const nameLower = (scenario.guideName || '').toLowerCase();
    const bannedTitles = ['trương kiệt', 'dẫn đường', 'cựu binh bí ẩn', 'guide', 'người dẫn đường'];
    
    if (!scenario.guideName || bannedTitles.some(banned => nameLower.includes(banned))) {
      scenario.guideName = 'Người đàn ông trung niên';
    }
  }

  /**
   * Sanitizes newcomer list to ensure anonymous stranger status at start.
   */
  public static sanitizeNewbies(newbies: NewbieData[]): NewbieData[] {
    if (!Array.isArray(newbies)) return [];

    return newbies.map(n => ({
      ...n,
      appearance: n.appearance || 'Một người lạ ngơ ngác',
      name: n.name || 'Người lạ',
      age: n.age || 25,
      occupation: n.occupation || 'Dân thường',
      background: n.background || 'Không rõ',
      talent: n.talent || 'Không có năng khiếu đặc biệt',
      status: n.status || 'active',
      isNameKnown: false,
      isDetailsKnown: false,
    }));
  }
}
