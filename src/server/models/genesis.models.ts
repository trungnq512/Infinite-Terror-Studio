import { NewbieEntityModel, CharacterProfileUtil } from './character-profile.models.js';

export interface GenesisAttributesModel {
  intelligence: number;
  mentalForce: number;
  neuralReflex: number;
  muscleStrength: number;
  cellVitality: number;
  immunity: number;
  [key: string]: number;
}

export interface GenesisSkillModel {
  name: string;
  title?: string;
  description: string;
  category: string;
  rarity?: string;
  action?: 'add' | 'update';
}

export interface GenesisScenarioModel {
  worldName: string;
  releaseYear?: number | null;
  entryLocation: string;
  location?: string;
  timelinePosition: string;
  context?: string;
  visibleContext: string;
  initialProtection?: string | null;
  guideDisplayDescriptor?: string;
  guideVisibleDescription?: string;
  guideName?: string;
  guideDesc?: string;
  teamRole?: string;
}

export interface GenesisMissionModel {
  id: string;
  title: string;
  description: string;
  goal: string;
  reward: string;
  failurePenalty: string;
  deadline?: string;
  isMainMission?: boolean;
  status?: 'active' | 'completed' | 'failed' | 'hidden';
}

export interface GenesisSimulationResponseModel {
  attributes: GenesisAttributesModel;
  skills: GenesisSkillModel[];
  fatigue: { current: number; max?: number };
  mentalState: { label: string; description?: string };
  bodyState: { label: string; description?: string };
  extractedStatuses: string[];
  scenario: GenesisScenarioModel;
  missions: GenesisMissionModel[];
  newbies: NewbieEntityModel[];
  openingFacts?: string[];
  starterItems?: Array<{
    name: string;
    description: string;
    quantity?: number;
    kind?: string;
  }>;
}

import { MovieWorldPoolService } from '../services/movie-world-pool.service.js';
import { MovieMissionEngineService } from '../services/movie-mission-engine.service.js';

export class GenesisModelParser {
  /**
   * Parses raw LLM JSON output from Genesis Pass 1 into a validated, typed GenesisSimulationResponseModel.
   * Completely preserves candidate world titles, mission specs, and newbie identities.
   */
  public static parse(raw: any): GenesisSimulationResponseModel {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Genesis simulation output must be a valid JSON object.');
    }

    // 1. Parse Attributes
    const rawAttr = raw.attributes || raw.stats || {};
    const parseAttrVal = (val: any, fallback = 20): number => {
      const n = Number(val);
      return !isNaN(n) && n > 0 ? n : fallback;
    };

    const rawConditioning = rawAttr.conditioning || rawAttr.fitness || rawAttr.conditioningMultiplier || 1.0;
    const conditioningVal = !isNaN(Number(rawConditioning)) && Number(rawConditioning) > 0 ? Number(rawConditioning) : 1.0;

    const attributes: GenesisAttributesModel = {
      intelligence: parseAttrVal(rawAttr.intelligence, 20),
      mentalForce: parseAttrVal(rawAttr.mentalForce || rawAttr.mentalCapacity, 20),
      neuralReflex: parseAttrVal(rawAttr.neuralReflex || rawAttr.nerveReflex || rawAttr.agility, 20),
      muscleStrength: parseAttrVal(rawAttr.muscleStrength, 20),
      cellVitality: parseAttrVal(rawAttr.cellVitality, 20),
      immunity: parseAttrVal(rawAttr.immunity || rawAttr.energyLimit, 20),
      conditioning: conditioningVal,
    };

    // 2. Parse Skills
    const rawSkills = Array.isArray(raw.skills) ? raw.skills : [];
    const skills: GenesisSkillModel[] = rawSkills.map((s: any, idx: number) => ({
      name: String(s?.name || `Kỹ năng #${idx + 1}`).trim(),
      title: s?.title ? String(s.title).trim() : undefined,
      description: String(s?.description || 'Kỹ năng sinh tồn được Chủ Thần xác nhận.').trim(),
      category: String(s?.category || 'active').trim(),
      rarity: s?.rarity ? String(s.rarity).trim() : 'F',
      action: s?.action === 'update' ? 'update' : 'add',
    }));

    // 3. Find candidate world name across key variations
    const rawScenario = raw.scenario || raw.scene || raw.world || {};
    const worldNameKeys = [
      'worldName', 'world_name', 'movieTitle', 'movie_title', 'movieName', 'movie_name',
      'filmTitle', 'film_title', 'filmName', 'film_name', 'worldTitle', 'world_title',
      'scenarioName', 'scenario_name', 'campaignName', 'campaign_name', 'movie', 'film',
      'world', 'title', 'name'
    ];

    let candidateWorldName: string | undefined;
    for (const k of worldNameKeys) {
      if (typeof rawScenario[k] === 'string' && rawScenario[k].trim().length > 0) {
        candidateWorldName = rawScenario[k].trim();
        break;
      }
    }
    if (!candidateWorldName) {
      for (const k of worldNameKeys) {
        if (typeof raw[k] === 'string' && raw[k].trim().length > 0) {
          candidateWorldName = raw[k].trim();
          break;
        }
      }
    }
    if (!candidateWorldName) {
      const rolled = MovieWorldPoolService.rollRandomMovieWorld();
      candidateWorldName = rolled.title;
    }

