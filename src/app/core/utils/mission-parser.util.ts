import { MissionUtil, MissionModel } from '../models/mission.js';

export interface ParsedMission {
  id?: string;
  title: string;
  description?: string;
  goal: string;
  deadline?: string;
  reward?: string;
  failurePenalty?: string;
  isMainMission: boolean;
  status?: 'active' | 'completed' | 'failed' | 'hidden';
  progressPercentage?: number;
}

export function extractMissionsFromAnnouncement(announcement: any): ParsedMission[] {
  const models = MissionUtil.extractMissionsFromAnnouncement(announcement);
  return models.map((m) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    goal: m.goal,
    deadline: m.deadline,
    reward: m.reward,
    failurePenalty: m.penalty,
    isMainMission: m.isMain,
    status: m.status,
    progressPercentage: m.progressPercentage
  }));
}

export function parseMissionFromAnnouncement(announcement: string): ParsedMission | null {
  const model = MissionUtil.parseFromAnnouncementString(announcement);
  if (!model) return null;
  return {
    id: model.id,
    title: model.title,
    description: model.description,
    goal: model.goal,
    deadline: model.deadline,
    reward: model.reward,
    failurePenalty: model.penalty,
    isMainMission: model.isMain,
    status: model.status,
    progressPercentage: model.progressPercentage
  };
}
