import { describe, it, expect } from 'vitest';
import { PersonalityEngineService } from './personality-engine.service.js';
import { PersonalityProfile, PersonalityTraits, PersonalityContext } from '../models/personality.models.js';

describe('PersonalityEngineService V1', () => {
  const createBaseTraits = (overrides: Partial<PersonalityTraits> = {}): PersonalityTraits => ({
    kindness: 50,
    patience: 50,
    pride: 50,
    trustfulness: 50,
    suspicion: 50,
    empathy: 50,
    sociability: 50,
    romanticism: 50,
    jealousy: 50,
    independence: 50,
    generosity: 50,
    honesty: 50,
    forgiveness: 50,
    ...overrides,
  });

  // 1. Valid personality profile
  it('1. validates a valid personality profile successfully', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits(),
      values: ['Survival', 'Loyalty'],
      motivations: ['Protect squad'],
    };
    const result = PersonalityEngineService.validateProfile(profile);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  // 2. Invalid trait type
  it('2. detects invalid trait type (non-number)', () => {
    const profile: any = {
      traits: createBaseTraits({ kindness: 'high' as any }),
    };
    const result = PersonalityEngineService.validateProfile(profile);
    expect(result.isValid).toBe(false);
    expect(result.errors.some((e) => e.includes('kindness'))).toBe(true);
  });

  // 3. Trait below 0
  it('3. rejects trait value below 0', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ patience: -5 }),
    };
    const result = PersonalityEngineService.validateProfile(profile);
    expect(result.isValid).toBe(false);
    expect(result.errors.some((e) => e.includes('patience') && e.includes('[0, 100]'))).toBe(true);
  });

  // 4. Trait above 100
  it('4. rejects trait value above 100', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ pride: 120 }),
    };
    const result = PersonalityEngineService.validateProfile(profile);
    expect(result.isValid).toBe(false);
    expect(result.errors.some((e) => e.includes('pride') && e.includes('[0, 100]'))).toBe(true);
  });

  // 5. Missing trait handling (never invents defaults)
  it('5. flags missing traits and never invents default values', () => {
    const incompleteTraits: any = createBaseTraits();
    delete incompleteTraits.honesty;
    const profile: PersonalityProfile = { traits: incompleteTraits };

    const result = PersonalityEngineService.validateProfile(profile);
    expect(result.isValid).toBe(false);
    expect(result.errors.some((e) => e.includes('honesty') && e.includes('never silently invents'))).toBe(true);
  });

  // 6. Contradictory personality traits (valid and supported)
  it('6. explicitly allows contradictory personality traits without normalization', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({
        kindness: 90,
        generosity: 10,
        honesty: 85,
        suspicion: 85,
      }),
    };
    const result = PersonalityEngineService.validateProfile(profile);
    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  // 7. High kindness affecting relevant behavior
  it('7. reflects high kindness in behavioral tendencies', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ kindness: 85 }),
    };
    const context: PersonalityContext = {
      situation: 'Gặp gỡ những người sống sót khác',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('nhân hậu') || t.includes('ân cần'))).toBe(true);
  });

  // 8. High patience affecting frustration tolerance
  it('8. reflects high patience in mitigating immediate escalation', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ patience: 85 }),
    };
    const context: PersonalityContext = {
      situation: 'Bị chậm trễ và tắc nghẽn giao thông',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('Bình tĩnh') || t.includes('kiềm chế'))).toBe(true);
  });

  // 9. High pride affecting disrespect / insults
  it('9. triggers defensiveness and honor protection on high pride during insults', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ pride: 90, patience: 30 }),
    };
    const context: PersonalityContext = {
      situation: 'Người chơi công khai xúc phạm và sỉ nhục NPC trước đám đông',
      actorAction: 'Sỉ nhục NPC',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('xúc phạm') || t.includes('tự ái') || t.includes('danh dự'))).toBe(true);
    expect(result.possibleActions.length).toBeGreaterThan(0);
  });

  // 10. Trustfulness affecting willingness to believe
  it('10. reflects trustfulness in accepting explanations', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ trustfulness: 80, suspicion: 20 }),
    };
    const context: PersonalityContext = {
      situation: 'Một người lạ hứa hẹn sẽ dẫn đường an toàn',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('tin cậy') || t.includes('thiện chí ban đầu'))).toBe(true);
  });

  // 11. Suspicion affecting caution
  it('11. reflects suspicion in scrutinizing hidden motives', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ suspicion: 85, trustfulness: 25 }),
    };
    const context: PersonalityContext = {
      situation: 'Đối phương đưa ra một lời giải thích bất thường',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('Cảnh giác') || t.includes('động cơ ẩn giấu'))).toBe(true);
  });

  // 12. Empathy affecting response to suffering
  it('12. responds with emotional sensitivity to others suffering when empathy is high', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ empathy: 90 }),
    };
    const context: PersonalityContext = {
      situation: 'Một nạn nhân đang kêu cứu trong đống đổ nát',
      recentEvent: 'Người dân bị thương nặng',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('nỗi đau') || t.includes('khốn cùng'))).toBe(true);
  });

  // 13. Sociability affecting interaction
  it('13. reflects high sociability in open communication', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ sociability: 80 }),
    };
    const context: PersonalityContext = {
      situation: 'Nghỉ chân tại khu vực an toàn',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('Cởi mở giao tiếp') || t.includes('kết nối'))).toBe(true);
  });

  // 14. Romanticism affecting romantic interpretation without forcing romance
  it('14. interprets emotional bonds with romanticism without forcing romance', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ romanticism: 85 }),
    };
    const context: PersonalityContext = {
      situation: 'Cuộc trò chuyện thân mật dưới ánh trăng',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('duy mỹ') || t.includes('giàu chất thơ'))).toBe(true);
  });

  // 15. Jealousy affecting relationship threats
  it('15. detects sensitivity to relationship threats when jealousy is high', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ jealousy: 85 }),
    };
    const context: PersonalityContext = {
      situation: 'Nhìn thấy đồng đội thân thiết trò chuyện riêng với người khác',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('vị trí gắn bó') || t.includes('bất an'))).toBe(true);
  });

  // 16. Independence affecting willingness to ask for help
  it('16. emphasizes autonomy and reluctance to ask for help on high independence', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ independence: 85 }),
    };
    const context: PersonalityContext = {
      situation: 'Đối mặt với thử thách khó khăn',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('tự chủ') || t.includes('độc lập'))).toBe(true);
  });

  // 17. Generosity affecting resource sharing
  it('17. willing to share resources on high generosity, bounded by constraints', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ generosity: 85 }),
    };
    const context: PersonalityContext = {
      situation: 'Đồng đội hỏi xin tiếp tế đạn dược',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('Hào phóng') || t.includes('san sẻ'))).toBe(true);
    expect(result.constraints.some((c) => c.includes('vật phẩm thực tế'))).toBe(true);
  });

  // 18. Honesty affecting deception tendency
  it('18. avoids deception when honesty is high', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ honesty: 90 }),
    };
    const context: PersonalityContext = {
      situation: 'Bị tra hỏi về sự cố vừa xảy ra',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('Tôn trọng sự thật') || t.includes('minh bạch'))).toBe(true);
  });

  // 19. Forgiveness affecting reconciliation
  it('19. receptive to apology and reconciliation on high forgiveness', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ forgiveness: 85 }),
    };
    const context: PersonalityContext = {
      situation: 'Đối phương chân thành xin lỗi và tạ lỗi vì hiểu lầm',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('Rộng lượng') || t.includes('sửa sai'))).toBe(true);
  });

  // 20. Emotional state modifying temporary behavior
  it('20. adjusts temporary behavior when emotional stress or fear is high', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ patience: 80 }), // usually patient
    };
    const context: PersonalityContext = {
      situation: 'Bị bao vây trong góc kẹt',
      emotionalState: { stress: 90, fear: 85 },
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('Căng thẳng cực độ') || t.includes('suy giảm sự kiềm chế'))).toBe(true);
  });

  // 21. Relationship context modifying reaction
  it('21. modifies reaction based on trust and affection in relationship context', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ suspicion: 70 }),
    };
    const context: PersonalityContext = {
      situation: 'Được đề xuất một kế hoạch mạo hiểm',
      relationship: {
        targetId: 'player',
        trust: 80,
        affection: 75,
      },
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('Tin tưởng và có thiện cảm') || t.includes('bớt phòng bị'))).toBe(true);
  });

  // 22. Knowledge constraints preventing omniscient behavior
  it('22. enforces knowledge constraints preventing omniscient actions', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ suspicion: 85 }),
    };
    const context: PersonalityContext = {
      situation: 'Tìm kiếm kẻ phản bội',
      knownFacts: ['Chỉ biết có người đã tắt cầu dao điện'],
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.constraints.some((c) => c.includes('tuyệt đối không có tri thức toàn tri') || c.includes('Chỉ biết'))).toBe(true);
  });

  // 23. Personality not granting impossible abilities
  it('23. explicitly restricts traits from granting impossible powers or resources', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ independence: 95 }),
    };
    const context: PersonalityContext = {
      situation: 'Một mình đối đầu bầy quái vật đông đảo',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result.constraints.some((c) => c.includes('không ban cho NPC siêu năng lực'))).toBe(true);
  });

  // 24. Personality remaining stable across multiple evaluations
  it('24. does not mutate the original personality profile across evaluations', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ pride: 80, honesty: 75 }),
    };
    const originalSnapshot = JSON.stringify(profile);

    PersonalityEngineService.evaluateReaction(profile, { situation: 'Sự kiện 1' });
    PersonalityEngineService.evaluateReaction(profile, { situation: 'Sự kiện 2 bị sỉ nhục' });

    expect(JSON.stringify(profile)).toBe(originalSnapshot);
  });

  // 25. Fallback behavior when profile is missing or invalid
  it('25. provides safe fallback without throwing when profile is missing or invalid', () => {
    const invalidProfile: any = null;
    const result = PersonalityEngineService.evaluateReaction(invalidProfile, { situation: 'Tình huống bất kỳ' });

    expect(result).toBeDefined();
    expect(result.possibleActions.length).toBeGreaterThan(0);
    expect(result.constraints[0]).toContain('Dữ liệu tính cách bị lỗi');
  });

  // 26. No provider-specific dependency
  it('26. operates purely as standalone deterministic TypeScript without AI provider dependencies', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits(),
    };
    const context: PersonalityContext = { situation: 'Đứng quan sát' };
    const result = PersonalityEngineService.evaluateReaction(profile, context);
    expect(result).toBeDefined();
    expect(result.behavioralTendencies.length).toBeGreaterThan(0);
  });

  // 27. Narrative guidance generation
  it('27. builds concise, formatted narrative guidance for prompt injection', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ pride: 85, patience: 85 }),
    };
    const context: PersonalityContext = {
      situation: 'Bị đối phương xúc phạm công khai',
    };
    const result = PersonalityEngineService.evaluateReaction(profile, context, { npcName: 'Alice' });
    const guidance = PersonalityEngineService.buildNarrativeGuidance(profile, context, result, { npcName: 'Alice' });

    expect(guidance).toContain('[CHỈ DẪN TÂM LÝ & PHẢN ỨNG CỦA ALICE');
    expect(guidance).toContain('Khuynh hướng hành vi:');
    expect(guidance).toContain('Giới hạn & Tri thức:');
  });

  // 28. Inter-NPC reaction: Jealousy when Actor favors Target
  it('28. triggers jealousy and negative relationship delta when high-jealousy NPC sees Actor favor Target', () => {
    const observerProfile: PersonalityProfile = {
      traits: createBaseTraits({ jealousy: 85 }),
    };
    const context = {
      observerId: 'npc_alice',
      observerName: 'Alice',
      actorId: 'player',
      actorName: 'Người chơi',
      targetId: 'npc_bob',
      targetName: 'Bob',
      actionType: 'gift_or_favor' as const,
      actionDescription: 'Tặng hộp cứu thương quý giá cho Bob',
      actorRelationship: {
        targetId: 'player',
        affection: 60,
        trust: 50,
      },
    };

    const result = PersonalityEngineService.evaluateInterNpcReaction(observerProfile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('ghen tị') || t.includes('đặc biệt'))).toBe(true);
    expect(result.emotionalChanges?.anger).toBeGreaterThan(0);
    expect(result.relationshipDeltas?.targetDelta?.affection).toBeLessThan(0);
    expect(result.narrativeGuidance).toContain('INTER-NPC REACTION');
  });

  // 29. Inter-NPC reaction: Empathy when observing rescue
  it('29. triggers empathy and gratitude when empathetic NPC observes Actor rescue Target', () => {
    const observerProfile: PersonalityProfile = {
      traits: createBaseTraits({ empathy: 90, kindness: 85 }),
    };
    const context = {
      observerId: 'npc_alice',
      observerName: 'Alice',
      actorId: 'player',
      actorName: 'Người chơi',
      targetId: 'npc_bob',
      targetName: 'Bob',
      actionType: 'rescue_or_comfort' as const,
      actionDescription: 'Băng bó và cứu nguy cho Bob dưới hầm',
    };

    const result = PersonalityEngineService.evaluateInterNpcReaction(observerProfile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('Cảm kích') || t.includes('cứu mạng'))).toBe(true);
    expect(result.relationshipDeltas?.actorDelta?.trust).toBeGreaterThan(0);
  });

  // 30. Inter-NPC reaction: Suspicion when observing secret exchange
  it('30. triggers caution and suspicion when suspicious NPC observes secret whispering', () => {
    const observerProfile: PersonalityProfile = {
      traits: createBaseTraits({ suspicion: 80 }),
    };
    const context = {
      observerId: 'npc_alice',
      observerName: 'Alice',
      actorId: 'player',
      actorName: 'Người chơi',
      targetId: 'npc_bob',
      targetName: 'Bob',
      actionType: 'secret_exchange' as const,
      actionDescription: 'Thì thầm trao đổi riêng trong góc tối',
    };

    const result = PersonalityEngineService.evaluateInterNpcReaction(observerProfile, context);
    expect(result.behavioralTendencies.some((t) => t.includes('cảnh giác') || t.includes('thì thầm'))).toBe(true);
    expect(result.relationshipDeltas?.actorDelta?.trust).toBeLessThan(0);
  });

  // 31. Personality Shift: Severe Betrayal
  it('31. applies long-term personality shift after severe betrayal (trust collapses, suspicion spikes)', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ trustfulness: 70, suspicion: 30, forgiveness: 60 }),
    };
    const shiftResult = PersonalityEngineService.applyPersonalityShift(profile, {
      eventType: 'betrayal',
      severity: 'severe',
      description: 'Bị đồng đội thân tín phản bội và khóa trái cửa ngoài hầm thí nghiệm',
    });

    expect(shiftResult.updatedTraits.trustfulness).toBeLessThan(70);
    expect(shiftResult.updatedTraits.suspicion).toBeGreaterThan(30);
    expect(profile.shiftHistory?.length).toBe(1);
    expect(profile.traumaMarks?.length).toBe(1);
    expect(profile.traits.trustfulness).toBe(shiftResult.updatedTraits.trustfulness);
  });

  // 32. Personality Shift: Horror Sanity Break
  it('32. applies long-term personality shift after horror sanity breakdown (patience/sociability plunge)', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ patience: 70, sociability: 70, romanticism: 65, suspicion: 40 }),
    };
    const shiftResult = PersonalityEngineService.applyPersonalityShift(profile, {
      eventType: 'horror_sanity_break',
      severity: 'major',
      description: 'Chứng kiến người dân biến dị thành Licker và xé xác đồng đội',
      sanityLost: 35,
    });

    expect(shiftResult.updatedTraits.patience).toBeLessThan(70);
    expect(shiftResult.updatedTraits.sociability).toBeLessThan(70);
    expect(shiftResult.updatedTraits.suspicion).toBeGreaterThan(40);
    expect(profile.traumaMarks?.[0]).toContain('Licker');
  });

  // 33. Personality Shift: Heroic Salvation restores faith
  it('33. restores trust and kindness after heroic salvation event', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ trustfulness: 30, kindness: 40, suspicion: 80 }),
    };
    const shiftResult = PersonalityEngineService.applyPersonalityShift(profile, {
      eventType: 'heroic_salvation',
      severity: 'major',
      description: 'Được người chơi liều mình quay lại kéo ra khỏi hàm răng quái vật',
    });

    expect(shiftResult.updatedTraits.trustfulness).toBeGreaterThan(30);
    expect(shiftResult.updatedTraits.kindness).toBeGreaterThan(40);
    expect(shiftResult.updatedTraits.suspicion).toBeLessThan(80);
  });

  // 34. Clamping bounds [0, 100] during catastrophic shifts
  it('34. strictly clamps trait values between 0 and 100 even with catastrophic multiplier', () => {
    const profile: PersonalityProfile = {
      traits: createBaseTraits({ trustfulness: 15, suspicion: 90 }),
    };
    const shiftResult = PersonalityEngineService.applyPersonalityShift(profile, {
      eventType: 'betrayal',
      severity: 'catastrophic',
      description: 'Bị toàn bộ căn cứ bỏ rơi trong tâm chấn vụ nổ',
    });

    expect(shiftResult.updatedTraits.trustfulness).toBe(0);
    expect(shiftResult.updatedTraits.suspicion).toBe(100);
  });
});
