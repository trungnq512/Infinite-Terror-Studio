import { ResolvedTurnPacket } from './prompt-builder.service.js';
import { CharacterInformationBoundaryService, CharacterMatrix } from './character-information-boundary.service.js';
import { NarrativeSanitizerUtil } from '../../app/core/utils/narrative-sanitizer.util.js';

export interface AuditIssue {
  code: string;
  category: 'physical_consistency' | 'inventory_integrity' | 'character_boundary' | 'god_system_secrecy' | 'open_scene' | 'memory_leak';
  severity: 'info' | 'warning' | 'critical';
  message: string;
  suggestedCorrection: string;
}

export interface AuditReportV1 {
  passed: boolean;
  score: number; // 0 to 100
  issues: AuditIssue[];
  remediationDirectives: string[];
  sanitizedProse?: string;
}

export class AuditorLightService {
  /**
   * Performs an ultra-fast (< 5ms), multi-dimensional audit of the generated narrative prose.
   */
  public static audit(
    prose: string,
    packet: ResolvedTurnPacket,
    matrix?: CharacterMatrix,
  ): AuditReportV1 {
    const issues: AuditIssue[] = [];
    const text = typeof prose === 'string' ? prose.trim() : '';
    const lower = text.toLowerCase();

    // 1. Basic Completeness & Length
    if (!text) {
      issues.push({
        code: 'AUDIT-EMPTY',
        category: 'open_scene',
        severity: 'critical',
        message: 'Nội dung văn phong trống rỗng.',
        suggestedCorrection: 'Tái sinh văn phong đầy đủ theo đúng gói phân giải lượt.',
      });
      return { passed: false, score: 0, issues, remediationDirectives: ['Tái sinh văn xuôi.'] };
    }

    // 2. AI Internal Memory / Format Leak Check
    if (NarrativeSanitizerUtil.detectAIMemoryLeaks(text) || /<think>|```json|```typescript|\[ResolvedTurnPacket\]/i.test(text)) {
      issues.push({
        code: 'AUDIT-MEMORY-LEAK',
        category: 'memory_leak',
        severity: 'critical',
        message: 'Văn phong chứa rò rỉ cấu trúc JSON, thẻ kỹ thuật hoặc bộ nhớ AI nội bộ.',
        suggestedCorrection: 'Lọc bỏ các thẻ kỹ thuật và trả về văn xuôi thuần túy.',
      });
    }

    // 3. Open Scene Protocol (No ending questions)
    if (/\?\s*$/.test(text)) {
      issues.push({
        code: 'AUDIT-OPEN-SCENE-QUESTION',
        category: 'open_scene',
        severity: 'warning',
        message: 'Văn phong kết thúc bằng dấu chấm hỏi, vi phạm Open Scene Protocol.',
        suggestedCorrection: 'Kết thúc bằng mô tả tình huống mở, dừng lại trước khoảnh khắc người chơi cần hành động.',
      });
    }

    // 4. Physical & Wound Consistency Check
    const patch = (packet.approvedStatePatch || {}) as any;
    const rawBadStatuses: any[] = Array.isArray(patch.badStatuses) ? patch.badStatuses : [];
    const badStatusLabels = rawBadStatuses.map((s: any) =>
      typeof s === 'string' ? s : (s?.label || s?.name || '')
    );
    const staminaChange = typeof patch.staminaChange === 'number' ? patch.staminaChange : 0;
    const isHell = Boolean(packet.observableScene?.isHellMode);
    const staminaAfter = Math.max(0, (isHell ? 80 : 100) + staminaChange);

    const severeWounds = badStatusLabels.filter((s: string) =>
      /gãy|xuất huyết|trọng thương|bỏng nặng|nhiễm độc|kiệt sức/i.test(s)
    );

    if (severeWounds.length > 0) {
      const effortlessKeywords = [
        'thoăn thoắt',
        'chạy như bay',
        'nhảy vọt',
        'dễ dàng né tránh',
        'nhẹ nhàng tiếp đất',
        'hoàn toàn không đau',
        'không hề hấn gì',
      ];
      for (const kw of effortlessKeywords) {
        if (lower.includes(kw)) {
          issues.push({
            code: 'AUDIT-PHYSICAL-CONTRADICTION',
            category: 'physical_consistency',
            severity: 'warning',
            message: `Nhân vật đang có chấn thương nghiêm trọng (${severeWounds.join(', ')}) nhưng văn phong miêu tả động tác nhẹ nhàng ("${kw}").`,
            suggestedCorrection: 'Miêu tả sự đau đớn, cắn răng chịu đựng, hạn chế tốc độ do vết thương gây ra.',
          });
          break;
        }
      }
    }

    if (staminaAfter <= 15) {
      const highEnergyKeywords = ['hăng hái', 'tràn trề sinh lực', 'bền bỉ không mệt', 'tốc độ không đổi'];
      for (const kw of highEnergyKeywords) {
        if (lower.includes(kw)) {
          issues.push({
            code: 'AUDIT-STAMINA-MISMATCH',
            category: 'physical_consistency',
            severity: 'warning',
            message: `Thể lực cạn kiệt (<=15%) nhưng văn phong mô tả sung mãn ("${kw}").`,
            suggestedCorrection: 'Mô tả tiếng thở dốc, lồng ngực đau thắt và cơ bắp run rẩy.',
          });
        }
      }
    }

    // 5. Inventory & Weapon Hallucination Check
    const discoveredCodex: any[] = Array.isArray(patch.discoveredCodex) ? patch.discoveredCodex : [];
    const approvedDiscoveredItems = discoveredCodex.map((c: any) => String(c.name || '').toLowerCase());
    const ownedItems = (packet.relevantCodexEntries || [])
      .filter((c: any) => (c as any).kind === 'item')
      .map((c: any) => String((c as any).name || '').toLowerCase());

    const hallucinationKeywords = [
      'bazooka',
      'súng phóng tên lửa',
      'súng phóng lựu',
      'súng laser',
      'bình xịt hồi máu sơ cứu',
      'xe mô tô',
      'áo giáp titan',
    ];

    for (const itemKw of hallucinationKeywords) {
      if (lower.includes(itemKw)) {
        const isOwned = ownedItems.some((name) => name.includes(itemKw));
        const isDiscovered = approvedDiscoveredItems.some((name) => name.includes(itemKw));
        if (!isOwned && !isDiscovered) {
          issues.push({
            code: 'AUDIT-INVENTORY-HALLUCINATION',
            category: 'inventory_integrity',
            severity: 'warning',
            message: `Xuất hiện trang bị "${itemKw}" chưa có trong Túi đồ hay Delta được duyệt.`,
            suggestedCorrection: 'Chỉ cho phép sử dụng trang bị hiện có hoặc vật dụng thô sơ nhặt được tại chỗ.',
          });
        }
      }
    }

    // 6. Character Information Boundary Check
    if (matrix) {
      const boundaryViolations = CharacterInformationBoundaryService.validateBoundaryInProse(text, matrix);
      for (const v of boundaryViolations) {
        issues.push({
          code: 'AUDIT-CHARACTER-BOUNDARY',
          category: 'character_boundary',
          severity: v.severity,
          message: v.reason,
          suggestedCorrection: `Đảm bảo NPC "${v.npcName}" chỉ hành động trong biên giới tri thức thực tế của họ.`,
        });
      }
    }

    // 7. God System Secrecy Leaks in Dialogue
    const leakRegexes = [
      /điểm thưởng của tôi/i,
      /chi tiết phụ tuyến/i,
      /đổi đồ trong shop chủ thần/i,
    ];
    const hasDialogue = lower.includes('nói:') || lower.includes('hỏi:') || lower.includes('thốt lên:') || lower.includes('bảo:');
    if (hasDialogue && leakRegexes.some((rx) => rx.test(lower))) {
      issues.push({
        code: 'AUDIT-GOD-SYSTEM-SECRECY',
        category: 'god_system_secrecy',
        severity: 'warning',
        message: 'Lời thoại NPC hoặc nhân vật bàn luận công khai về điểm thưởng hay shop Chủ Thần.',
        suggestedCorrection: 'Giữ kín cơ chế điểm thưởng và hệ thống Chủ Thần trong hội thoại sinh tồn thông thường.',
      });
    }

    const criticalCount = issues.filter((i) => i.severity === 'critical').length;
    const warningCount = issues.filter((i) => i.severity === 'warning').length;
    const passed = criticalCount === 0;
    const score = Math.max(0, 100 - criticalCount * 40 - warningCount * 15);

    const remediationDirectives = issues.map((i) => `${i.message} -> Sửa: ${i.suggestedCorrection}`);

    // Generate sanitized prose if needed (e.g. remove trailing questions or memory tags)
    let sanitized = text;
    if (/\?\s*$/.test(sanitized)) {
      sanitized = sanitized.replace(/\?\s*$/, '.');
    }
    sanitized = NarrativeSanitizerUtil.extractLeakedAIMemory(sanitized).cleanNarrative.trim();

    return {
      passed,
      score,
      issues,
      remediationDirectives,
      sanitizedProse: sanitized !== text ? sanitized : undefined,
    };
  }

