export interface SquadMemberData {
  id?: string;
  appearance: string;
  name: string;
  age: number;
  occupation: string;
  background: string;
  talent: string;
  status: 'active' | 'separated' | 'deceased';
  isNameKnown?: boolean;
  isDetailsKnown?: boolean;
}

export class SquadMemberEntity {
  public id: string;
  public appearance: string;
  public name: string;
  public age: number;
  public occupation: string;
  public background: string;
  public talent: string;
  public status: 'active' | 'separated' | 'deceased';
  public isNameKnown: boolean;
  public isDetailsKnown: boolean;

  constructor(data: SquadMemberData) {
    this.id = data.id || `sq_${Math.random().toString(36).substring(2, 9)}`;
    this.appearance = data.appearance;
    this.name = data.name;
    this.age = data.age;
    this.occupation = data.occupation;
    this.background = data.background;
    this.talent = data.talent;
    this.status = data.status || 'active';
    this.isNameKnown = !!data.isNameKnown;
    this.isDetailsKnown = !!data.isDetailsKnown;
  }

  /**
   * Returns the perceived display name in story narrative.
   * If the character's real name is not known yet, returns their natural demographic appearance.
   */
  public getDisplayName(): string {
    return this.isNameKnown ? this.name : this.appearance;
  }

  /**
   * Reveals member identity and details after direct interaction.
   */
  public revealIdentity(knownName?: string, knownOccupation?: string): void {
    if (knownName) {
      this.name = knownName;
    }
    if (knownOccupation) {
      this.occupation = knownOccupation;
    }
    this.isNameKnown = true;
    this.isDetailsKnown = true;
  }

  public toJSON(): SquadMemberData {
    return {
      id: this.id,
      appearance: this.appearance,
      name: this.name,
      age: this.age,
      occupation: this.occupation,
      background: this.background,
      talent: this.talent,
      status: this.status,
      isNameKnown: this.isNameKnown,
      isDetailsKnown: this.isDetailsKnown,
    };
  }
}
