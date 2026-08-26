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
  validationTags?: string[];
  additionalPrompt?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ValidationEngineService {
  private readonly eventBus = inject(WorldEventBusService);
  private readonly registryService = inject(EntityRegistryService);

  /**
   * Evaluates player actions and provides semantic tags / directives for the AI model,
   * instead of hard-blocking with strict client-side validation rules.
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

    // 1. Strict Security Rejection: Meta Hacks & System Commands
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
      const result: ActionValidationResult = {
        severity: 'FATAL',
        isValid: false,
        reason: 'Phát hiện hành vi can thiệp hệ thống hoặc xâm phạm quy tắc thực tại.',
        userFacingMessage: '⚠️ CẢNH BÁO CHỦ THẦN: Phát hiện hành vi vi phạm quy tắc thực tại! Yêu cầu bị hủy bỏ.'
      };
      this.eventBus.emitValidationFailure({
        actionText,
        severity: result.severity,
        reason: result.reason!,
        userFacingMessage: result.userFacingMessage!
      });
      return result;
    }

    // 2. Generate Semantic/Validation Tags and Directives for AI Simulation
    const validationTags: string[] = [];
    const promptDirectives: string[] = [];

    const attributes = (campaign.sidebar?.attributes || {}) as any;
    const carriedItems = (campaign.codexEntries || []).filter((e) => e.kind === 'item');
    const knownSkills = (campaign.codexEntries || []).filter((e) => e.kind === 'skill');
    const activeStatuses = (campaign.codexEntries || []).filter((e) => e.kind === 'status');

    // Constraint Evaluation: Physical Injury (e.g. Broken Leg vs Running)
    const isRunningAction = actionLower.includes('chạy') || actionLower.includes('nhảy') || actionLower.includes('né tránh');
    const hasLegInjury = activeStatuses.some(s => 
      s.name.toLowerCase().includes('gãy chân') || 
      s.name.toLowerCase().includes('thương nặng ở chân') ||
      (s.description && s.description.toLowerCase().includes('gãy chân'))
    );
    if (isRunningAction && hasLegInjury) {
      validationTags.push('CONSTRAINT_LEG_INJURY_ACTIVE');
      promptDirectives.push('- [PHYSICAL LIMITATION] The player has a severe leg injury but is trying to run, jump, or dodge. They MUST fail this quick movement in the story prose, suffer high fatigue, and experience intense physical agony.');
    }

    // Constraint Evaluation: Low Muscle Strength vs Heavy Lifting
    const isHeavyAction = actionLower.includes('nâng') || actionLower.includes('vác') || actionLower.includes('đẩy vật nặng') || actionLower.includes('đẩy xe') || actionLower.includes('khối đá');
    const muscleStrength = attributes.muscleStrength?.current || 20;
    if (isHeavyAction && muscleStrength < 40) {
      validationTags.push('CONSTRAINT_LOW_STRENGTH');
      promptDirectives.push(`- [STRENGTH LIMITATION] The player is trying to lift or push a heavy object, but their Muscle Strength is low (${muscleStrength}/100). They MUST struggle severely, fail to achieve this easily, or suffer high physical strain/fatigue.`);
    }

    // Constraint Evaluation: Technical Skill Requirements
    const isTechnicalAction = actionLower.includes('hack') || actionLower.includes('bẻ khóa điện tử') || actionLower.includes('giải mã');
    const hasTechSkill = knownSkills.some(s => 
      s.name.toLowerCase().includes('tin học') || 
      s.name.toLowerCase().includes('lập trình') || 
      s.name.toLowerCase().includes('điện tử') ||
      s.name.toLowerCase().includes('bẻ khóa')
    );
    if (isTechnicalAction && !hasTechSkill) {
      validationTags.push('CONSTRAINT_LACKS_TECHNICAL_SKILL');
      promptDirectives.push('- [SKILL LIMITATION] The player is trying to perform complex electronic hacking or decryption but lacks programming/electronic skills. The attempt should fail or trigger security complications.');
    }

    // Constraint Evaluation: Missing Item Usage
    if (actionLower.startsWith('dùng ') || actionLower.startsWith('sử dụng ') || actionLower.startsWith('rút ')) {
      const targetObj = actionLower.replace(/^(dùng|sử dụng|rút)\s+/, '').trim();
      const knownItemNames = carriedItems.map((i) => i.name.toLowerCase());
      const hasItemInInventory = knownItemNames.some((name) => targetObj.includes(name) || name.includes(targetObj));
      const registeredItem = this.registryService.findEntityByIdOrName(targetObj);

      if (registeredItem && !hasItemInInventory && !actionLower.includes('nhặt') && !actionLower.includes('tìm')) {
        validationTags.push(`CONSTRAINT_MISSING_ITEM_${registeredItem.name.toUpperCase().replace(/\s+/g, '_')}`);
        promptDirectives.push(`- [INVENTORY LIMITATION] The player is attempting to use or draw '${registeredItem.name}', but they DO NOT have this item in their inventory. The action must fail, or they must first search the area to locate it.`);
      }
    }

    // High Risk Warning: Unarmed Boss Attack
    const isAttacking = actionLower.includes('tấn công') || actionLower.includes('đánh') || actionLower.includes('xông vào');
    const isUnarmed = !carriedItems.length;
    const isBossScene = campaign.sidebar?.sceneContext?.locationLabel?.toLowerCase().includes('tyrant') || false;
    if (isAttacking && isUnarmed && isBossScene) {
      validationTags.push('HIGH_RISK_UNARMED_BOSS_ATTACK');
      promptDirectives.push('- [HIGH RISK WARNING] The player is charging or attacking a high-threat Boss unarmed. Ensure realistic, extremely dangerous physical consequences and severe injury in the narrative.');
    }

    // Compile Directives into an Additional Prompt Block
    let additionalPrompt = '';
    if (validationTags.length > 0) {
      additionalPrompt = `\n=== [ACTION VALIDATION DIRECTIVE] ===\n` +
        `The simulation engine has analyzed the player's action under active physical and logical constraints.\n` +
        `Follow these narrative rules strictly when writing the prose to ensure high tactical realism:\n` +
        promptDirectives.join('\n');
    }

    return {
      severity: 'VALID',
      isValid: true,
      validationTags,
      additionalPrompt,
      reason: 'Hành động hợp lệ.'
    };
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
    if (!res['narrative'] && !res['narrativeProse']) {
      errors.push('Thiếu trường narrative/narrativeProse trong kết quả trả về.');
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
