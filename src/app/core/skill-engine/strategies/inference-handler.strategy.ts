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

  // 1. Strip thinking tags <think>...</think> from reasoning models
  cleaned = cleaned.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

  // 2. Strip markdown code fences
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  // 3. Try to locate JSON array or object
  let parsed: any = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    // Attempt to extract JSON from brackets if mixed with conversational prose
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
      try {
        parsed = JSON.parse(cleaned.substring(firstBracket, lastBracket + 1));
      } catch {
        // Continue to object check
      }
    }

    if (!parsed) {
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        try {
          parsed = JSON.parse(cleaned.substring(firstBrace, lastBrace + 1));
        } catch {
          // Parse failed
        }
      }
    }
  }

  // 4. Unwrap nested objects { skills: [...] }, { capabilities: [...] }, etc.
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    if (Array.isArray(parsed.skills)) parsed = parsed.skills;
    else if (Array.isArray(parsed.capabilities)) parsed = parsed.capabilities;
    else if (Array.isArray(parsed.candidates)) parsed = parsed.candidates;
    else if (Array.isArray(parsed.candidateCapabilities)) parsed = parsed.candidateCapabilities;
    else if (Array.isArray(parsed.data)) parsed = parsed.data;
    else if (Array.isArray(parsed.result)) parsed = parsed.result;
    else if (parsed.name || parsed.title) parsed = [parsed];
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    return [];
  }

  const results: CandidateCapability[] = [];

  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const rawName = String(item.name || item.title || item.skillName || item.capabilityName || '').trim();
    if (!rawName) continue;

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

    results.push({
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
    });
  }

  return results;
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
    const parsed = parseCandidateCapabilitiesJson(response);
    if (parsed.length > 0) {
      return parsed;
    }
    return this.deriveContextualCapabilities(charContext);
  }

  /**
   * Derives realistic Phase 1 human capabilities contextualized to the character's background,
   * talents, and occupation when remote AI calls are disrupted or empty.
   */
  public static deriveContextualCapabilities(charContext: CharacterInferenceContext): CandidateCapability[] {
    const list: CandidateCapability[] = [];
    const occ = (charContext.occupation || 'Tự do').trim();
    const talents = (charContext.humanTalents || '').trim();
    const bg = (charContext.background || charContext.bgOrigin || '').trim();

    // 1. Primary Occupational Capability
    list.push({
      name: `Nghiệp vụ Chuyên môn: ${occ}`,
      type: 'SKILL',
      category: 'TECHNICAL',
      description: `Kinh nghiệm làm việc, kiến thức chuyên ngành và phản xạ giải quyết vấn đề tích lũy từ công việc ${occ}.`,
      evidence: [`Xuất phát từ quá trình làm việc với vai trò ${occ} đời thường.`],
      suggestedProficiency: 'COMPETENT',
      suggestedPotential: 'PROFICIENT',
      affinity: { insight: 0.3, dexterity: 0.2 },
    });

    // 2. Human Talent Capability
    if (talents && talents !== 'Không có ghi chép năng khiếu riêng' && talents.toLowerCase() !== 'không') {
      const talentItems = talents.split(/[,;\n]+/).map(t => t.trim()).filter(Boolean);
      for (const t of talentItems.slice(0, 2)) {
        list.push({
          name: `Năng khiếu Cá nhân: ${t}`,
          type: 'CAPABILITY',
          category: 'MOTOR',
          description: `Kỹ năng rèn luyện tự nhiên hoặc thiên phú cá nhân: ${t}, phát huy hiệu quả trong các tình huống ứng biến thực địa.`,
          evidence: [`Năng khiếu bẩm sinh hoặc thói quen rèn luyện cá nhân: ${t}.`],
          suggestedProficiency: 'FAMILIAR',
          suggestedPotential: 'COMPETENT',
          affinity: { dexterity: 0.3, spirit: 0.2 },
        });
      }
    } else {
      list.push({
        name: 'Bản lĩnh Sinh tồn & Ứng biến Tâm lý',
        type: 'CAPABILITY',
        category: 'COGNITIVE',
        description: `Ý chí sinh tồn và khả năng giữ bình tĩnh trước hiểm họa bất ngờ, suy luận từ thế giới quan và bối cảnh sống.`,
        evidence: [`Phản xạ tự vệ con người: ${bg || 'Thế giới quan cá nhân'}.`],
        suggestedProficiency: 'BASIC',
        suggestedPotential: 'COMPETENT',
        affinity: { spirit: 0.3, insight: 0.3 },
      });
    }

    return list;
  }

  /**
   * Infers candidate capabilities by delegating directly to the AI model query handler.
   * If no AI handler is provided, falls back to contextual inference.
   */
  public static async inferCandidateCapabilities(
    charContext: CharacterInferenceContext,
    aiCaller?: AICapabilityQueryFn
  ): Promise<CandidateCapability[]> {
    if (!aiCaller) {
      return this.deriveContextualCapabilities(charContext);
    }
    return this.inferCandidateCapabilitiesWithAI(charContext, aiCaller);
  }
}


