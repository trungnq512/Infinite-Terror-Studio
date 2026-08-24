import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ValidationEngineService {
  public validateTurnResponse(responseData: any): { valid: boolean; errors?: string[] } {
    const errors: string[] = [];
    if (!responseData) {
      return { valid: false, errors: ['Response is null'] };
    }
    if (!responseData.narrative) {
      errors.push('Thiếu trường narrative trong kết quả trả về.');
    }
    return {
      valid: errors.length === 0,
      errors
    };
  }

  public sanitizeStatePatch(patch: any): any {
    // Basic sanitization
    return patch;
  }
}
