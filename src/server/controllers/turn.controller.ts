import { CampaignSnapshot } from '../../types.js';
import { SidePlotConsolidatorUtil, isAssetOrCurrencyItem } from '../../app/core/utils/side-plot-consolidator.util.js';
import { TimeFormatterUtil } from '../../app/core/utils/time-formatter.util.js';
import { StaminaEngineService } from '../../app/core/fatigue-engine/fatigue-engine.service.js';

export class TurnController {
  public static processTurnDelta(
    campaign: CampaignSnapshot,
    sidebarDelta: any,
    missionDelta: any,
    newCodexEntries: any[],
    narrativeText: string,
    playerAction: string
  ): CampaignSnapshot {
    const nextEventSeq = (campaign.eventSeq || 1) + 1;
    const prevSidebar = campaign.sidebar || {} as any;
    const prevSceneContext = prevSidebar.sceneContext || {};
    const prevStamina = prevSidebar.character?.stamina || { current: 100, max: 100 };
    const prevStaminaState = prevSidebar.character?.staminaState;
    const now = new Date().toISOString();

    const elapsedTimeMinutes = 3; // Default turn duration in minutes
    const nextFormattedTime = TimeFormatterUtil.addMinutesToGameTime(
      prevSceneContext.timeLabel || 'Ngày 1 - 17:30',
      elapsedTimeMinutes
    );

    const trimmedAction = (playerAction || '').trim();

    const nextNarrative = {
      eventSeq: nextEventSeq,
      playerAction: trimmedAction,
      narrative: narrativeText,
      createdAt: now,
      openSceneRef: `scene-${nextEventSeq}`,
    };

    // Infer activity from action & narrative or sidebar delta
    const inferredActivity = sidebarDelta.activity || StaminaEngineService.inferActivityFromAction(trimmedAction, narrativeText);

    // Run Stamina Engine execution pipeline
    const newStaminaState = StaminaEngineService.updateStamina({
      previousState: prevStaminaState,
      previousStaminaValue: prevStamina,
      elapsedTimeMinutes,
      activity: inferredActivity,
      character: {
        ...(prevSidebar.character || { name: campaign.name }),
        attributes: prevSidebar.attributes,
      },
    });

    const nextStaminaCurrent = newStaminaState.currentStamina;
    let nextStatus = campaign.status || 'active';
    // If stamina reaches 0 or below, character collapses (GAME OVER)
    if (nextStaminaCurrent <= 0) {
      nextStatus = 'dead';
    }

    const removedStatusNames = [
      ...(sidebarDelta.removedStatusNames || []),
      ...(sidebarDelta.removedStatusLabels || [])
    ].map((s: string) => String(s).toLowerCase().trim());

    const removedItemNames = (sidebarDelta.removedItems || []).map((s: string) => String(s).toLowerCase().trim());

    let updatedCodexEntries = (campaign.codexEntries || []).filter((entry: any) => {
      if (entry.kind === 'status') {
        const entryNameLower = (entry.name || '').toLowerCase().trim();
        return !removedStatusNames.some((r: string) => r && (entryNameLower === r || entryNameLower.includes(r)));
      }
      if (entry.kind === 'item') {
        if (isAssetOrCurrencyItem(entry.name)) return false;
        const entryNameLower = (entry.name || '').toLowerCase().trim();
        return !removedItemNames.some((r: string) => r && (entryNameLower === r || entryNameLower.includes(r)));
      }
      return true;
    });

    const newStatuses = (sidebarDelta.newStatuses || []).map((status: any, idx: number) => {
      const sev = status.severity || 'neutral';
      const tag = sev === 'negative' ? 'debuff' : (sev === 'positive' ? 'buff' : (sev === 'foundation' ? 'foundation' : 'status'));
      return {
        id: `status-${nextEventSeq}-${idx}`,
        name: status.name || status.label || 'Trạng thái',
        description: status.description || `Trạng thái: ${status.name || status.label}`,
        kind: 'status',
        severity: sev,
        tags: ['active-status', tag],
        sourceEventSeq: nextEventSeq
      };
    });

    updatedCodexEntries = [...updatedCodexEntries, ...newStatuses, ...newCodexEntries].filter((e: any) => !(e.kind === 'item' && isAssetOrCurrencyItem(e.name)));

    const updatedMissions = [...(campaign.missions || [])].map((m: any) => {
      const update = (missionDelta.update || []).find((u: any) => u.id === m.id);
      if (update) {
        return {
          ...m,
          status: update.status || m.status,
          rewardClaimed: update.rewardClaimed !== undefined ? update.rewardClaimed : m.rewardClaimed
        };
      }
      return m;
    });

    const existingMissionTitles = new Set(updatedMissions.map((m: any) => (m.title || '').trim().toLowerCase()));

    (missionDelta.add || []).forEach((newM: any, idx: number) => {
      if (!newM || !newM.title) return;
      const titleLower = String(newM.title || '').trim().toLowerCase();

      const alreadyExists = updatedMissions.some((em: any) => {
        const emTitle = String(em.title || '').trim().toLowerCase();
        const emGoal = String(em.goal || '').trim().toLowerCase();
        const newGoal = String(newM.goal || '').trim().toLowerCase();
        return emTitle === titleLower || (emGoal && newGoal && emGoal === newGoal);
      });

      if (!alreadyExists && !existingMissionTitles.has(titleLower)) {
        existingMissionTitles.add(titleLower);
        updatedMissions.push({
          id: newM.id || `mission-side-${nextEventSeq}-${idx + 1}`,
          title: newM.title,
          description: newM.description || newM.goal || 'Nhiệm vụ phụ tuyến từ Chủ Thần.',
          goal: newM.goal || 'Hoàn thành chỉ thị.',
          reward: newM.reward || '500 điểm thưởng; 1 Chi tiết phụ tuyến cấp F',
          failurePenalty: newM.failurePenalty || 'Trừ 500 điểm thưởng',
          deadline: newM.deadline || '',
          isMainMission: newM.isMainMission ?? false,
          status: newM.status || 'active',
        });
      }
    });

    const finalActiveStatuses = updatedCodexEntries.filter((e: any) => e.kind === 'status');
    const finalInventoryItems = updatedCodexEntries.filter((e: any) => e.kind === 'item');
    const finalSkills = updatedCodexEntries.filter((e: any) => e.kind === 'skill');

    const rawTime = sidebarDelta?.sceneContext?.time || sidebarDelta?.sceneContext?.timeLabel || sidebarDelta?.time;
    const rawPlace = sidebarDelta?.sceneContext?.place || sidebarDelta?.sceneContext?.locationLabel || sidebarDelta?.place;
    const rawDeadline = sidebarDelta?.sceneContext?.deadline || sidebarDelta?.deadline;

    const timeLabel = rawTime && typeof rawTime === 'string' && rawTime.trim().length > 0
      ? rawTime.trim()
      : nextFormattedTime;

    const locationLabel = rawPlace && typeof rawPlace === 'string' && rawPlace.trim().length > 0
      ? rawPlace.trim()
      : (prevSidebar.sceneContext?.locationLabel || 'Bối cảnh Phim');

    let additionalRewardPoints = Number(sidebarDelta.rewardPointsChange || 0);
    if (isNaN(additionalRewardPoints)) additionalRewardPoints = 0;

    let effectiveSidePlotChange = sidebarDelta.sidePlotChange || {};

    const nextSidebar = {
      ...prevSidebar,
      eventSeq: nextEventSeq,
      sceneContext: {
        ...prevSidebar.sceneContext,
        timeLabel,
        locationLabel,
        ...(rawDeadline ? { deadline: String(rawDeadline).trim() } : {}),
        updatedEventSeq: nextEventSeq,
      },
      character: {
        ...(prevSidebar.character || { name: campaign.name }),
        stamina: { current: nextStaminaCurrent, max: 100 },
        staminaState: newStaminaState,
      },
      assets: {
        ...(prevSidebar.assets || { rewardPoints: 0, sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 } }),
        rewardPoints: Math.max(0, (prevSidebar.assets?.rewardPoints || 0) + additionalRewardPoints),
        sidePlotDetails: SidePlotConsolidatorUtil.consolidate(
          prevSidebar.assets?.sidePlotDetails || { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
          effectiveSidePlotChange
        ),
        lastUpdatedEventSeq: nextEventSeq,
      },
      statusSummary: {
        ...prevSidebar.statusSummary,
        mentalState: sidebarDelta.mentalState || prevSidebar.statusSummary?.mentalState || { label: 'Tỉnh táo', description: 'Đầu óc thanh tỉnh.' },
        bodyState: sidebarDelta.bodyState || prevSidebar.statusSummary?.bodyState || { label: 'Khỏe mạnh', description: 'Cơ thể dẻo dai.' },
        consciousness: { label: (sidebarDelta.mentalState?.label || prevSidebar.statusSummary?.mentalState?.label || 'Tỉnh táo'), severity: 'neutral' },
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
        lastOptimizedAt: now,
      },
    };

    return {
      ...campaign,
      eventSeq: nextEventSeq,
      status: nextStatus as any,
      sidebar: nextSidebar,
      narratives: [...(campaign.narratives || []), nextNarrative],
      missions: updatedMissions,
      codexEntries: updatedCodexEntries,
    };
  }
}
