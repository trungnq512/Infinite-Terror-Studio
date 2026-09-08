import {
  CandidateCapability,
  CapabilityCategory,
  CharacterInferenceContext,
} from '../models/skill-engine.models.js';

const SKILL_DICTIONARY: Array<{
  keywords: string[];
  name: string;
  category: CapabilityCategory;
  description: string;
}> = [
  {
    keywords: ['bác sĩ', 'y tá', 'y học', 'sơ cứu', 'cứu thương', 'y dược', 'bệnh viện', 'doctor', 'nurse', 'medicine', 'first aid', 'thú y'],
    name: 'Y học Dã chiến & Cấp cứu Sinh tồn',
    category: 'TECHNICAL',
    description: 'Năng lực chẩn đoán lâm sàng nhanh, băng bó vết thương, khử trùng và sơ cứu dập tắt các chấn thương chí mạng trong môi trường chiến đấu dã ngoại.'
  },
  {
    keywords: ['bắn súng', 'xạ thủ', 'bắn cung', 'xạ kích', 'bắn', 'súng', 'gun', 'archery', 'shooting', 'marksman', 'cung'],
    name: 'Phản xạ Xạ kích & Cân bằng Khí lực',
    category: 'MARTIAL',
    description: 'Phản xạ ổn định bả vai, kiểm soát nhịp thở dồn dập và căn góc lệch tâm lý để đạt độ chính xác tối ưu khi sử dụng vũ khí tầm xa.'
  },
  {
    keywords: ['võ', 'cận chiến', 'boxing', 'karate', 'taekwondo', 'đấm', 'đá', 'martial', 'combat', 'melee', 'sát thủ', 'assassin', 'vật lộn'],
    name: 'Kỹ năng Cận chiến & Triệt hạ Quân dụng',
    category: 'MARTIAL',
    description: 'Bộ pháp cận chiến linh hoạt, kỹ thuật cận thân vật lộn, triệt hạ đối phương bằng các đòn hiểm hiểm hóc và kiểm soát khoảng cách vật lý.'
  },
  {
    keywords: ['quan sát', 'nhạy bén', 'thính giác', 'thấy', 'nhìn', 'nghe', 'phát hiện', 'nhạy cảm', 'sensory', 'observation', 'hearing', 'âm thanh'],
    name: 'Cảnh giác Bối cảnh & Thính giác Nhạy bén',
    category: 'SENSORY',
    description: 'Khả năng thu nhận sóng âm tần số thấp, nhạy bén phát hiện các thay đổi bất thường về ánh sáng, bóng tối và chuyển động ẩn nấp xung quanh.'
  },
  {
    keywords: ['chạy', 'thể lực', 'điền kinh', 'bền bỉ', 'leo núi', 'dẻo dai', 'running', 'athletics', 'stamina', 'endurance', 'bơi'],
    name: 'Sức bền Kháng áp & Điều hòa Thể chất',
    category: 'PHYSICAL',
    description: 'Khả năng duy trì nhịp tim ổn định khi gắng sức kéo dài, tối ưu lượng oxy trong cơ thể để chống chịu mệt mỏi và bứt tốc sinh tồn.'
  },
  {
    keywords: ['kỹ sư', 'cơ khí', 'sửa chữa', 'chế tạo', 'hacker', 'máy tính', 'lập trình', 'điện thoại', 'điện', 'engineer', 'mechanic', 'repair'],
    name: 'Cơ điện Khôi phục & Kỹ thuật Thiết bị',
    category: 'TECHNICAL',
    description: 'Tri thức phân tích sơ đồ mạch điện dã chiến, khôi phục hệ thống cơ khí hư hại và chế tạo hoặc tái sử dụng linh kiện hỏng hóc.'
  },
  {
    keywords: ['lái xe', 'phi công', 'tài xế', 'điều khiển', 'driving', 'pilot', 'driver', 'lái'],
    name: 'Kỹ thuật Điều khiển Phương tiện Địa hình',
    category: 'MOTOR',
    description: 'Phản xạ cầm lái tuyệt vời trên mọi địa hình phức tạp, khả năng ứng biến với các sự cố động cơ và trượt bánh trong thảm họa.'
  },
  {
    keywords: ['tâm lý', 'thuyết phục', 'đàm phán', 'lãnh đạo', 'leader', 'psychology', 'persuasion', 'negotiation', 'nói chuyện'],
    name: 'Thuật Lãnh đạo & Động viên Tập thể',
    category: 'SOCIAL',
    description: 'Kỹ năng trấn an tâm lý đám đông, phân tích hành vi biểu cảm để thuyết phục, đàm phán hoặc tổ chức dẫn dắt tiểu đội qua khủng hoảng.'
  },
  {
    keywords: ['ẩn nấp', 'ám sát', 'lẻn', 'ngụy trang', 'stealth', 'camo', 'infiltration', 'trốn'],
    name: 'Ngụy trang Môi trường & Bộ pháp Ẩn nấp',
    category: 'MOTOR',
    description: 'Kỹ thuật ẩn giấu hơi thở, hòa mình vào bóng tối và di chuyển không phát ra tiếng động trên các bề mặt phức tạp.'
  }
];

