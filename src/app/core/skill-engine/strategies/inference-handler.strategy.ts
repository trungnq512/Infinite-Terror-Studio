import {
  CandidateCapability,
  CharacterInferenceContext,
  SixAttributesVector,
} from '../models/skill-engine.models';
import { HUMAN_CAPABILITY_ONTOLOGY } from '../ontology/human-capability-ontology';

export class CapabilityInferenceStrategy {
  /**
   * Infers plausible candidate capabilities for Phase 1 based on character context.
   */
  public static inferCandidateCapabilities(
    charContext: CharacterInferenceContext
  ): CandidateCapability[] {
    const candidates: CandidateCapability[] = [];
    const occ = (charContext.occupation || '').toLowerCase();
    const bg = `${charContext.background || ''} ${charContext.bgOrigin || ''}`.toLowerCase();
    const talents = (charContext.humanTalents || '').toLowerCase();

    // 1. Occupation-based Capability Inference
    if (occ.includes('bác sĩ') || occ.includes('y tế') || occ.includes('paramedic') || occ.includes('y tá')) {
      candidates.push({
        name: 'Sơ cứu chấn thương & Cầm máu dã chiến',
        type: 'SKILL',
        category: 'TECHNICAL',
        description: 'Khả năng chẩn đoán chấn thương, cầm máu khẩn cấp và ổn định dấu hiệu sinh tồn.',
        evidence: [`Nghề nghiệp: ${charContext.occupation}`, 'Đào tạo y tế lâm sàng chuyên nghiệp'],
        suggestedProficiency: 'PROFICIENT',
        suggestedPotential: 'EXPERT',
      });
    }

    if (
      occ.includes('lập trình') ||
      occ.includes('kỹ sư') ||
      occ.includes('cntt') ||
      occ.includes('software') ||
      occ.includes('hacker')
    ) {
      candidates.push({
        name: 'Lập trình & Phân tích hệ thống dữ liệu',
        type: 'SKILL',
        category: 'TECHNICAL',
        description: 'Khả năng đọc hiểu cấu trúc mã nguồn, phân tích thuật toán và khai thác lỗ hổng phần mềm.',
        evidence: [`Nghề nghiệp: ${charContext.occupation}`, 'Chuyên môn phần mềm và xử lý dữ liệu'],
        suggestedProficiency: 'PROFICIENT',
        suggestedPotential: 'EXPERT',
      });
    }

    if (
      occ.includes('lính') ||
      occ.includes('quân nhân') ||
      occ.includes('cảnh sát') ||
      occ.includes('sát thủ') ||
      occ.includes('đánh thuê')
    ) {
      candidates.push({
        name: 'Tháo lắp & Bảo trì vũ khí cơ khí',
        type: 'SKILL',
        category: 'TECHNICAL',
        description: 'Khả năng kiểm tra, bảo trì, tháo lắp và xử lý sự cố kẹt đạn vũ khí nóng.',
        evidence: [`Nghề nghiệp: ${charContext.occupation}`, 'Huấn luyện kỹ thuật quân sự thực chiến'],
        suggestedProficiency: 'PROFICIENT',
        suggestedPotential: 'EXPERT',
      });
      candidates.push({
        name: 'Bắn súng dã chiến & Kiểm soát độ nảy',
        type: 'SKILL',
        category: 'PHYSICAL',
        description: 'Kỹ năng giữ vững tư thế, siết cò và kiểm soát độ nảy khi xạ kích dưới áp lực.',
        evidence: [`Nghề nghiệp: ${charContext.occupation}`, 'Rèn luyện xạ kích trường bắn'],
        suggestedProficiency: 'COMPETENT',
        suggestedPotential: 'EXPERT',
      });
    }

    if (occ.includes('thợ máy') || occ.includes('cơ khí') || occ.includes('sửa chữa')) {
      candidates.push({
        name: 'Bảo trì & Chế tác cơ khí ứng biến',
        type: 'SKILL',
        category: 'TECHNICAL',
        description: 'Thao tác tháo lắp, khắc phục hỏng hóc máy móc và chế tác dụng cụ thay thế.',
        evidence: [`Nghề nghiệp: ${charContext.occupation}`, 'Kinh nghiệm xưởng cơ khí'],
        suggestedProficiency: 'PROFICIENT',
        suggestedPotential: 'EXPERT',
      });
    }

    // 2. Talent-driven Inference
    if (
      talents.includes('nhạy') ||
      talents.includes('thính') ||
      talents.includes('nghe') ||
      talents.includes('âm thanh')
    ) {
      candidates.push({
        name: 'Thính giác phân giải cao',
        type: 'CAPABILITY',
        category: 'SENSORY',
        description: 'Khả năng phân biệt cao độ, tiếng bước chân và nguồn âm trong môi trường phức tạp.',
        evidence: [`Tài năng đời thường: ${charContext.humanTalents}`],
        suggestedProficiency: 'COMPETENT',
        suggestedPotential: 'MASTER',
        rarity: 'RARE',
      });
    }

    if (
      talents.includes('mùi') ||
      talents.includes('khứu giác') ||
      talents.includes('ngửi')
    ) {
      candidates.push({
        name: 'Khứu giác vi thể sinh học',
        type: 'CAPABILITY',
        category: 'PERCEPTUAL',
        description: 'Khả năng phân biệt vết mùi hóa chất và bài tiết mồ hôi căng thẳng.',
        evidence: [`Tài năng đời thường: ${charContext.humanTalents}`],
        suggestedProficiency: 'COMPETENT',
        suggestedPotential: 'EXPERT',
        rarity: 'RARE',
      });
    }

    if (
      talents.includes('quan sát') ||
      talents.includes('tinh mắt') ||
      talents.includes('sắc sảo') ||
      talents.includes('biểu cảm')
    ) {
      candidates.push({
        name: 'Quan sát vi biểu cảm & Nhận diện nói dối',
        type: 'CAPABILITY',
        category: 'BEHAVIORAL',
        description: 'Khả năng nhận biết các biến đổi nhỏ trên cơ mặt, ánh mắt và nhịp thở.',
        evidence: [`Tài năng đời thường: ${charContext.humanTalents}`],
        suggestedProficiency: 'COMPETENT',
        suggestedPotential: 'EXPERT',
        rarity: 'UNCOMMON',
      });
    }

    if (
      talents.includes('nhớ') ||
      talents.includes('bản đồ') ||
      talents.includes('địa hình') ||
      talents.includes('không gian')
    ) {
      candidates.push({
        name: 'Trí nhớ không gian cấu trúc',
        type: 'CAPABILITY',
        category: 'MEMORY',
        description: 'Ghi nhớ sơ đồ góc khuất, tuyến đường và lối thoát hiểm một cách nhanh chóng.',
        evidence: [`Tài năng đời thường: ${charContext.humanTalents}`],
        suggestedProficiency: 'COMPETENT',
        suggestedPotential: 'EXPERT',
        rarity: 'UNCOMMON',
      });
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
