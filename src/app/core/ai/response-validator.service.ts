import { Injectable } from '@angular/core';
import { CampaignSnapshot, NarrativeEntry, MissionCard } from '../../../types';
import { StatePatch, TurnExecutionResponse } from '../models/story-context.models';
import { SidePlotConsolidatorUtil } from '../utils/side-plot-consolidator.util';
import { StoryParserUtil } from '../utils/story-parser.util';
import { NarrativeSanitizerUtil } from '../utils/narrative-sanitizer.util';

export interface ValidationResult {
  valid: boolean;
  data?: TurnExecutionResponse;
  error?: string;
  repaired: boolean;
}

function consolidateSidePlotDetails(current: Record<string, number>, change?: Record<string, number>): Record<string, number> {
  return SidePlotConsolidatorUtil.consolidate(current, change);
}

@Injectable({
  providedIn: 'root',
})
export class ResponseValidatorService {
  /**
   * Attempts one local JSON repair if raw JSON parse fails.
   */
  repairJsonString(raw: string): string {
    if (!raw || typeof raw !== 'string' || raw.trim() === 'undefined' || raw.trim() === 'null') return '{}';
    let text = raw.trim();

    // 1. Strip markdown fences
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    // 2. Remove trailing commas before } or ]
    text = text.replace(/,\s*([}\]])/g, '$1');

    // 3. Fix smart quotes
    text = text.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");

    // 4. Try balancing missing closing braces
    const openBraces = (text.match(/\{/g) || []).length;
    const closeBraces = (text.match(/\}/g) || []).length;
    if (openBraces > closeBraces) {
      text += '}'.repeat(openBraces - closeBraces);
    }

    return text;
  }

  sanitizeForbiddenTerms(text: string): string {
    if (!text) return '';
    return text
      .replace(/thẻ biến số/gi, 'Chi tiết phụ tuyến')
      .replace(/bia biến số/gi, 'Chi tiết phụ tuyến')
      .replace(/normal mode/gi, '')
      .replace(/hell mode/gi, '')
      .replace(/chế độ địa ngục/gi, '')
      .replace(/game master/gi, '')
      .replace(/chế độ game/gi, 'diễn biến')
      .replace(/hệ thống UI/gi, '')
      .replace(/\bgame\b/gi, 'hành trình')
      .replace(/trò chơi/gi, 'thử thách')
      .replace(/người chơi/gi, 'nhân vật')
      .replace(/chỉ số/gi, 'thể trạng')
      .replace(/thuộc tính/gi, 'đặc tính')
      .replace(/kỹ năng/gi, 'khả năng')
      .replace(/trạng thái nhân vật/gi, 'thể trạng')
      .replace(/hệ thống/gi, 'không gian');
  }

  sanitizeStatePatch(patch: any): any {
    if (!patch) return {};
    if (patch.newMissions && Array.isArray(patch.newMissions)) {
      patch.newMissions = patch.newMissions.map((nm: any) => {
        if (nm && nm.reward) {
          nm.reward = this.sanitizeForbiddenTerms(nm.reward);
        }
        return nm;
      });
    }
    return patch;
  }

  /**
   * Helper alias for parsing and validating AI turn response.
   */
  parseAndValidate(rawOutput: string): { isValid: boolean; parsed?: TurnExecutionResponse; error?: string; repaired?: boolean } {
    const result = this.validateResponse(rawOutput);
    return {
      isValid: result.valid,
      parsed: result.data,
      error: result.error,
      repaired: result.repaired,
    };
  }

  /**
   * Validates and parses raw AI model output into a valid TurnExecutionResponse.
   */
  validateResponse(rawOutput: string): ValidationResult {
    if (!rawOutput || typeof rawOutput !== 'string' || rawOutput.trim() === 'undefined' || rawOutput.trim() === 'null') {
      return { valid: false, error: 'Phản hồi từ AI rỗng.', repaired: false };
    }

    let parsed: any = null;
    let repaired = false;

    try {
      const cleaned = rawOutput.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      if (!cleaned || cleaned === 'undefined' || cleaned === 'null') {
        return { valid: false, error: 'Phản hồi từ AI rỗng.', repaired: false };
      }
      parsed = JSON.parse(cleaned);
    } catch {
      // Attempt 1 local repair pass
      try {
        const repairedStr = this.repairJsonString(rawOutput);
        parsed = JSON.parse(repairedStr);
        repaired = true;
      } catch (err: any) {
        // Fallback: If it's pure prose or severely broken JSON, wrap as narrative
        const sanitizedProse = this.sanitizeForbiddenTerms(rawOutput.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, ''));
        return {
          valid: true,
          data: {
            narrative: sanitizedProse,
            statePatch: { fatigueChange: 0, rewardPointsChange: 0 },
          },
          repaired: true,
        };
      }
    }

    if (!parsed || typeof parsed !== 'object') {
      return {
        valid: true,
        data: {
          narrative: this.sanitizeForbiddenTerms(rawOutput),
          statePatch: { fatigueChange: 0, rewardPointsChange: 0 },
        },
        repaired: true,
      };
    }

    // 1. Validate Narrative
    let narrative = '';
    if (typeof parsed.narrative === 'string' && parsed.narrative.trim().length > 0) {
      narrative = parsed.narrative.trim();
    } else if (typeof parsed.eventSummary === 'string' && parsed.eventSummary.trim().length > 0) {
      narrative = `${parsed.eventSummary.trim()}\n\n${parsed.actionConsequences || ''}`.trim();
    } else {
      return { valid: false, error: 'Thiếu trường diễn biến câu chuyện (narrative) trong phản hồi.', repaired };
    }
    narrative = NarrativeSanitizerUtil.sanitizeProse(this.sanitizeForbiddenTerms(narrative));

    // 2. Validate & Normalize StatePatch / Delta
    const rawPatch = parsed.statePatch || parsed.sidebarDelta || {};
    let fatigueChange = Number(rawPatch.fatigueChange);
    if (isNaN(fatigueChange)) fatigueChange = 0;
    // Bound fatigue consumption on single turns
    if (fatigueChange < -15) fatigueChange = -15;
    if (fatigueChange > 15) fatigueChange = 15;

    let rewardPointsChange = Number(rawPatch.rewardPointsChange);
    if (isNaN(rewardPointsChange) || rewardPointsChange < 0) rewardPointsChange = 0;

    // Validate new statuses
    const newStatuses: Array<{ name: string; description?: string; severity?: 'neutral' | 'minor' | 'moderate' | 'severe' | 'critical' }> = [];
    if (Array.isArray(rawPatch.newStatuses)) {
      for (const st of rawPatch.newStatuses) {
        if (st && (st.name || st.label)) {
          newStatuses.push({
            name: String(st.name || st.label).trim(),
            description: st.description ? String(st.description).trim() : undefined,
            severity: st.severity || 'neutral',
          });
        }
      }
    }

    const removedStatusNames: string[] = Array.isArray(rawPatch.removedStatusNames)
      ? rawPatch.removedStatusNames.map((s: any) => String(s).trim())
      : [];

    const removedItems: string[] = Array.isArray(rawPatch.removedItems)
      ? rawPatch.removedItems.map((s: any) => String(s).trim())
      : [];

    // Validate mission updates and additions
    const missionUpdates: Array<{ id: string; status: 'active' | 'completed' | 'failed'; rewardClaimed?: boolean }> = [];
    const rawMissionDelta = parsed.missionDelta || {};
    const candidateUpdates = Array.isArray(rawPatch.missionUpdates)
      ? rawPatch.missionUpdates
      : Array.isArray(rawMissionDelta.update)
      ? rawMissionDelta.update
      : [];

    for (const u of candidateUpdates) {
      if (u && u.id) {
        missionUpdates.push({
          id: String(u.id).trim(),
          status: u.status === 'completed' || u.status === 'failed' ? u.status : 'active',
          rewardClaimed: typeof u.rewardClaimed === 'boolean' ? u.rewardClaimed : undefined,
        });
      }
    }

    const newMissions: Array<{ id?: string; title: string; goal: string; reward: string; description?: string }> = [];
    const candidateNewMissions = Array.isArray(rawPatch.newMissions)
      ? rawPatch.newMissions
      : Array.isArray(rawMissionDelta.add)
      ? rawMissionDelta.add
      : [];

    for (const nm of candidateNewMissions) {
      if (nm && nm.title) {
        let rewardStr = String(nm.reward || 'Điểm thưởng');
        // Cleanse forbidden legacy phrases
        rewardStr = rewardStr.replace(/thẻ biến số/gi, 'Chi tiết phụ tuyến').replace(/bia biến số/gi, 'Chi tiết phụ tuyến');
        newMissions.push({
          id: nm.id ? String(nm.id).trim() : undefined,
          title: String(nm.title).trim(),
          goal: String(nm.goal || 'Hoàn thành chỉ thị').trim(),
          reward: rewardStr,
          description: nm.description ? String(nm.description).trim() : undefined,
        });
      }
    }

    const discoveredCodex: Array<{ name: string; description: string; kind?: string }> = [];
    const rawCodexDelta = parsed.codexDelta || {};
    const candidateCodex = Array.isArray(rawPatch.discoveredCodex)
      ? rawPatch.discoveredCodex
      : Array.isArray(rawCodexDelta.add)
      ? rawCodexDelta.add
      : [];

    for (const cd of candidateCodex) {
      if (cd && cd.name) {
        discoveredCodex.push({
          name: String(cd.name).trim(),
          description: String(cd.description || cd.title || '').trim(),
          kind: cd.kind || 'lore',
        });
      }
    }

    const mentalState = rawPatch.mentalState
      ? {
          label: String(rawPatch.mentalState.label || 'Tỉnh táo').trim(),
          description: String(rawPatch.mentalState.description || 'Đầu óc thanh tỉnh, nhận thức bối cảnh rõ ràng.').trim(),
        }
      : undefined;

    const bodyState = rawPatch.bodyState
      ? {
          label: String(rawPatch.bodyState.label || 'Khỏe mạnh').trim(),
          description: String(rawPatch.bodyState.description || 'Chưa có thương tích nghiêm trọng.').trim(),
        }
      : undefined;

    const statePatch: StatePatch = {
      fatigueChange,
      rewardPointsChange,
      mentalState,
      bodyState,
      newStatuses,
      removedStatusNames,
      removedItems,
      missionUpdates,
      newMissions,
      discoveredCodex,
    };

    const lordGodAnnouncement = parsed.lordGodAnnouncement
      ? String(parsed.lordGodAnnouncement).trim()
      : null;

    return {
      valid: true,
      data: {
        narrative,
        statePatch,
        lordGodAnnouncement,
        metadata: parsed.metadata || {},
      },
      repaired,
    };
  }

  /**
   * Applies the validated StatePatch to create the next authoritative CampaignSnapshot.
   */
  applyStatePatch(
    campaign: CampaignSnapshot,
    patch: StatePatch,
    narrativeText: string,
    playerAction: string,
    nextFormattedTime: string
  ): CampaignSnapshot {
    const nextEventSeq = (campaign.eventSeq || 1) + 1;
    const now = new Date().toISOString();

    const prevSidebar = campaign.sidebar || ({} as any);
    const prevFatigue = prevSidebar.character?.fatigue || { current: 100, max: 100 };

    // 1. Fatigue calculation & death condition
    const nextFatigueCurrent = Math.min(
      prevFatigue.max,
      Math.max(0, prevFatigue.current + patch.fatigueChange)
    );
    let nextStatus = campaign.status || 'active';
    if (nextFatigueCurrent <= 0) {
      nextStatus = 'dead';
    }

    // 2. Process removed items and statuses
    const removedStatusLower = (patch.removedStatusNames || []).map((s) => s.toLowerCase());
    const removedItemLower = (patch.removedItems || []).map((s) => s.toLowerCase());

    let updatedCodexEntries = (campaign.codexEntries || []).filter((entry) => {
      const nameLower = (entry.name || '').toLowerCase();
      if (entry.kind === 'status' || entry.kind === 'buff_temporary') {
        return !removedStatusLower.some((r) => nameLower === r || nameLower.includes(r));
      }
      if (entry.kind === 'item') {
        return !removedItemLower.some((r) => nameLower === r || nameLower.includes(r));
      }
      return true;
    });

    // 3. Add new statuses
    const newStatusesFormatted = (patch.newStatuses || []).map((st, idx) => ({
      id: `status-${nextEventSeq}-${idx}`,
      name: st.name,
      description: st.description || `Trạng thái: ${st.name}`,
      kind: 'status',
      severity: st.severity || 'neutral',
      tags: ['active-status', st.severity === 'severe' || st.severity === 'critical' ? 'debuff' : 'buff'],
      sourceEventSeq: nextEventSeq,
    }));

     // 4. Add new codex items
    const newCodexFormatted = (patch.discoveredCodex || []).map((cd, idx) => {
      const kind = cd.kind || 'lore';
      if (kind === 'item') {
        const formatted = StoryParserUtil.formatItem(cd.name, cd.description);
        return {
          id: `codex-${nextEventSeq}-${idx}`,
          name: formatted.name,
          title: formatted.title,
          description: formatted.description,
          source: formatted.source,
          usageInstructions: formatted.usageInstructions,
          kind: 'item',
          tags: ['discovered-in-scene'],
          sourceEventSeq: nextEventSeq,
        };
      } else if (kind === 'skill') {
        const formatted = StoryParserUtil.formatSkill(cd.name, cd.description);
        return {
          id: `codex-${nextEventSeq}-${idx}`,
          name: formatted.name,
          title: formatted.title,
          description: formatted.description,
          category: formatted.category,
          kind: 'skill',
          tags: ['discovered-in-scene', formatted.category],
          sourceEventSeq: nextEventSeq,
        };
      } else {
        return {
          id: `codex-${nextEventSeq}-${idx}`,
          name: cd.name,
          title: cd.name,
          description: cd.description,
          kind: kind,
          tags: ['discovered-in-scene'],
          sourceEventSeq: nextEventSeq,
        };
      }
    });

    updatedCodexEntries = [...updatedCodexEntries, ...newStatusesFormatted, ...newCodexFormatted];

    // 5. Update missions
    const updatedMissions = [...(campaign.missions || [])].map((m) => {
      const update = (patch.missionUpdates || []).find((u) => u.id === m.id);
      if (update) {
        return {
          ...m,
          status: update.status,
        };
      }
      return m;
    });

    const existingTitles = new Set(updatedMissions.map((m) => m.title.trim().toLowerCase()));
    (patch.newMissions || []).forEach((nm, idx) => {
      const titleLower = nm.title.trim().toLowerCase();
      if (!existingTitles.has(titleLower)) {
        existingTitles.add(titleLower);
        updatedMissions.push({
          id: nm.id || `mission-side-${nextEventSeq}-${idx + 1}`,
          title: nm.title,
          description: nm.description || 'Nhiệm vụ phụ tuyến từ Chủ Thần.',
          goal: nm.goal,
          reward: nm.reward,
          status: 'active',
        });
      }
    });

    // 6. Update Sidebar
    const finalActiveStatuses = updatedCodexEntries.filter((e) => e.kind === 'status' || e.kind === 'buff_temporary');
    const finalInventoryItems = updatedCodexEntries.filter((e) => e.kind === 'item');
    const finalSkills = updatedCodexEntries.filter((e) => e.kind === 'skill');

    const nextSidebar = {
      ...prevSidebar,
      eventSeq: nextEventSeq,
      sceneContext: {
        ...prevSidebar.sceneContext,
        timeLabel: nextFormattedTime,
        updatedEventSeq: nextEventSeq,
      },
      character: {
        ...(prevSidebar.character || { name: campaign.name }),
        fatigue: { ...prevFatigue, current: nextFatigueCurrent },
      },
      assets: {
        ...(prevSidebar.assets || { rewardPoints: 0, sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 } }),
        rewardPoints: Math.max(0, (prevSidebar.assets?.rewardPoints || 0) + patch.rewardPointsChange),
        sidePlotDetails: consolidateSidePlotDetails(
          prevSidebar.assets?.sidePlotDetails || { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
          patch.sidePlotChange
        ),
        lastUpdatedEventSeq: nextEventSeq,
      },
      statusSummary: {
        ...prevSidebar.statusSummary,
        mentalState: patch.mentalState || prevSidebar.statusSummary?.mentalState || { label: 'Tỉnh táo', description: 'Đầu óc thanh tỉnh, nhận thức rõ ràng.' },
        bodyState: patch.bodyState || prevSidebar.statusSummary?.bodyState || { label: 'Khỏe mạnh', description: 'Chưa có chấn thương nghiêm trọng.' },
        consciousness: { label: patch.mentalState?.label || prevSidebar.statusSummary?.mentalState?.label || 'Tỉnh táo', severity: 'neutral' },
        activeIssueCount: finalActiveStatuses.filter((s: any) => s.severity === 'negative').length,
        lastRefreshedEventSeq: nextEventSeq,
      },
      inventorySummary: {
        carriedCount: finalInventoryItems.length,
        lastUpdatedEventSeq: nextEventSeq,
      },
      skillsSummary: {
        knownCount: finalSkills.length,
        lastRefreshedEventSeq: nextEventSeq,
      },
      codexSummary: {
        entryCount: updatedCodexEntries.length,
      },
    };

    const nextNarrative: NarrativeEntry = {
      eventSeq: nextEventSeq,
      playerAction: playerAction.trim(),
      narrative: narrativeText,
      createdAt: now,
      openSceneRef: `scene-${nextEventSeq}`,
    };

    return {
      ...campaign,
      status: nextStatus,
      eventSeq: nextEventSeq,
      sidebar: nextSidebar,
      narratives: [...(campaign.narratives || []), nextNarrative],
      missions: updatedMissions,
      codexEntries: updatedCodexEntries,
    };
  }
}
