import { NPCModel, NpcType, NpcStatus, NPCUtil, CharacterPersonality, normalizeNpcStatus } from '../../app/core/models/NPC.js';
import { PersonalityProfile } from './personality.models.js';

export interface NewbiePublicProfileModel {
  appearance: string;
  status: NpcStatus;
}

export interface NewbiePrivateProfileModel {
  name: string;
  occupation: string;
  background: string;
  talent?: string;
  age?: number;
  specialTrait?: string;
}

export interface NewbieEntityModel {
  id?: string; // Canonical Entity ID (alias for entityId / npcId)
  entityId: string;
  npcId: string;
  name: string;
  appearance: string;
  occupation: string;
  background: string;
  talent: string;
  age: number;
  status: NpcStatus;
  isNameKnown: boolean;
  isDetailsKnown: boolean;
  personality?: CharacterPersonality;
  personalityProfile?: PersonalityProfile;
  publicProfile?: NewbiePublicProfileModel;
  privateProfile?: NewbiePrivateProfileModel;
  equipment?: string[];
  skills?: string[];
}

export class CharacterProfileUtil {
  /**
   * Unifies and standardizes any raw newbie representation (flat or nested) into a robust NewbieEntityModel.
   * Preserves full private identity (true name, occupation, background) while keeping track of isNameKnown.
   */
  public static unifyNewbie(raw: any, index: number): NewbieEntityModel {
    if (!raw || typeof raw !== 'object') {
      const defaultId = `squad_${index + 2}`;
      return {
        entityId: defaultId,
        npcId: defaultId,
        name: `Tân binh #${index + 1}`,
        appearance: 'Một người lạ đang hoang mang quan sát xung quanh',
        occupation: 'Dân thường',
        background: 'Người bình thường được triệu hồi từ thế giới thực.',
        talent: 'Bản năng sinh tồn',
        age: 25,
        status: 'active',
        isNameKnown: false,
        isDetailsKnown: false,
        publicProfile: {
          appearance: 'Một người lạ đang hoang mang quan sát xung quanh',
          status: 'active',
        },
        privateProfile: {
          name: `Tân binh #${index + 1}`,
          occupation: 'Dân thường',
          background: 'Người bình thường được triệu hồi từ thế giới thực.',
          talent: 'Bản năng sinh tồn',
          age: 25,
        },
        equipment: [],
        skills: ['Sinh tồn cơ bản'],
      };
    }

    const publicProfile = raw.publicProfile && typeof raw.publicProfile === 'object' ? raw.publicProfile : {};
    const privateProfile = raw.privateProfile && typeof raw.privateProfile === 'object' ? raw.privateProfile : {};

    // Extract true name (prefer privateProfile.name > raw.name > raw.npcName)
    const rawName = String(
      privateProfile.name ||
      raw.name ||
      raw.npcName ||
      raw.characterName ||
      ''
    ).trim();

    // Extract appearance (prefer publicProfile.appearance > raw.appearance > raw.description)
    const rawAppearance = String(
      publicProfile.appearance ||
      raw.appearance ||
      raw.description ||
      raw.visualDescriptor ||
      ''
    ).trim();

    // Extract occupation / archetype
    const rawOccupation = String(
      privateProfile.occupation ||
      raw.occupation ||
      raw.archetype ||
      raw.role ||
      'Dân thường'
    ).trim();

    // Extract background
    const rawBackground = String(
      privateProfile.background ||
      raw.background ||
      raw.backstory ||
      'Người từ thế giới hiện đại được kéo vào không gian Chủ Thần.'
    ).trim();

    // Extract talent / skills
    const rawTalent = String(
      privateProfile.talent ||
      raw.talent ||
      raw.specialSkill ||
      'Bản năng sinh tồn tự nhiên'
    ).trim();

    const entityId = raw.entityId || raw.npcId || raw.id || `squad_${index + 2}`;
    const cleanEntityId = /^squad_\d+$/.test(entityId) ? entityId : `squad_${index + 2}`;

    const resolvedName = rawName.length > 0 ? rawName : (rawAppearance.length > 0 ? rawAppearance : `Tân binh #${index + 1}`);
    const resolvedAppearance = rawAppearance.length > 0 ? rawAppearance : (rawName.length > 0 ? `Người đàn ông/phụ nữ mang dáng dấp ${rawOccupation}` : 'Một người lạ ngơ ngác');

    // Parse status
    const status: NpcStatus = normalizeNpcStatus(publicProfile.status || raw.status);

    // Determine if name is already known to player
    const isNameExplicitlyKnown = raw.isNameKnown === true;
    const isNameGeneric = resolvedName.startsWith('Tân binh #') || resolvedName === 'Người lạ';
    const isNameKnown = isNameExplicitlyKnown || (!isNameGeneric && raw.nameKnownByPlayer === true);

    const parsedAge = Number(privateProfile.age || raw.age || 25);
    const age = isNaN(parsedAge) || parsedAge < 10 || parsedAge > 100 ? 25 : parsedAge;

    let skills: string[] = [];
    if (Array.isArray(raw.skills)) {
      skills = raw.skills.map((s: any) => typeof s === 'string' ? s : String(s?.name || s));
    } else if (rawTalent) {
      skills = [rawTalent];
    } else {
      skills = ['Kỹ năng sinh tồn cơ bản'];
    }

    let equipment: string[] = [];
    if (Array.isArray(raw.equipment)) {
      equipment = raw.equipment.map((e: any) => typeof e === 'string' ? e : String(e?.name || e));
    }

    const personality: CharacterPersonality | undefined = raw.personality && typeof raw.personality === 'object'
      ? { ...NPCUtil.createDefaultPersonality(), ...raw.personality }
      : undefined;

    return {
      id: cleanEntityId,
      entityId: cleanEntityId,
      npcId: cleanEntityId,
      name: resolvedName,
      appearance: resolvedAppearance,
      occupation: rawOccupation,
      background: rawBackground,
      talent: rawTalent,
      age,
      status,
      isNameKnown,
      isDetailsKnown: !!raw.isDetailsKnown,
      personality,
      publicProfile: {
        appearance: resolvedAppearance,
        status,
      },
      privateProfile: {
        name: resolvedName,
        occupation: rawOccupation,
        background: rawBackground,
        talent: rawTalent,
        age,
      },
      equipment,
      skills,
    };
  }

  /**
   * Converts a NewbieEntityModel into the unified campaign NPCModel.
   */
  public static toNPCModel(newbie: NewbieEntityModel): NPCModel {
    return NPCUtil.normalizeNPC({
      npcId: newbie.npcId || newbie.entityId,
      npcName: newbie.name,
      npcType: 'squad_teammate',
      trust: 50,
      affection: 50,
      personality: newbie.personality,
      description: newbie.background || newbie.appearance,
      skills: newbie.skills || (newbie.talent ? [newbie.talent] : ['Kỹ năng sinh tồn cơ bản']),
      archetype: newbie.occupation || 'Tân binh sinh tồn',
      psychologicalState: 'Tỉnh táo',
      status: newbie.status || 'active',
      equipment: newbie.equipment || [],
      role: newbie.occupation,
      age: newbie.age,
    }, 'squad_teammate');
  }
}