export class CapabilityInferenceStrategy {
  /**
   * Helper to format raw text beautifully as a professional survival skill if no dict keyword matches.
   */
  private static formatAestheticSkill(rawText: string, isOccupation: boolean): { name: string; description: string; category: CapabilityCategory } {
    const clean = rawText.trim();
    const lower = clean.toLowerCase();
    
    // Check against dictionary first
    for (const item of SKILL_DICTIONARY) {
      if (item.keywords.some(kw => lower.includes(kw))) {
        return {
          name: item.name,
          category: item.category,
          description: item.description
        };
      }
    }

    // Default formatting if not matched in dict
    if (isOccupation) {
      return {
        name: `Nghiệp vụ ${clean} Chuyên sâu`,
        category: 'TECHNICAL',
        description: `Hệ thống hóa toàn bộ tri thức thực tiễn và kỹ năng nghiệp vụ chuyên nghiệp của ngành nghề "${clean}" áp dụng tối ưu vào các tình huống sinh tồn dã chiến.`
      };
    } else {
      return {
        name: `Bản năng ${clean} Thực chiến`,
        category: 'COGNITIVE',
        description: `Năng lực phản xạ nhạy bén và kỹ năng thực tiễn có được từ năng khiếu bẩm sinh hoặc tích lũy đặc biệt trong đời sống: ${clean}.`
      };
    }
  }

  /**
   * Infers plausible candidate capabilities for Phase 1 based on character context.
   */
  public static inferCandidateCapabilities(
    charContext: CharacterInferenceContext
  ): CandidateCapability[] {
    const candidates: CandidateCapability[] = [];

    // 1. Occupation-based dynamic inference
    if (charContext.occupation && charContext.occupation.trim()) {
      const formatted = this.formatAestheticSkill(charContext.occupation, true);
      candidates.push({
        name: formatted.name,
        type: 'SKILL',
        category: formatted.category,
        description: formatted.description,
        evidence: [`Nghề nghiệp: ${charContext.occupation}`],
        suggestedProficiency: 'PROFICIENT',
        suggestedPotential: 'EXPERT',
      });
    }

    // 2. Talent-based dynamic inference
    if (charContext.humanTalents && charContext.humanTalents.trim()) {
      const talentsList = charContext.humanTalents
        .split(/[.\n,;]+/)
        .map((t) => t.trim())
        .filter((t) => t.length > 1);

      for (const talent of talentsList) {
        const formatted = this.formatAestheticSkill(talent, false);
        candidates.push({
          name: formatted.name,
          type: 'CAPABILITY',
          category: formatted.category,
          description: formatted.description,
          evidence: [`Tài năng bẩm sinh: ${talent}`],
          suggestedProficiency: 'COMPETENT',
          suggestedPotential: 'EXPERT',
        });
      }
    }

    // 3. Fallback: Always ensure at least one baseline human capability
    if (candidates.length === 0) {
      candidates.push({
        name: 'Quan sát & Nhận diện quy luật bối cảnh',
        type: 'CAPABILITY',
        category: 'COGNITIVE',
        description: 'Khả năng tập trung quan sát các chi tiết nổi bật trong môi trường sống.',
        evidence: ['Bản năng sinh tồn con người bình thường'],
        suggestedProficiency: 'BASIC',
        suggestedPotential: 'COMPETENT',
      });
    }

    return candidates;
  }
}

