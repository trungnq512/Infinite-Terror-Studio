import { ResolvedTurnPacket } from '../services/prompt-builder.service.js';
import { AuditorLightService } from '../services/auditor-light.service.js';
import { CharacterMatrix } from '../services/character-information-boundary.service.js';

export interface ArbiterIssue {
  code: string;
  category: 'physical_consistency' | 'inventory_integrity' | 'npc_agency' | 'open_scene' | 'god_system_leak' | 'character_boundary' | 'memory_leak';
  message: string;
  suggestedCorrection: string;
}

export interface ArbiterDecision {
  valid: boolean;
  issues: ArbiterIssue[];
  remediationPrompt?: string;
  sanitizedProse?: string;
}

export class NarrativeArbiterService {
  /**
   * Arbitrates the drafted narrative prose against the approved physical state,
   * inventory ledger, NPC agency rules, Character Information Boundary, and Open Scene Protocol.
   */
  arbitrate(prose: string, packet: ResolvedTurnPacket, matrix?: CharacterMatrix): ArbiterDecision {
    // Run AuditorLight fast multi-dimensional audit
    const auditReport = AuditorLightService.audit(prose, packet, matrix);
    
    const issues: ArbiterIssue[] = auditReport.issues.map((i) => ({
      code: i.code,
      category: i.category === 'character_boundary' ? 'character_boundary' :
                i.category === 'memory_leak' ? 'memory_leak' :
                i.category === 'god_system_secrecy' ? 'god_system_leak' :
                i.category as any,
      message: i.message,
      suggestedCorrection: i.suggestedCorrection,
    }));

    if (issues.length === 0) {
      return { valid: true, issues: [], sanitizedProse: auditReport.sanitizedProse };
    }

    const remediationPrompt = `BẢN BIÊN TẬP VÀ KIỂM SOÁT LOGIC (AUDITOR LIGHT CRITIQUE):
Phát hiện ${issues.length} điểm vi phạm tính nhất quán logic trong bản thảo:
${issues.map((iss, idx) => `${idx + 1}. [${iss.code}] ${iss.message}\n   -> YÊU CẦU SỬA: ${iss.suggestedCorrection}`).join('\n')}

Hãy viết lại bản thảo narrative tuân thủ chặt chẽ các yêu cầu sửa đổi trên, giữ nguyên JSON định dạng.`;

    return {
      valid: auditReport.passed,
      issues,
      remediationPrompt,
      sanitizedProse: auditReport.sanitizedProse,
    };
  }
}

