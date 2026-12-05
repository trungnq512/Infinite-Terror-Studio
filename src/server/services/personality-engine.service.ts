import {
  PersonalityTraits,
  PERSONALITY_TRAIT_KEYS,
  PersonalityProfile,
  EmotionalState,
  RelationshipContext,
  PersonalityContext,
  PersonalityResult,
  PersonalityValidationResult,
  InterNpcObservationContext,
  InterNpcReactionResult,
  PersonalityShiftEvent,
  PersonalityShiftResult,
  OceanDimensionKey,
  OCEAN_TRAIT_MAP,
} from '../models/personality.models.js';

export interface EvaluateReactionOptions {
  npcName?: string;
}

export class PersonalityEngineService {
  /**
   * Validates a PersonalityProfile according to strict specifications:
   * 1. Trait values must be numbers.
   * 2. Trait values must be in range [0, 100].
   * 3. No default values or fallback values allowed - missing traits are reported as errors.
   * 4. Contradictory traits are explicitly valid.
   */
  public static validateProfile(profile?: PersonalityProfile | null): PersonalityValidationResult {
    const errors: string[] = [];

    if (!profile || typeof profile !== 'object') {
      return {
        isValid: false,
        errors: ['Personality profile must be a non-null object.'],
      };
    }

    if (!profile.traits || typeof profile.traits !== 'object') {
      return {
        isValid: false,
        errors: ['Personality traits object is missing.'],
      };
    }

    for (const key of PERSONALITY_TRAIT_KEYS) {
      const val = profile.traits[key];
      if (val === undefined || val === null) {
        errors.push(`Missing trait: "${key}". Personality Engine never silently invents default values.`);
      } else if (typeof val !== 'number' || Number.isNaN(val)) {
        errors.push(`Trait "${key}" must be a number, received ${typeof val}.`);
      } else if (val < 0 || val > 100) {
        errors.push(`Trait "${key}" must be within range [0, 100], received ${val}.`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validates an EmotionalState if provided.
   */
  public static validateEmotionalState(state?: EmotionalState | null): PersonalityValidationResult {
    const errors: string[] = [];
    if (!state) return { isValid: true, errors: [] };

    const numericFields: (keyof EmotionalState)[] = ['fear', 'anger', 'stress', 'trust'];
    for (const field of numericFields) {
      const val = state[field];
      if (val !== undefined && val !== null) {
        if (typeof val !== 'number' || Number.isNaN(val)) {
          errors.push(`EmotionalState.${field} must be a number.`);
        } else if (val < 0 || val > 100) {
          errors.push(`EmotionalState.${field} must be within [0, 100], received ${val}.`);
        }
      }
    }

    return { isValid: errors.length === 0, errors };
  }

  /**
   * Validates a RelationshipContext if provided.
   */
  public static validateRelationshipContext(rel?: RelationshipContext | null): PersonalityValidationResult {
    const errors: string[] = [];
    if (!rel) return { isValid: true, errors: [] };

    const numericFields: (keyof RelationshipContext)[] = ['trust', 'affection', 'respect', 'fear'];
    for (const field of numericFields) {
      const val = rel[field];
      if (val !== undefined && val !== null) {
        if (typeof val !== 'number' || Number.isNaN(val)) {
          errors.push(`RelationshipContext.${field} must be a number.`);
        } else if (val < 0 || val > 100) {
          errors.push(`RelationshipContext.${field} must be within [0, 100], received ${val}.`);
        }
      }
    }

    return { isValid: errors.length === 0, errors };
  }

  /**
   * Evaluates an NPC's plausible reaction based on their PersonalityProfile,
   * current emotional state, relationship context, situational context, and constraints.
   * 
   * Returns behavioral tendencies, possible actions, preferred action,
   * internal conflict (if any), and constraints.
   */
  public static evaluateReaction(
    profile: PersonalityProfile,
    context: PersonalityContext,
    options?: EvaluateReactionOptions
  ): PersonalityResult {
    const validation = this.validateProfile(profile);
    if (!validation.isValid) {
      return {
        behavioralTendencies: ['Không thể đánh giá phản ứng do hồ sơ tính cách không hợp lệ.'],
        possibleActions: ['Duy trì phản ứng tiêu chuẩn dự phòng.'],
        preferredAction: 'Duy trì phản ứng tiêu chuẩn dự phòng.',
        constraints: ['Dữ liệu tính cách bị lỗi: ' + validation.errors.join(', ')],
      };
    }

    const { traits } = profile;
    const emotionalState = context.emotionalState || {};
    const relationship = context.relationship;
    const situationText = [
      context.situation || '',
      context.recentEvent || '',
      context.actorAction || '',
    ].join(' ').toLowerCase();

    // Situational triggers
    const isDisrespectOrInsult = /insult|sỉ nhục|coi thường|accuse|buộc tội|đổ lỗi|vu khống|mock|chế nhạo|disrespect|bẽ mặt|xúc phạm/i.test(situationText);
    const isSufferingOrHelp = /help|cứu|bị thương|đau đớn|suffering|xin giúp|kêu cứu|nguy hiểm|chết chóc|cầu xin/i.test(situationText);
    const isDeceptionOrDoubt = /lie|dối trá|nói dối|lừa|suspicious|nghi ngờ|giải thích|hứa hẹn|promise|chứng minh/i.test(situationText);
    const isReconciliation = /apologize|xin lỗi|tạ lỗi|làm hòa|tha thứ|chuộc lỗi|hối lỗi/i.test(situationText);
    const isRomantic = /tình cảm|tỏ tình|lãng mạn|tán tỉnh|thân mật|romantic|yêu|hôn|nắm tay/i.test(situationText);
    const isResourceRequest = /xin đạn|xin thuốc|mượn|chia sẻ|lương thực|tiếp tế|vật tư|nhường/i.test(situationText);
    const isDangerOrThreat = /tấn công|quái vật|chạy trốn|nguy cấp|zombie|đe dọa|sống còn/i.test(situationText);

    const tendencies: string[] = [];
    const possibleActions: string[] = [];
    const constraints: string[] = [];
    let internalConflict: string | undefined = undefined;
    const emotionalChanges: Partial<EmotionalState> = {};

    // 1. Pride
    if (traits.pride >= 65) {
      if (isDisrespectOrInsult) {
        tendencies.push('Nhạy cảm cao với sự coi thường/xúc phạm; tự ái bị kích động mạnh, không chấp nhận lép vế hoặc chịu nhục nhã.');
      } else {
        tendencies.push('Coi trọng danh dự và thể diện cá nhân; ngần ngại thừa nhận sai lầm.');
      }
    } else if (traits.pride <= 35) {
      tendencies.push('Ít bận tâm đến thể diện cá nhân; thoải mái thừa nhận sai sót hoặc tiếp nhận phê bình.');
    }

    // 2. Patience
    if (traits.patience >= 65) {
      tendencies.push('Bình tĩnh và kiềm chế; có sức chịu đựng cao trước áp lực, sự khiêu khích hoặc trì hoãn.');
    } else if (traits.patience <= 35) {
      tendencies.push('Dễ cáu gắt, mất kiên nhẫn khi bị chậm trễ hoặc gặp phiền toái lặp lại.');
    }

    // 3. Trustfulness & Suspicion
    if (traits.suspicion >= 65) {
      tendencies.push('Cảnh giác cao độ; săm soi động cơ ẩn giấu và những điểm bất thường trong lời nói.');
    } else if (traits.suspicion <= 35) {
      tendencies.push('Ít nghi ngờ động cơ; nhìn nhận lời nói của người khác một cách đơn giản.');
    }

    if (traits.trustfulness >= 65) {
      tendencies.push('Dễ tin cậy thiện chí ban đầu; cởi mở tiếp nhận các lời hứa và giải thích.');
    } else if (traits.trustfulness <= 35) {
      tendencies.push('Khó tin vào lời nói suông; đòi hỏi bằng chứng cụ thể trước khi tin tưởng.');
    }

    // 4. Kindness & Empathy
    if (traits.empathy >= 65) {
      if (isSufferingOrHelp) {
        tendencies.push('Nhạy cảm sâu sắc trước nỗi đau và sự sợ hãi của người khác; khó làm ngơ trước cảnh ngộ khốn cùng.');
      } else {
        tendencies.push('Có khả năng thấu cảm cao; chú ý và đặt mình vào cảm xúc của đối phương.');
      }
    } else if (traits.empathy <= 35) {
      tendencies.push('Ít bị lay chuyển bởi cảm xúc hay nỗi khổ của người khác; nhìn nhận tình huống thuần túy lý tính.');
    }

    if (traits.kindness >= 65) {
      tendencies.push('Có xu hướng đối xử nhân hậu, ân cần và hướng thiện.');
    } else if (traits.kindness <= 35) {
      tendencies.push('Thực dụng, ít bận tâm đến việc làm người tốt hay chăm sóc cảm xúc người khác.');
    }

    // 5. Honesty
    if (traits.honesty >= 65) {
      tendencies.push('Tôn trọng sự thật và minh bạch; khó chịu khi phải nói dối hoặc che đậy.');
    } else if (traits.honesty <= 35) {
      tendencies.push('Sẵn sàng dùng dối trá hoặc che giấu sự thật như một công cụ sinh tồn hữu hiệu.');
    }

    // 6. Generosity
    if (traits.generosity >= 65) {
      tendencies.push('Hào phóng; sẵn sàng san sẻ tài nguyên, đạn dược hoặc thời gian nếu khả năng cho phép.');
    } else if (traits.generosity <= 35) {
      tendencies.push('Rất giữ gìn vật tư và tài nguyên của bản thân; ngần ngại san sẻ tiếp tế sinh tồn.');
    }

    // 7. Independence
    if (traits.independence >= 65) {
      tendencies.push('Ưa thích tự chủ, độc lập giải quyết vấn đề; ngần ngại dựa dẫm hoặc xin cứu viện.');
    } else if (traits.independence <= 35) {
      tendencies.push('Thích nương tựa vào nhóm, thoải mái làm theo chỉ đạo của người khác.');
    }

    // 8. Forgiveness
    if (traits.forgiveness >= 65) {
      if (isReconciliation) {
        tendencies.push('Rộng lượng tiếp nhận lời xin lỗi; sẵn lòng cho cơ hội sửa sai và giảm bớt hiềm khích.');
      } else {
        tendencies.push('Dễ dàng bỏ qua những va chạm nhỏ nhặt.');
      }
    } else if (traits.forgiveness <= 35) {
      tendencies.push('Khó tha thứ khi bị xúc phạm hoặc bội tín; hiềm khích và đề phòng kéo dài.');
    }

    // 9. Sociability
    if (traits.sociability >= 65) {
      tendencies.push('Cởi mở giao tiếp, thích trò chuyện và kết nối với mọi người.');
    } else if (traits.sociability <= 35) {
      tendencies.push('Kiệm lời, trầm lặng, thích giữ khoảng cách an toàn.');
    }

    // 10. Romanticism & Jealousy
    if (traits.romanticism >= 65) {
      if (isRomantic) {
        tendencies.push('Diễn giải sự gắn kết tình cảm một cách duy mỹ, coi trọng cảm xúc nội tâm (nhưng không tự động chấp nhận tình cảm nếu thiếu nền tảng quan hệ).');
      } else {
        tendencies.push('Có góc nhìn tình cảm giàu chất thơ và lý tưởng.');
      }
    }

    if (traits.jealousy >= 65) {
      tendencies.push('Nhạy cảm với sự đe dọa vị trí gắn bó hoặc sự chú ý trong mối quan hệ; dễ nảy sinh bất an.');
    }

    // Emotional State Modifiers
    if ((emotionalState.stress ?? 0) >= 70) {
      tendencies.push('Căng thẳng cực độ làm suy giảm sự kiềm chế; hành vi có phần gấp gáp hoặc bộc phát hơn bình thường.');
    }
    if ((emotionalState.fear ?? 0) >= 70) {
      tendencies.push('Nỗi sợ hãi dâng cao thúc đẩy bản năng tự vệ sinh tồn lấn át các quy chuẩn xã hội.');
    }
    if ((emotionalState.anger ?? 0) >= 70) {
      tendencies.push('Cơn giận bốc lên khiến phản ứng trở nên gay gắt và trực diện.');
    }

    // Relationship Modifiers
    if (relationship) {
      if ((relationship.trust ?? 0) >= 60 && (relationship.affection ?? 0) >= 60) {
        tendencies.push('Tin tưởng và có thiện cảm với đối phương; sẵn sàng lắng nghe và bớt phòng bị.');
      } else if ((relationship.trust ?? 0) < 40) {
        tendencies.push('Cực kỳ đề phòng đối phương; xem xét từng lời nói với con mắt nghi ngờ.');
      }
    }

    // Value and Motivation Context
    if (profile.values && profile.values.length > 0) {
      tendencies.push(`Hệ giá trị cốt lõi (${profile.values.join(', ')}) định hình lằn ranh hành động.`);
    }
    if (profile.motivations && profile.motivations.length > 0) {
      tendencies.push(`Động lực hiện tại: ${profile.motivations.join('; ')}.`);
    }

    // Internal Conflict Detection
    if (traits.pride >= 65 && traits.patience >= 65 && isDisrespectOrInsult) {
      internalConflict = 'Lòng tự trọng thúc đẩy phản kháng nhưng sự kiên nhẫn ngăn cản việc leo thang xung đột tức thì.';
    } else if (traits.trustfulness >= 60 && traits.suspicion >= 60) {
      internalConflict = 'Mong muốn tin vào thiện chí giằng xé với sự đa nghi chỉ ra những điểm bất hợp lý.';
    } else if (traits.kindness >= 65 && traits.independence >= 65 && isSufferingOrHelp) {
      internalConflict = 'Lòng tốt muốn chìa tay giúp đỡ nhưng tính tự lập thôi thúc kỳ vọng người khác cũng phải tự lực cánh sinh.';
    } else if (traits.kindness >= 65 && traits.generosity <= 35 && isResourceRequest) {
      internalConflict = 'Đồng cảm với khó khăn của đối phương nhưng tính giữ của khiến bản thân không muốn san sẻ tài nguyên hạn hẹp.';
    } else if (traits.honesty >= 65 && (emotionalState.fear ?? 0) >= 65) {
      internalConflict = 'Bản tính thành thật giằng xé với nỗi sợ hiểm nguy nếu nói ra toàn bộ sự thật.';
    } else if (traits.romanticism >= 65 && traits.independence >= 65 && isRomantic) {
      internalConflict = 'Khao khát gắn kết tình cảm lý tưởng nhưng lo sợ đánh mất sự tự do và quyền tự chủ cá nhân.';
    } else if (traits.empathy >= 65 && isDangerOrThreat) {
      internalConflict = 'Muốn che chở cho người yếu thế nhưng bản năng sinh tồn cảnh báo nguy hiểm cận kề.';
    }

    // Knowledge & Reality Constraints
    if (context.knownFacts && context.knownFacts.length > 0) {
      constraints.push(`NPC chỉ hành động dựa trên những gì họ biết (${context.knownFacts.join('; ')}); tuyệt đối không có tri thức toàn tri.`);
    } else {
      constraints.push('NPC chỉ phản ứng theo tri thức quan sát trực tiếp, không biết trước tương lai hay ý đồ thầm kín của người khác.');
    }
    constraints.push('Tính cách chỉ thể hiện khuynh hướng hành vi, không ban cho NPC siêu năng lực, kỹ năng hay tài nguyên mà họ không sở hữu.');
    if (traits.generosity >= 65) {
      constraints.push('Sự hào phóng bị giới hạn bởi số lượng vật phẩm thực tế NPC đang có trong người.');
    }

    // Generate Possible Actions
    if (isDisrespectOrInsult) {
      if (traits.patience >= 65 && traits.pride >= 65) {
        possibleActions.push('Lên tiếng cảnh cáo lạnh lùng và dứt khoát, giữ vẻ tự chủ.');
        possibleActions.push('Đòi hỏi bằng chứng hoặc lời giải thích rõ ràng trước đám đông.');
        possibleActions.push('Rời khỏi cuộc đối thoại với thái độ khinh miệt nếu đối phương tiếp tục vô lễ.');
      } else if (traits.patience <= 35 && traits.pride >= 65) {
        possibleActions.push('Lập tức phản pháo gay gắt, không để bản thân chịu nhục.');
        possibleActions.push('Tiến sát đối phương và cảnh cáo trực diện với giọng điệu nảy lửa.');
      } else {
        possibleActions.push('Bình thản chất vấn lý do đối phương xúc phạm mình.');
        possibleActions.push('Lảng tránh xung đột vô nghĩa.');
      }
    } else if (isSufferingOrHelp) {
      if (traits.empathy >= 65 && traits.generosity >= 65) {
        possibleActions.push('Chủ động tiến lại kiểm tra vết thương hoặc hỗ trợ vật tư có sẵn.');
        possibleActions.push('Đề xuất phương án giúp đỡ an toàn cho cả hai.');
      } else if (traits.empathy >= 65 && traits.generosity <= 35) {
        possibleActions.push('An ủi và hướng dẫn đối phương tự sơ cứu, nhưng giữ chặt trang bị của mình.');
      } else {
        possibleActions.push('Quan sát tình hình từ xa để đánh giá mức độ rủi ro.');
        possibleActions.push('Nhắc nhở đối phương tự lo liệu để không làm chậm cả nhóm.');
      }
    } else if (isDeceptionOrDoubt) {
      if (traits.suspicion >= 65) {
        possibleActions.push('Đặt câu hỏi vặn vẹo vào chi tiết then chốt để kiểm tra tính nhất quán.');
        possibleActions.push('Lùi lại một bước, giữ khoảng cách cảnh giác.');
      } else if (traits.trustfulness >= 65) {
        possibleActions.push('Lắng nghe trọn vẹn và chấp nhận lời giải thích nếu hợp lý.');
      } else {
        possibleActions.push('Yêu cầu xem xét thêm bằng chứng trước khi quyết định tin hay không.');
      }
    } else {
      if (traits.sociability >= 65) {
        possibleActions.push('Mở lời trao đổi tự nhiên, tìm hiểu ý định của đối phương.');
        possibleActions.push('Đưa ra quan điểm cá nhân một cách cởi mở.');
      } else {
        possibleActions.push('Lắng nghe trong im lặng, chỉ lên tiếng khi thật sự cần thiết.');
        possibleActions.push('Tập trung vào nhiệm vụ hoặc việc đang làm.');
      }
    }

    // Determine Preferred Action
    const preferredAction = possibleActions.length > 0 ? possibleActions[0] : 'Tiếp tục theo dõi diễn biến tình huống.';

    // Lightweight Emotional Changes
    if (isDisrespectOrInsult && traits.pride >= 65) {
      emotionalChanges.anger = Math.min(100, (emotionalState.anger ?? 20) + 15);
      emotionalChanges.stress = Math.min(100, (emotionalState.stress ?? 20) + 10);
    }
    if (isSufferingOrHelp && traits.empathy >= 65) {
      emotionalChanges.stress = Math.min(100, (emotionalState.stress ?? 20) + 10);
    }

    if (tendencies.length === 0) {
      tendencies.push('Các xu hướng tính cách ở mức cân bằng; phản ứng chừng mực, thực tế theo diễn biến hoàn cảnh.');
    }

    return {
      emotionalChanges: Object.keys(emotionalChanges).length > 0 ? emotionalChanges : undefined,
      behavioralTendencies: tendencies.slice(0, 5),
      possibleActions,
      preferredAction,
      internalConflict,
      constraints,
    };
  }

  /**
   * Builds concise, high-density narrative guidance string for the Narrative Writer.
   */
  /**
   * Resolves the single dominant Big Five (OCEAN) core dimension for an NPC.
   * If not explicitly set, derives it from their primary personality traits.
   */
  public static resolveOceanTrait(profile: PersonalityProfile): OceanDimensionKey {
    if (profile.oceanTrait) {
      return profile.oceanTrait;
    }

    const { traits } = profile;
    if (!traits) return 'C';

    const oScore = ((traits.suspicion ?? 50) * 0.4) + ((traits.independence ?? 50) * 0.6);
    const cScore = ((traits.patience ?? 50) * 0.5) + ((traits.honesty ?? 50) * 0.5);
    const eScore = ((traits.sociability ?? 50) * 0.5) + ((traits.pride ?? 50) * 0.5);
    const aScore = ((traits.kindness ?? 50) * 0.4) + ((traits.empathy ?? 50) * 0.3) + ((traits.generosity ?? 50) * 0.3);
    const nScore = ((traits.jealousy ?? 50) * 0.5) + ((100 - (traits.patience ?? 50)) * 0.5);

    const scores: { key: OceanDimensionKey; score: number }[] = [
      { key: 'O', score: oScore },
      { key: 'C', score: cScore },
      { key: 'E', score: eScore },
      { key: 'A', score: aScore },
      { key: 'N', score: nScore },
    ];

    scores.sort((a, b) => b.score - a.score);
    return scores[0].key;
  }

  /**
   * Silently mutates an NPC's dominant OCEAN trait following an extreme event.
   * Occurs without triggering any popup alerts or announcements.
   */
  public static evaluateOceanMutation(
    currentKey: OceanDimensionKey,
    event: PersonalityShiftEvent
  ): OceanDimensionKey {
    if (event.severity === 'minor') return currentKey;

    switch (event.eventType) {
      case 'horror_sanity_break':
      case 'loss_of_comrade':
        return 'N';
      case 'near_death_experience':
        return 'C';
      case 'betrayal':
        return 'O';
      case 'heroic_salvation':
        return 'A';
      case 'moral_compromise':
        return 'C';
      default:
        return currentKey;
    }
  }

  /**
   * Builds concise, high-density narrative guidance string for the Narrative Writer.
   */
  public static buildNarrativeGuidance(
    profile: PersonalityProfile,
    context: PersonalityContext,
    result: PersonalityResult,
    options?: EvaluateReactionOptions
  ): string {
    const name = options?.npcName || 'NPC';
    const oceanKey = this.resolveOceanTrait(profile);
    const oceanDef = OCEAN_TRAIT_MAP[oceanKey];

    const lines: string[] = [
      `[CHỈ DẪN TÂM LÝ & PHẢN ỨNG CỦA ${name.toUpperCase()} (PERSONALITY GUIDANCE V2 & OCEAN ENGINE)]:`,
      `- Nét tính cách cốt lõi Big Five (OCEAN): ${oceanDef.labelVi} — ${oceanDef.shortDescVi}`,
      `- Chỉ thị hành vi OCEAN: ${oceanDef.narrativeGuidance}`,
      `- Khuynh hướng hành vi: ${result.behavioralTendencies.join('; ')}`,
    ];

    if (result.internalConflict) {
      lines.push(`- Xung đột nội tâm: ${result.internalConflict}`);
    }

    if (result.preferredAction) {
      lines.push(`- Hướng hành vi ưu tiên: ${result.preferredAction}`);
    }

    if (result.constraints && result.constraints.length > 0) {
      lines.push(`- Giới hạn & Tri thức: ${result.constraints.join('; ')}`);
    }

    return lines.join('\n');
  }

  /**
   * Evaluates an NPC's psychological and behavioral reaction when observing an interaction
   * between two other entities (Actor -> Target), such as gifts, praise, intimacy, conflict, etc.
   */
  public static evaluateInterNpcReaction(
    observerProfile: PersonalityProfile,
    context: InterNpcObservationContext
  ): InterNpcReactionResult {
    const observerName = context.observerName || context.observerId || 'NPC';
    const actorName = context.actorName || context.actorId || 'Actor';
    const targetName = context.targetName || context.targetId || 'Target';

    const validation = this.validateProfile(observerProfile);
    if (!validation.isValid) {
      return {
        observerId: context.observerId,
        observerName,
        behavioralTendencies: ['Không thể đánh giá do hồ sơ tính cách không hợp lệ.'],
        preferredReaction: 'Duy trì trạng thái quan sát thụ động.',
        narrativeGuidance: `[CHỈ DẪN QUAN SÁT LIÊN NPC CỦA ${observerName.toUpperCase()}]: Hồ sơ lỗi, phản ứng thụ động.`,
      };
    }

    const { traits } = observerProfile;
    const emotionalState = context.emotionalState || {};
    const actorRel = context.actorRelationship;

    const tendencies: string[] = [];
    let preferredReaction = `Lặng lẽ quan sát tương tác giữa ${actorName} và ${targetName}.`;
    let internalConflict: string | undefined = undefined;
    const emotionalChanges: Partial<EmotionalState> = {};
    const relationshipDeltas: InterNpcReactionResult['relationshipDeltas'] = {};

    switch (context.actionType) {
      case 'gift_or_favor':
      case 'praise_or_favoritism':
      case 'intimacy_or_flirt': {
        // High Jealousy logic
        if (traits.jealousy >= 60) {
          const hasActorAffection = (actorRel?.affection ?? 0) >= 40 || (actorRel?.trust ?? 0) >= 40;
          if (hasActorAffection) {
            tendencies.push(`Bất an và ghen tị sâu sắc khi thấy ${actorName} dành sự quan tâm/biệt đãi đặc biệt cho ${targetName}.`);
            tendencies.push(`Cảm giác vị trí cảm xúc hoặc sự gắn kết của mình với ${actorName} bị đe dọa hoặc gạt ra rìa.`);
            preferredReaction = `Liếc nhìn đầy ẩn ý với ánh mắt khó chịu, khoanh tay giữ khoảng cách và buông lời mỉa mai ngầm hoặc tỏ ra lạnh nhạt.`;
            internalConflict = `Khao khát được ${actorName} chú ý giằng xé với lòng tự ái không muốn để lộ vẻ bực tức hay thảm hại.`;
            emotionalChanges.anger = Math.min(100, (emotionalState.anger ?? 20) + 15);
            emotionalChanges.stress = Math.min(100, (emotionalState.stress ?? 20) + 15);
            relationshipDeltas.actorDelta = { affection: -5, trust: -5 };
            relationshipDeltas.targetDelta = { affection: -10 };
          } else {
            tendencies.push(`Cảm thấy khó chịu trước cảnh ${actorName} thiên vị hoặc biệt đãi ${targetName}.`);
            preferredReaction = `Khẽ bĩu môi hoặc quay mặt đi, không muốn chứng kiến cảnh tượng trước mắt.`;
            relationshipDeltas.targetDelta = { affection: -5 };
          }
        } else if (traits.pride >= 65) {
          tendencies.push(`Lòng tự trọng bị đụng chạm khi thấy ${targetName} được tán dương/ưu ái; cảm thấy bản thân bị xem nhẹ.`);
          preferredReaction = `Tỏ vẻ thờ ơ lãnh đạm bề ngoài nhưng ngấm ngầm tìm cơ hội chứng minh năng lực vượt trội hơn ${targetName}.`;
          internalConflict = `Muốn chứng tỏ bản thân xứng đáng hơn nhưng tự trọng ngăn cản việc hạ mình xin xỏ hay so đo ngoài mặt.`;
        } else if (traits.empathy >= 65 || traits.kindness >= 65) {
          tendencies.push(`Cảm kích và thấy ấm lòng khi chứng kiến ${targetName} nhận được sự quan tâm, tiếp tế từ ${actorName}.`);
          preferredReaction = `Mỉm cười nhẹ nhõm, khẽ gật đầu tán thành cử chỉ hào hiệp của ${actorName}.`;
          emotionalChanges.stress = Math.max(0, (emotionalState.stress ?? 20) - 10);
          relationshipDeltas.actorDelta = { trust: +5, affection: +5, respect: +5 };
        } else if (traits.suspicion >= 65) {
          tendencies.push(`Cảnh giác và nghi ngờ động cơ ẩn giấu; tự hỏi liệu ${actorName} có toan tính mua chuộc hoặc thao túng ${targetName} hay không.`);
          preferredReaction = `Âm thầm quan sát nét mặt của cả hai để nhận diện mưu tính ngầm.`;
          relationshipDeltas.actorDelta = { trust: -5 };
        }
        break;
      }

      case 'rescue_or_comfort': {
        if (traits.empathy >= 65) {
          tendencies.push(`Cảm kích sâu sắc trước nghĩa cử cứu mạng và an ủi của ${actorName} dành cho ${targetName}.`);
          preferredReaction = `Chủ động tiến lại gần bọc lót hoặc cất lời động viên cả hai, củng cố tinh thần đồng đội.`;
          emotionalChanges.stress = Math.max(0, (emotionalState.stress ?? 30) - 10);
          relationshipDeltas.actorDelta = { trust: +10, respect: +10, affection: +5 };
        } else if (traits.suspicion >= 65) {
          tendencies.push(`Ghi nhận việc cứu giúp nhưng vẫn dè chừng xem liệu ${actorName} có đòi hỏi trao đổi gì sau đó không.`);
          preferredReaction = `Lùi lại nửa bước để theo dõi tình hình từ góc nhìn an toàn.`;
        } else {
          tendencies.push(`Ghi nhận ${targetName} đã qua cơn nguy kịch; yên tâm tiếp tục công việc.`);
          preferredReaction = `Thở phào nhẹ nhõm và sẵn sàng di chuyển tiếp.`;
        }
        break;
      }

      case 'conflict_or_harm': {
        if (traits.empathy >= 65) {
          tendencies.push(`Phẫn nộ và bất bình trước hành vi thô bạo/chèn ép của ${actorName} nhắm vào ${targetName}.`);
          preferredReaction = `Lên tiếng can ngăn dứt khoát hoặc đứng ra chắn giữa để hòa giải xung đột.`;
          emotionalChanges.anger = Math.min(100, (emotionalState.anger ?? 20) + 15);
          relationshipDeltas.actorDelta = { trust: -10, affection: -10, respect: -10 };
          relationshipDeltas.targetDelta = { affection: +5 };
        } else if (traits.independence >= 65) {
          tendencies.push(`Giữ khoảng cách trung lập, tránh để bản thân bị cuốn vào cuộc xung đột vô nghĩa của người khác.`);
          preferredReaction = `Lùi sang một bên, tay chạm nhẹ vào vũ khí phòng thân đề phòng biến cố lan rộng.`;
        } else {
          tendencies.push(`Lo lắng tình trạng lục đục nội bộ sẽ làm nguy hại tới sự an toàn chung.`);
          preferredReaction = `Cất lời nhắc nhở cả hai giữ trật tự vì hiểm họa quái vật xung quanh.`;
        }
        break;
      }

      case 'secret_exchange': {
        if (traits.suspicion >= 60) {
          tendencies.push(`Cực kỳ cảnh giác trước những lời thì thầm to nhỏ giữa ${actorName} và ${targetName}; sợ bị bán đứng hoặc gạt ra rìa.`);
          preferredReaction = `Giả vờ bận rộn nhìn đi chỗ khác nhưng dỏng tai lắng nghe từng mẩu đối thoại nhỏ nhất.`;
          emotionalChanges.stress = Math.min(100, (emotionalState.stress ?? 20) + 10);
          relationshipDeltas.actorDelta = { trust: -5 };
          relationshipDeltas.targetDelta = { trust: -5 };
        } else {
          tendencies.push(`Tôn trọng không gian riêng tư của người khác; không tò mò nghe lén.`);
          preferredReaction = `Quay mặt đi hướng khác để canh chừng cảnh giới.`;
        }
        break;
      }

      default: {
        tendencies.push(`Quan sát phản ứng và cử chỉ của ${actorName} và ${targetName}.`);
        preferredReaction = `Tiếp tục theo dõi diễn biến tình huống.`;
        break;
      }
    }

    if (tendencies.length === 0) {
      tendencies.push(`Quan sát tương tác giữa ${actorName} và ${targetName} với thái độ chừng mực.`);
    }

    const narrativeLines: string[] = [
      `[CHỈ DẪN QUAN SÁT LIÊN NPC CỦA ${observerName.toUpperCase()} (INTER-NPC REACTION)]:`,
      `- Sự kiện chứng kiến: ${actorName} thực hiện [${context.actionType}] với ${targetName} (${context.actionDescription})`,
      `- Tâm lý & Xu hướng: ${tendencies.join('; ')}`,
      `- Phản ứng bề ngoài đề xuất: ${preferredReaction}`,
    ];
    if (internalConflict) {
      narrativeLines.push(`- Xung đột nội tâm: ${internalConflict}`);
    }

    return {
      observerId: context.observerId,
      observerName,
      behavioralTendencies: tendencies,
      preferredReaction,
      internalConflict,
      emotionalChanges: Object.keys(emotionalChanges).length > 0 ? emotionalChanges : undefined,
      relationshipDeltas: Object.keys(relationshipDeltas).length > 0 ? relationshipDeltas : undefined,
      narrativeGuidance: narrativeLines.join('\n'),
    };
  }

  /**
   * Calculates and applies a permanent or semi-permanent Long-Term Personality Shift
   * following a major traumatic event, sanity breakdown, or profound milestone.
   * 
   * Trait values are strictly clamped in [0, 100].
   * The shift is recorded into profile.shiftHistory and traumaMarks.
   */
  public static applyPersonalityShift(
    profile: PersonalityProfile,
    event: PersonalityShiftEvent
  ): PersonalityShiftResult {
    const previousTraits: PersonalityTraits = { ...profile.traits };
    const updatedTraits: PersonalityTraits = { ...profile.traits };
    const traitDeltas: Partial<Record<keyof PersonalityTraits, number>> = {};

    const severityMultipliers: Record<PersonalityShiftEvent['severity'], number> = {
      minor: 1.0,
      moderate: 1.8,
      major: 2.5,
      severe: 3.5,
      catastrophic: 4.5,
    };
    const mult = severityMultipliers[event.severity] || 1.0;

    let shiftSummary = '';
    let psychologicalAftermath = '';

    switch (event.eventType) {
      case 'betrayal': {
        const trustDelta = -Math.round(6 * mult);
        const suspicionDelta = Math.round(6 * mult);
        const forgivenessDelta = -Math.round(5 * mult);
        const prideDelta = Math.round(3 * mult);

        traitDeltas.trustfulness = trustDelta;
        traitDeltas.suspicion = suspicionDelta;
        traitDeltas.forgiveness = forgivenessDelta;
        traitDeltas.pride = prideDelta;

        shiftSummary = `Biến cố phản bội khiến niềm tin sụp đổ; đa nghi tăng vọt và hiềm khích kéo dài.`;
        psychologicalAftermath = `Mất hoàn toàn niềm tin vào lời hứa; luôn dè chừng ánh mắt và cử chỉ của những người xung quanh.`;
        break;
      }

      case 'near_death_experience': {
        const patienceDelta = -Math.round(4 * mult);
        const independenceDelta = Math.round(5 * mult);
        const suspicionDelta = Math.round(3 * mult);

        traitDeltas.patience = patienceDelta;
        traitDeltas.independence = independenceDelta;
        traitDeltas.suspicion = suspicionDelta;

        shiftSummary = `Trải nghiệm suýt chết kích hoạt bản năng tự lực sinh tồn cao độ.`;
        psychologicalAftermath = `Trở nên độc lập hơn, ít kỳ vọng vào người khác cứu mình và dễ giật mình trước mối nguy đột ngột.`;
        break;
      }

      case 'horror_sanity_break': {
        const sanityPenalty = event.sanityLost ? Math.min(2.0, event.sanityLost / 20) : 1.0;
        const totalMult = mult * sanityPenalty;

        const patienceDelta = -Math.round(6 * totalMult);
        const sociabilityDelta = -Math.round(5 * totalMult);
        const romanticismDelta = -Math.round(5 * totalMult);
        const suspicionDelta = Math.round(5 * totalMult);

        traitDeltas.patience = patienceDelta;
        traitDeltas.sociability = sociabilityDelta;
        traitDeltas.romanticism = romanticismDelta;
        traitDeltas.suspicion = suspicionDelta;

        shiftSummary = `Cú sốc kinh hoàng (Sanity Breakdown) làm xói mòn sự điềm tĩnh và thế giới quan lý tưởng.`;
        psychologicalAftermath = `Ánh mắt vô hồn, trở nên khép kín, mất kiên nhẫn và nhìn nhận mọi việc qua lăng kính đen tối.`;
        break;
      }

      case 'loss_of_comrade': {
        const sociabilityDelta = -Math.round(5 * mult);
        const forgivenessDelta = -Math.round(4 * mult);
        const patienceDelta = -Math.round(4 * mult);

        traitDeltas.sociability = sociabilityDelta;
        traitDeltas.forgiveness = forgivenessDelta;
        traitDeltas.patience = patienceDelta;

        shiftSummary = `Nỗi đau mất đi đồng đội thân thiết để lại vết sẹo tâm lý sâu sắc.`;
        psychologicalAftermath = `Khép kín lòng mình để tránh phải chịu thêm nỗi đau mất mát; tính khí trở nên u sầu và dễ kích động.`;
        break;
      }

      case 'heroic_salvation': {
        const trustDelta = Math.round(5 * mult);
        const kindnessDelta = Math.round(4 * mult);
        const suspicionDelta = -Math.round(4 * mult);
        const forgivenessDelta = Math.round(3 * mult);

        traitDeltas.trustfulness = trustDelta;
        traitDeltas.kindness = kindnessDelta;
        traitDeltas.suspicion = suspicionDelta;
        traitDeltas.forgiveness = forgivenessDelta;

        shiftSummary = `Được cứu mạng trong tuyệt vọng giúp thắp sáng lại niềm tin vào lòng tốt và con người.`;
        psychologicalAftermath = `Cởi mở hơn, bớt phòng bị và sẵn sàng đặt niềm tin vào đồng đội kề vai.`;
        break;
      }

      case 'moral_compromise': {
        const empathyDelta = -Math.round(5 * mult);
        const honestyDelta = -Math.round(5 * mult);
        const independenceDelta = Math.round(4 * mult);

        traitDeltas.empathy = empathyDelta;
        traitDeltas.honesty = honestyDelta;
        traitDeltas.independence = independenceDelta;

        shiftSummary = `Sự thỏa hiệp đạo đức để sinh tồn khiến trái tim dần chai sạn.`;
        psychologicalAftermath = `Lạnh lùng hơn trước nỗi khổ của người khác, xem dối trá và thực dụng là công cụ sinh tồn tất yếu.`;
        break;
      }

      case 'prolonged_isolation': {
        const sociabilityDelta = -Math.round(6 * mult);
        const suspicionDelta = Math.round(5 * mult);
        const patienceDelta = -Math.round(3 * mult);

        traitDeltas.sociability = sociabilityDelta;
        traitDeltas.suspicion = suspicionDelta;
        traitDeltas.patience = patienceDelta;

        shiftSummary = `Sự cô lập kéo dài làm suy giảm khả năng giao tiếp xã hội và tăng cường sự hoài nghi.`;
        psychologicalAftermath = `Ngần ngại tiếp xúc với người khác, vụng về trong lời ăn tiếng nói và nhìn người lạ với ánh mắt dò xét.`;
        break;
      }
    }

    // Apply and clamp trait deltas
    for (const key of PERSONALITY_TRAIT_KEYS) {
      const delta = traitDeltas[key];
      if (delta !== undefined && delta !== 0) {
        const newVal = Math.max(0, Math.min(100, updatedTraits[key] + delta));
        updatedTraits[key] = newVal;
      }
    }

    // Apply to profile.traits
    profile.traits = updatedTraits;

    // Record shift log
    profile.shiftHistory = profile.shiftHistory || [];
    profile.shiftHistory.push({
      timestamp: new Date().toISOString(),
      eventType: event.eventType,
      severity: event.severity,
      description: event.description,
      traitDeltas,
      reasoning: `${shiftSummary} ${psychologicalAftermath}`,
    });

    // Record trauma mark if severity is significant
    if (['major', 'severe', 'catastrophic'].includes(event.severity)) {
      profile.traumaMarks = profile.traumaMarks || [];
      const mark = `[${event.severity.toUpperCase()}]: ${event.description} (${psychologicalAftermath})`;
      profile.traumaMarks.push(mark);
    }

    return {
      previousTraits,
      updatedTraits,
      traitDeltas,
      shiftSummary,
      psychologicalAftermath,
    };
  }
}

