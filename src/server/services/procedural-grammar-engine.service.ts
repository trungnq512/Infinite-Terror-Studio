export interface ProceduralTitle {
  title: string;
  category: 'survival' | 'combat' | 'tactical' | 'special';
  description: string;
}

export interface ProceduralItem {
  name: string;
  kind: 'item' | 'quest' | 'medical' | 'weapon' | 'utility';
  description: string;
  rarity: 'F' | 'D' | 'C' | 'B' | 'A' | 'S';
}

export interface ProceduralEvent {
  title: string;
  type: 'hazard' | 'opportunity' | 'anomaly' | 'combat_trigger';
  impactDescription: string;
  threatLevel: 'Low' | 'Medium' | 'High' | 'Extreme';
}

export interface ProceduralGodAnnouncement {
  announcementText: string;
  severity: 'info' | 'warning' | 'critical' | 'reward';
}

export interface ProceduralPackage {
  proceduralTitles: ProceduralTitle[];
  proceduralItems: ProceduralItem[];
  proceduralEvents: ProceduralEvent[];
  godAnnouncements: ProceduralGodAnnouncement[];
}

/**
 * Tracery-style Grammar expansion engine for non-AI procedural generation.
 * Generates titles, item names, environmental events, and God System dialogue instantly without API latency.
 */
export class ProceduralGrammarEngineService {
  private static readonly TITLE_PREFIXES = [
    'Bậc Thầy', 'Kẻ Thách Thức', 'Thợ Săn', 'Tiên Phong', 'Bóng Ma',
    'Kẻ Giữ Lửa', 'Thánh Nữ', 'Sát Thủ', 'Hộ Vệ', 'Kẻ Sống Sót'
  ];

  private static readonly TITLE_SUBJECTS = [
    'Sinh Tồn', 'Băng Giá', 'Huyết Thanh', 'Vùng Đất Chết', 'Bóng Đêm',
    'Chủ Thần', 'Đột Biến', 'Cơ Khí Hóa', 'Chiều Không Gian', 'Sương Mù'
  ];

  private static readonly TITLE_SUFFIXES = [
    'Cực Hạn', 'Cấp B', 'Tối Cao', 'Vô Danh', 'Bất Tử', 'Tái Sinh'
  ];

  private static readonly ITEM_PREFIXES = [
    'Huyết Thanh', 'Ống Dẫn', 'Thẻ Từ', 'Mặt Nạ Lọc Độc', 'Liều Tiêm',
    'Đèn Pin Tần Số', 'Mạch Vi Xử Lý', 'Súng Phóng Điện', 'Dao Phẫu Thuật', 'Băng Ép'
  ];

  private static readonly ITEM_ADJECTIVES = [
    'Sinh Học', 'Plasma', 'Đột Biến', 'Chống Axit', 'Dự Phòng',
    'Quân Sự', 'Khẩn Cấp', 'Gia Cố', 'Tế Bào X-99', 'Cơ Khí'
  ];

  private static readonly EVENT_HAZARDS = [
    'Rò rỉ khí độc hóa chất',
    'Mưa axit sinh học bất ngờ',
    'Sóng âm tần số cao gây chóng mặt',
    'Tấm chắn năng lượng bị sụt áp',
    'Đội tuần tra quái vật đột biến tiến gần',
    'Hệ thống thông gió bị kẹt vỡ'
  ];

  private static getRandomElement<T>(array: T[]): T {
    return array[Math.floor(Math.random() * array.length)];
  }