    const location = String(rawScenario.entryLocation || rawScenario.location || rawScenario.entry_location || 'Khu vực nhập cảnh').trim();
    const visibleContext = String(rawScenario.visibleContext || rawScenario.context || rawScenario.visible_context || rawScenario.timelinePosition || 'Thế giới sinh tồn bắt đầu...').trim();
    const guideName = String(rawScenario.guideDisplayDescriptor || rawScenario.guideName || rawScenario.guide_name || 'Người đàn ông sẹo').trim();
    const guideDesc = String(rawScenario.guideVisibleDescription || rawScenario.guideDesc || rawScenario.guide_desc || 'Cựu thành viên đã sống sót qua các thế giới phim trước, mang tâm lý cảnh giác cao độ.').trim();

    const scenario: GenesisScenarioModel = {
      worldName: candidateWorldName,
      releaseYear: typeof rawScenario.releaseYear === 'number' ? rawScenario.releaseYear : (Number(rawScenario.release_year) || null),
      entryLocation: location,
      location,
      timelinePosition: String(rawScenario.timelinePosition || 'Khởi đầu thảm họa').trim(),
      context: visibleContext,
      visibleContext,
      initialProtection: rawScenario.initialProtection ? String(rawScenario.initialProtection).trim() : null,
      guideDisplayDescriptor: guideName,
      guideVisibleDescription: guideDesc,
      guideName,
      guideDesc,
      teamRole: rawScenario.teamRole || rawScenario.role ? String(rawScenario.teamRole || rawScenario.role).trim() : undefined,
    };

    // 4. Parse Missions
    const rawMissions = Array.isArray(raw.missions) && raw.missions.length > 0
      ? raw.missions
      : (raw.mission ? [raw.mission] : (Array.isArray(raw.tasks) ? raw.tasks : []));

    const dynamicMainMission = MovieMissionEngineService.generateMainMission(candidateWorldName, scenario.teamRole);

    const missions: GenesisMissionModel[] = rawMissions.map((m: any, idx: number) => ({
      id: String(m?.id || `main-${idx + 1}`).trim(),
      title: String(m?.title || m?.name || dynamicMainMission.title).trim(),
      description: String(m?.description || m?.goal || dynamicMainMission.description).trim(),
      goal: String(m?.goal || m?.objective || dynamicMainMission.goal).trim(),
      reward: String(m?.reward || dynamicMainMission.reward).trim(),
      failurePenalty: String(m?.failurePenalty || m?.penalty || dynamicMainMission.penalty).trim(),
      deadline: String(m?.deadline || m?.timeLimit || dynamicMainMission.deadline).trim(),
      isMainMission: m?.isMainMission !== false,
      status: 'active',
    }));

    if (missions.length === 0) {
      missions.push({
        id: dynamicMainMission.id,
        title: dynamicMainMission.title,
        description: dynamicMainMission.description,
        goal: dynamicMainMission.goal,
        reward: dynamicMainMission.reward,
        failurePenalty: dynamicMainMission.penalty,
        deadline: dynamicMainMission.deadline,
        isMainMission: true,
        status: 'active',
      });
    }

    // 5. Parse Newbies (Preserving full profiles!)
    const rawNewbies = Array.isArray(raw.newbies) ? raw.newbies : [];
    const newbies: NewbieEntityModel[] = rawNewbies.map((n: any, idx: number) =>
      CharacterProfileUtil.unifyNewbie(n, idx)
    );

    // 6. Fatigue & States
    const rawFatigue = raw.fatigue || {};
    const fatigue = {
      current: Number(rawFatigue.current) || 100,
      max: Number(rawFatigue.max) || 100,
    };

    const mentalState = {
      label: String(raw.mentalState?.label || 'Tỉnh táo').trim(),
      description: String(raw.mentalState?.description || 'Tinh thần tập trung cao độ.').trim(),
    };

    const bodyState = {
      label: String(raw.bodyState?.label || 'Khỏe mạnh').trim(),
      description: String(raw.bodyState?.description || 'Cơ thể dẻo dai, chưa có chấn thương.').trim(),
    };

    const extractedStatuses = Array.isArray(raw.extractedStatuses)
      ? raw.extractedStatuses.map((s: any) => String(s).trim()).filter(Boolean)
      : [];

    const starterItems = Array.isArray(raw.starterItems)
      ? raw.starterItems.map((item: any) => ({
          name: String(item.name || 'Vật phẩm').trim(),
          description: String(item.description || 'Vật phẩm cơ bản').trim(),
          quantity: typeof item.quantity === 'number' ? item.quantity : 1,
          kind: 'item',
        }))
      : undefined;

    return {
      attributes,
      skills,
      fatigue,
      mentalState,
      bodyState,
      extractedStatuses,
      scenario,
      missions,
      newbies,
      openingFacts: Array.isArray(raw.openingFacts) ? raw.openingFacts.map(String) : undefined,
      starterItems,
    };
  }
}
