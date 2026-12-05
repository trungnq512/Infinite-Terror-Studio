import { SimulationTurnResultModel } from '../models/simulation.models.js';
import { ScenarioJsonProcessorService } from './scenario-json-processor.service.js';

export interface VerificationResult {
  isValid: boolean;
  sanitizedResult: SimulationTurnResultModel;
  warnings: string[];
}

/**
 * ResponseVerificationService intercepts AI outputs, validates JSON schema compliance,
 * auto-repairs missing or malformed fields, deduplicates deltas, and ensures structured, safe data.
 */
export class ResponseVerificationService {
  /**
   * Main verification entry point. Intercepts raw AI output, validates structural integrity,
   * injects safe defaults, and returns a sanitized SimulationTurnResultModel payload.
   */
  public static verifyAndSanitize(rawOutput: unknown, context: Record<string, any> = {}): VerificationResult {
    const warnings: string[] = [];

    if (!rawOutput) {
      warnings.push('Received empty AI output payload; injecting default structure.');
      const fallbackResult = ScenarioJsonProcessorService.normalizeSimulationResult({});
      return { isValid: false, sanitizedResult: fallbackResult, warnings };
    }

    let parsedRaw: Record<string, any>;
    try {
      parsedRaw = ScenarioJsonProcessorService.parseRawScenarioJson(rawOutput);
    } catch (err: any) {
      warnings.push(`JSON parsing error: ${err?.message || err}. Auto-replanting safe fallback structure.`);
      const fallbackResult = ScenarioJsonProcessorService.normalizeSimulationResult({});
      return { isValid: false, sanitizedResult: fallbackResult, warnings };
    }

    // Sanitize string fields
    if (typeof parsedRaw.eventSummary !== 'string') {
      warnings.push('Missing or invalid eventSummary; fallback to string conversion.');
      parsedRaw.eventSummary = String(parsedRaw.eventSummary || parsedRaw.summary || parsedRaw.actionSummary || '').trim();
    }

    if (typeof parsedRaw.actionConsequences !== 'string') {
      parsedRaw.actionConsequences = String(parsedRaw.actionConsequences || parsedRaw.consequences || parsedRaw.result || '').trim();
    }

    if (typeof parsedRaw.suggestedAction !== 'string') {
      parsedRaw.suggestedAction = String(parsedRaw.suggestedAction || parsedRaw.suggestion || '').trim();
    }

    // Sanitize and validate sidebarDelta
    if (!parsedRaw.sidebarDelta || typeof parsedRaw.sidebarDelta !== 'object') {
      warnings.push('Missing sidebarDelta object; creating default sidebarDelta.');
      parsedRaw.sidebarDelta = {};
    }

    // Sanitize missionDelta
    if (!parsedRaw.missionDelta || typeof parsedRaw.missionDelta !== 'object') {
      parsedRaw.missionDelta = { update: [], add: [] };
    } else {
      if (!Array.isArray(parsedRaw.missionDelta.update)) parsedRaw.missionDelta.update = [];
      if (!Array.isArray(parsedRaw.missionDelta.add)) parsedRaw.missionDelta.add = [];
    }

    // Sanitize codexDelta
    if (!parsedRaw.codexDelta || typeof parsedRaw.codexDelta !== 'object') {
      parsedRaw.codexDelta = { add: [], remove: [] };
    } else {
      if (!Array.isArray(parsedRaw.codexDelta.add)) parsedRaw.codexDelta.add = [];
      if (!Array.isArray(parsedRaw.codexDelta.remove)) parsedRaw.codexDelta.remove = [];
    }

    // Execute core normalization, deduplication, and Gene Lock isolation via ScenarioJsonProcessorService
    const sanitizedResult = ScenarioJsonProcessorService.normalizeSimulationResult(parsedRaw);

    return {
      isValid: warnings.length === 0,
      sanitizedResult,
      warnings,
    };
  }
}