  /**
   * Generates a batch of procedural titles, items, events, and God System dialogue templates.
   */
  public static generateProceduralPackage(context: {
    worldName?: string;
    location?: string;
    dangerLevel?: string;
    turnSeq?: number;
  } = {}): ProceduralPackage {
    const loc = context.location || 'Khu vực hiện tại';
    const isHighDanger = (context.dangerLevel || '').toLowerCase().includes('high') || (context.dangerLevel || '').toLowerCase().includes('extreme');

    // 1. Generate Titles
    const title1 = `${this.getRandomElement(this.TITLE_PREFIXES)} ${this.getRandomElement(this.TITLE_SUBJECTS)}`;
    const title2 = `${this.getRandomElement(this.TITLE_PREFIXES)} ${this.getRandomElement(this.TITLE_SUBJECTS)} ${this.getRandomElement(this.TITLE_SUFFIXES)}`;

    const proceduralTitles: ProceduralTitle[] = [
      {
        title: title1,
        category: 'survival',
        description: `Danh hiệu sinh tồn đạt được khi vượt qua biến cố tại ${loc}.`
      },
      {
        title: title2,
        category: 'tactical',
        description: `Danh hiệu chiến thuật chứng nhận khả năng phản ứng cực hạn.`
      }
    ];

    // 2. Generate Items
    const item1Name = `${this.getRandomElement(this.ITEM_PREFIXES)} ${this.getRandomElement(this.ITEM_ADJECTIVES)}`;
    const item2Name = `${this.getRandomElement(this.ITEM_PREFIXES)} ${this.getRandomElement(this.ITEM_ADJECTIVES)}`;

    const proceduralItems: ProceduralItem[] = [
      {
        name: item1Name,
        kind: 'item',
        description: `Vật phẩm cơ khí/sinh học có thể tìm thấy tại ${loc}, trợ giúp hồi phục thể lực hoặc phòng độc.`,
        rarity: isHighDanger ? 'C' : 'D'
      },
      {
        name: item2Name,
        kind: 'quest',
        description: `Đạo cụ nhiệm vụ chứa thông tin hoặc chìa khóa mở rộng khu vực tiếp theo.`,
        rarity: 'C'
      }
    ];

    // 3. Generate Events
    const selectedHazard = this.getRandomElement(this.EVENT_HAZARDS);
    const proceduralEvents: ProceduralEvent[] = [
      {
        title: selectedHazard,
        type: 'hazard',
        impactDescription: `Tác động trực tiếp lên khu vực ${loc}, đòi hỏi người chơi phản ứng ngay lập tức.`,
        threatLevel: isHighDanger ? 'High' : 'Medium'
      }
    ];

    // 4. Generate God System Announcements
    const godAnnouncements: ProceduralGodAnnouncement[] = [
      {
        announcementText: `[Chủ Thần / God System]: Phát hiện biến cố ngẫu nhiên: "${selectedHazard}" tại ${loc}. Thời gian phản ứng có hạn!`,
        severity: isHighDanger ? 'critical' : 'warning'
      }
    ];

    return {
      proceduralTitles,
      proceduralItems,
      proceduralEvents,
      godAnnouncements
    };
  }

  /**
   * Builds prompt directive block instructing AI to recognize & incorporate procedural elements.
   */
  public static buildProceduralDirective(pkg: ProceduralPackage): string {
    return `[HỆ THỐNG QUY TẮC THỦ TỤC & GRAMMAR NON-AI (PROCEDURAL GRAMMAR DIRECTIVE)]:
Các yếu tố thủ tục sau đây đã được hệ thống Non-AI (Tracery Engine) sinh tự động và cam kết tính nhất quán. AI BẮT BUỘC nhận thức đầy đủ thông tin này và lồng ghép tự nhiên vào bài viết (prose):

1. DANH HIỆU THỦ TỤC CÓ THỂ NHẬN ĐƯỢC:
${pkg.proceduralTitles.map(t => `- Danh hiệu: "${t.title}" (${t.category}) -> ${t.description}`).join('\n')}

2. VẬT PHẨM / ĐẠO CỤ THỦ TỤC XUẤT HIỆN TRONG KHU VỰC:
${pkg.proceduralItems.map(i => `- Vật phẩm: "${i.name}" [Phẩm cấp ${i.rarity}] -> ${i.description}`).join('\n')}

3. BIẾN CỐ MÔI TRƯỜNG NGẪU NHIÊN (PROCEDURAL EVENT):
${pkg.proceduralEvents.map(e => `- Biến cố: "${e.title}" [Mức độ nguy hiểm: ${e.threatLevel}] -> ${e.impactDescription}`).join('\n')}

4. THÔNG BÁO CHỦ THẦN ĐÃ CHUẨN HÓA:
${pkg.godAnnouncements.map(g => `- ${g.announcementText}`).join('\n')}

QUY TẮC TÍCH HỢP CHO AI:
- Bắt buộc thừa nhận sự tồn tại của các vật phẩm/biến cố trên nếu hành động của người chơi tương tác tới khu vực.
- Tuyệt đối không tự sửa tên vật phẩm thủ tục đã được ấn định. Tuân thủ tuyệt đối các quy tắc hệ thống.`;
  }
}