  /**
   * Audits proposed relationship deltas against narrative context to prevent arbitrary changes.
   */
  public static auditRelationshipDelta(
    npcName: string,
    proposedDelta: { trust?: number; respect?: number; familiarity?: number; attraction?: number },
    narrativeContext: string
  ): { valid: boolean; reason?: string } {
    const text = (narrativeContext || '').toLowerCase();
    
    // Check Trust increment
    if ((proposedDelta.trust || 0) > 3) {
      const hasLifeSavingOrResource = ['cứu', 'chia sẻ', 'bọc lót', 'đạn', 'thuốc', 'sinh tử', 'hỗ trợ'].some(w => text.includes(w));
      if (!hasLifeSavingOrResource) {
        return {
          valid: false,
          reason: `Tin cậy (+${proposedDelta.trust}) đối với "${npcName}" bị từ chối: Thiếu hành vi cứu nguy hoặc chia sẻ tài nguyên sinh tồn thực chứng.`,
        };
      }
    }

    // Check Respect increment
    if ((proposedDelta.respect || 0) > 3) {
      const hasActionOrSkill = ['chiến đấu', 'lãnh đạo', 'tiêu diệt', 'chỉ huy', 'quyết đoán', 'vượt bẫy', 'dũng cảm'].some(w => text.includes(w));
      if (!hasActionOrSkill) {
        return {
          valid: false,
          reason: `Kính trọng (+${proposedDelta.respect}) đối với "${npcName}" bị từ chối: Cần hành động thực tế thể hiện năng lực chiến đấu hoặc lãnh đạo.`,
        };
      }
    }

    // Check Familiarity increment
    if ((proposedDelta.familiarity || 0) > 2.5) {
      return {
        valid: false,
        reason: `Thân thuộc (+${proposedDelta.familiarity}) đối với "${npcName}" vượt trần tăng trưởng lượt (tối đa +2.5).`,
      };
    }

    return { valid: true };
  }
}
