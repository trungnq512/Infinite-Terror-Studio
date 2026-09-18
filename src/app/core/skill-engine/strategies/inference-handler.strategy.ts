import {
  CandidateCapability,
  CapabilityCategory,
  CharacterInferenceContext,
} from '../models/skill-engine.models.js';

export type AICapabilityQueryFn = (prompt: string, systemInstruction?: string) => Promise<string>;

function parseCandidateCapabilitiesJson(text: string): CandidateCapability[] {
  if (!text || typeof text !== 'string') {
    return [];
  }
  let cleaned = text.trim();
  if (!cleaned || cleaned === 'undefined' || cleaned === 'null') {
    return [];
  }
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
    cleaned = cleaned.substring(firstBracket, lastBracket + 1);
  }

  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    return [];
  }

  return parsed.map((item: any) => {
    const rawName = String(item.name || item.title || '').trim();
    if (!rawName) {
      throw new Error('Kỹ năng từ AI thiếu tên định danh (name).');
    }

    const category: CapabilityCategory = [
      'TECHNICAL',
      'MARTIAL',
      'SENSORY',
      'PHYSICAL',
      'MOTOR',
      'SOCIAL',
      'COGNITIVE',
    ].includes(item.category)
      ? item.category
      : 'TECHNICAL';

    return {
      name: rawName,
      type: item.type === 'CAPABILITY' ? 'CAPABILITY' : 'SKILL',
      category,
      description: String(item.description || item.summary || '').trim() || `Kỹ năng chuyên môn ${rawName}`,
      evidence: Array.isArray(item.evidence) && item.evidence.length > 0
        ? item.evidence.map((e: any) => String(e))
        : [`Suy luận từ hồ sơ nhân vật: ${rawName}`],
      suggestedProficiency: item.suggestedProficiency || 'BASIC',
      suggestedPotential: item.suggestedPotential || 'COMPETENT',
      affinity: item.affinity && typeof item.affinity === 'object' ? item.affinity : undefined,
    };
  });
}

export class CapabilityInferenceStrategy {
  /**
   * Always queries the AI model to define skills and capabilities dynamically based on character context.
   * Assumes nothing and strictly forbids any hardcoded dictionaries, canned keywords, or runtime fallbacks.
   */
  public static async inferCandidateCapabilitiesWithAI(
    charContext: CharacterInferenceContext,
    aiCaller: AICapabilityQueryFn
  ): Promise<CandidateCapability[]> {
    if (!aiCaller) {
      throw new Error(
        '[CapabilityInferenceStrategy] Bắt buộc phải cung cấp AI query handler. Không cho phép fallback cố định.'
      );
    }

    const promptText = `Phân tích toàn diện hồ sơ nhân vật để suy luận và định nghĩa chính xác danh sách các kỹ năng/năng lực thực tế (Phase 1 Human Capabilities):
- Tên nhân vật: ${charContext.name}
- Độ tuổi: ${charContext.age}
- Nghề nghiệp / Thân phận: ${charContext.occupation || 'Tự do'}
- Bối cảnh xuất thân: ${charContext.background || charContext.bgOrigin || 'Chưa rõ'}
- Tính cách & Phong cách: ${charContext.bgPersonality || 'Bình thường'}
- Bước ngoặt cuộc đời: ${charContext.bgTurningPoint || 'Chưa rõ'}
- Năng khiếu / Tài năng bẩm sinh: ${charContext.humanTalents || 'Không có ghi chép năng khiếu riêng'}
- Chỉ số thể chất & trí tuệ: ${JSON.stringify(charContext.attributes || {})}

QUY TẮC BẮT BUỘC:
1. Suy luận và định nghĩa từ 1 đến 4 kỹ năng sinh tồn thực tế chuyên sâu phản ánh trực tiếp nghề nghiệp, tài năng và chỉ số.
2. Đây là Phase 1 người thường trong Vô Hạn Khủng Bố, tuyệt đối KHÔNG sáng tạo phép thuật, siêu năng lực hay dị năng.
3. Không sử dụng tên chung chung như "Quan sát", "Biết sơ cứu"; hãy dùng tên mang tính nghiệp vụ và phản xạ sinh tồn (ví dụ: "Phản xạ Xạ kích & Phân tích Đạn đạo", "Y học Dã chiến & Cấp cứu Chấn thương").
4. Trả về đúng định dạng JSON Array chứa các CandidateCapability:
[
  {
    "name": "Tên kỹ năng",
    "type": "SKILL" | "CAPABILITY",
    "category": "TECHNICAL" | "MARTIAL" | "SENSORY" | "PHYSICAL" | "MOTOR" | "SOCIAL" | "COGNITIVE",
    "description": "Mô tả cơ chế vận hành, tác dụng và giá trị chiến thuật trong môi trường sinh tồn dã chiến.",
    "evidence": ["Căn cứ cụ thể từ nghề nghiệp, tài năng hoặc quá khứ của nhân vật"],
    "suggestedProficiency": "BASIC" | "FAMILIAR" | "COMPETENT" | "PROFICIENT" | "EXPERT",
    "suggestedPotential": "COMPETENT" | "PROFICIENT" | "EXPERT" | "MASTER",
    "affinity": {
      "strength"?: number,
      "agility"?: number,
      "intelligence"?: number,
      "spirit"?: number
    }
  }
]`;

    const systemInstruction = `Bạn là Động cơ Thẩm định Năng lực Chủ Thần (Lord God Capability Inference Engine).
Bạn phải tự suy luận năng lực độc nhất cho từng nhân vật dựa trên hồ sơ thực tế.
Tuyệt đối không dùng danh sách mẫu cố định, không dùng fallback.
Chỉ trả về chuỗi JSON Array hợp lệ.`;

    const response = await aiCaller(promptText, systemInstruction);
    return parseCandidateCapabilitiesJson(response);
  }

  /**
   * Infers candidate capabilities by delegating directly to the AI model query handler.
   * If no AI handler is provided, an Error is thrown to guarantee no runtime fallback exists.
   */
  public static async inferCandidateCapabilities(
    charContext: CharacterInferenceContext,
    aiCaller?: AICapabilityQueryFn
  ): Promise<CandidateCapability[]> {
    if (!aiCaller) {
      throw new Error(
        '[CapabilityInferenceStrategy] Không có AI query handler để xác định kỹ năng. Hệ thống bắt buộc phải truy vấn AI và không chấp nhận fallback cứng.'
      );
    }
    return this.inferCandidateCapabilitiesWithAI(charContext, aiCaller);
  }
}


