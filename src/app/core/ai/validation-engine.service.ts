import { Injectable, inject } from '@angular/core';
import { WorldEventBusService } from '../services/world-event-bus.service';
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

  /**
   * Evaluates player actions and provides semantic tags / directives for the AI model,
   * instead of hard-blocking with strict client-side validation rules.
   */
  public validateUserAction(playerAction: string, _campaign: CampaignSnapshot): ActionValidationResult {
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

    // No client-side constraint blocks or filtering during play session.
    // Realism, consequences, and context are governed entirely server-side by the Game Master AI.
    return {
      severity: 'VALID',
      isValid: true,
      validationTags: [],
      additionalPrompt: '',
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
