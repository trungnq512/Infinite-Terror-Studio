import { ContextPackV1, NarrativeContractV1, StoryStateV1 } from './story-state.schemas.js';
import { NarrativeRetrievalBundleV1, TurnRequestV1 } from './narrative-runtime.schemas.js';

/** Deterministic planner: canonical state and action become non-negotiable generation constraints. */
export class NarrativeDirectorService {
  buildContract(state: StoryStateV1, request: TurnRequestV1, retrieval: NarrativeRetrievalBundleV1): NarrativeContractV1 {
    const requiredCharacters = retrieval.queryPlan.referencedEntities.filter((entry) => entry.kind === 'npc').map((entry) => entry.label);
    return { schemaVersion: 1, objective: 'Mô phỏng hậu quả chưa được quyết định của hành động: ' + request.actionText, route: retrieval.queryPlan.route, requiredLocation: state.currentScene.location, requiredCharacters, requiredBeats: ['Phản hồi trực tiếp với hành động của người chơi', 'Kết thúc tại một điểm quyết định mở'], forbiddenMoves: ['Không tự trao vật phẩm/kỹ năng chưa được xác lập', 'Không tuyên bố kết quả chắc chắn do người chơi áp đặt'], continuityChecks: retrieval.queryPlan.protectedPredicates, activeThreadIds: state.storyThreads.filter((thread) => thread.status === 'open' || thread.status === 'progressing').map((thread) => thread.id), activeForeshadowingIds: state.foreshadowing.filter((record) => record.status === 'active' || record.status === 'introduced').map((record) => record.id), minimumNarrativeCharacters: 400, hookGoal: 'Để lại áp lực hoặc lựa chọn cụ thể cho lượt tiếp theo.' };
  }
}

/** State-first selection; semantic/vector retrieval remains supporting knowledge. */
export class ContextSelectorService {
  select(state: StoryStateV1, contract: NarrativeContractV1, retrieval: NarrativeRetrievalBundleV1): ContextPackV1 {
    const activeThreads = state.storyThreads.filter((thread) => contract.activeThreadIds.includes(thread.id)).sort((a, b) => b.priority - a.priority);
    return { schemaVersion: 1, state: { currentScene: state.currentScene, player: state.player, missions: state.missions.filter((mission) => mission.status === 'active'), inventory: state.inventory, skills: state.skills, statuses: state.statuses }, contract, recentEvents: state.timeline.slice(-3).map(({ eventSeq, location, summary }) => ({ eventSeq, location, summary })), activeThreads, activeForeshadowing: state.foreshadowing.filter((record) => contract.activeForeshadowingIds.includes(record.id)), selectedLore: retrieval.episodicEvidence.map((entry) => '[Sự kiện #' + entry.eventSeq + '] ' + entry.summary), tokenBudget: { mandatory: 1800, highPriority: 1100, optional: 700 }, exclusions: ['Không dùng RAG/vector để xác định inventory, mission, vị trí hoặc trạng thái chuẩn tắc.'] };
  }
}
