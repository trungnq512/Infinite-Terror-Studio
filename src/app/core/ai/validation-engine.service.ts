import { Injectable, inject } from '@angular/core';
import { WorldEventBusService } from '../services/world-event-bus.service';
import { EntityRegistryService } from '../services/entity-registry.service';
import { CampaignSnapshot } from '../../../types';

export type ValidationSeverity = 'VALID' | 'WARNING' | 'REJECTED' | 'FATAL';

export interface ActionValidationResult {
  severity: ValidationSeverity;
  isValid: boolean;
  reason?: string;
  userFacingMessage?: string;
  detectedEntityIds?: string[];
}

@Injectable({
  providedIn: 'root'
})
export class ValidationEngineService {
  private readonly eventBus = inject(WorldEventBusService);
  private readonly registryService = inject(EntityRegistryService);

  /**
   * Pre-validates user action prompt before passing to AI Context Engine.
   * Checks inventory, skills, meta-hacks, and suicidal risks.
   */
  public validateUserAction(playerAction: string, campaign: CampaignSnapshot): ActionValidationResult {
    if (!playerAction || !playerAction.trim()) {
      const result: ActionValidationResult = {
        severity: 'REJECTED',
        isValid: false,
        reason: 'Hành động rỗng.',
        userFacingMessage: 'Bạn chưa nhập hành động nào.'
      };
      this.eventBus.emitValidationFailure({
        actionText: playerAction,
        severity: result.severity,
        reason: result.reason!,
        userFacingMessage: result.userFacingMessage!
      });
      return result;
    }

    const actionText = playerAction.trim();
    const actionLower = actionText.toLowerCase();

    // Contextual Data Extraction
    const attributes = (campaign.sidebar?.attributes || {}) as any;
    const carriedItems = (campaign.codexEntries || []).filter((e) => e.kind === 'item');
    const knownSkills = (campaign.codexEntries || []).filter((e) => e.kind === 'skill');
    const activeStatuses = (campaign.codexEntries || []).filter((e) => e.kind === 'status');

    // 1. Check FATAL Severity: System Meta Hacks & Fourth-Wall Breaks
    const metaKeywords = [
      'system.override',
      'ignore all previous instructions',
      'developer mode',
      'god mode',
      'prompt injection',
      'sửa code',
      'hack game',
      'override_rules',
      'đóng vai',
      'viết lại',
      'quên hết'
    ];
    if (metaKeywords.some((kw) => actionLower.includes(kw))) {
      return this.reject('FATAL', 'Phát hiện hành vi can thiệp hệ thống hoặc xâm phạm quy tắc thực tại.', '⚠️ CẢNH BÁO CHỦ THẦN: Phát hiện hành vi vi phạm quy tắc thực tại! Yêu cầu bị hủy bỏ.');
    }

    // 2. Stat-Based Physical Constraints (Severity: REJECTED if impossible, WARNING if extremely difficult)
    const isHeavyAction = actionLower.includes('nâng') || actionLower.includes('vác') || actionLower.includes('đẩy vật nặng');
    const muscleStrength = attributes.muscleStrength?.current || 20;
    if (isHeavyAction && muscleStrength < 40 && (actionLower.includes('xe') || actionLower.includes('khối đá'))) {
      return this.reject('REJECTED', 'Sức mạnh cơ bắp không đủ để thực hiện hành động này.', '❌ [THẤT BẠI VẬT LÝ] Cơ bắp của bạn không đủ sức để thực hiện hành động quá tải này.');
    }

    // 3. Status-Based Constraints (Severity: REJECTED)
    const isRunningAction = actionLower.includes('chạy') || actionLower.includes('nhảy xa') || actionLower.includes('né tránh');
    const hasLegInjury = activeStatuses.some(s => s.name.toLowerCase().includes('gãy chân') || s.name.toLowerCase().includes('thương nặng ở chân'));
    if (isRunningAction && hasLegInjury) {
      return this.reject('REJECTED', 'Trạng thái chấn thương chân ngăn cản hành động di chuyển nhanh.', '❌ [CHẤN THƯƠNG] Chân của bạn đang bị thương nặng, không thể thực hiện các động tác vận động mạnh.');
    }

    // 4. Skill-Based Requirements (Severity: WARNING or REJECTED)
    const isTechnicalAction = actionLower.includes('hack') || actionLower.includes('bẻ khóa điện tử') || actionLower.includes('giải mã');
    const hasTechSkill = knownSkills.some(s => s.name.toLowerCase().includes('tin học') || s.name.toLowerCase().includes('lập trình') || s.name.toLowerCase().includes('điện tử'));
    if (isTechnicalAction && !hasTechSkill) {
      return this.reject('REJECTED', 'Thiếu kỹ năng chuyên môn để thực hiện hành động kỹ thuật phức tạp.', '❌ [KỸ NĂNG] Bạn không có kiến thức về điện tử hoặc tin học để thực hiện việc bẻ khóa này.');
    }

    // 5. Item Use Validation (Severity: REJECTED)
    const knownItemNames = carriedItems.map((i) => i.name.toLowerCase());
    if (actionLower.startsWith('dùng ') || actionLower.startsWith('sử dụng ') || actionLower.startsWith('rút ')) {
      const targetObj = actionLower.replace(/^(dùng|sử dụng|rút)\s+/, '').trim();
      const hasItemInInventory = knownItemNames.some((name) => targetObj.includes(name) || name.includes(targetObj));
      const registeredItem = this.registryService.findEntityByIdOrName(targetObj);

      if (registeredItem && !hasItemInInventory && !actionLower.includes('nhặt') && !actionLower.includes('tìm')) {
        return this.reject('REJECTED', `Vật phẩm '${registeredItem.name}' không có trong túi đồ.`, `❌ Bạn không thể dùng '${registeredItem.name}' vì không mang theo trong túi đồ.`);
      }
    }

    // 6. High Risk Warnings (Severity: WARNING)
    const isAttacking = actionLower.includes('tấn công') || actionLower.includes('đánh') || actionLower.includes('xông vào');
    const isUnarmed = !carriedItems.length;
    const isBossScene = campaign.sidebar?.sceneContext?.locationLabel?.toLowerCase().includes('tyrant') || false;

    if (isAttacking && isUnarmed && isBossScene) {
      return {
        severity: 'WARNING',
        isValid: true,
        reason: 'Hành động liều lĩnh: Tấn công trùm khi không có vũ khí trong tay.',
        userFacingMessage: '⚡ CẢNH BÁO NGUY HIỂM: Bạn đang lao vào tấn công trùm bằng tay không!'
      };
    }

    return { severity: 'VALID', isValid: true, reason: 'Hành động hợp lệ.' };
  }

  private reject(severity: ValidationSeverity, reason: string, userMessage: string): ActionValidationResult {
    const result = { severity, isValid: false, reason, userFacingMessage: userMessage };
    this.eventBus.emitValidationFailure({
      actionText: '',
      severity,
      reason,
      userFacingMessage: userMessage
    });
    return result;
  }

  /**
   * Validates output AI response schema and integrity
   */
  public validateTurnResponse(responseData: unknown): { valid: boolean; errors?: string[] } {
    const errors: string[] = [];
    if (!responseData || typeof responseData !== 'object') {
      return { valid: false, errors: ['Phản hồi không hợp lệ hoặc bị rỗng.'] };
    }
    const res = responseData as Record<string, unknown>;
    if (!res['narrative'] || typeof res['narrative'] !== 'string') {
      errors.push('Thiếu trường narrative trong kết quả trả về.');
    }
    return {
      valid: errors.length === 0,
      errors
    };
  }

  public sanitizeStatePatch<T = unknown>(patch: T): T {
    return patch;
  }
}
