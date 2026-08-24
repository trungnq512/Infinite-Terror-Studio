import { CampaignSnapshot } from '../../../types';
import { SidePlotWallet } from './side-plot-wallet.value-object';

export class CampaignEntity {
  public snapshot: CampaignSnapshot;

  constructor(snapshot?: CampaignSnapshot | null) {
    this.snapshot = snapshot ? JSON.parse(JSON.stringify(snapshot)) : ({} as any);
  }

  public get id(): string {
    return this.snapshot?.id || '';
  }

  public get name(): string {
    return this.snapshot?.name || '';
  }

  public get eventSeq(): number {
    return this.snapshot?.eventSeq || 0;
  }

  public get isHellMode(): boolean {
    return !!this.snapshot?.isHellMode;
  }

  public getRewardPoints(): number {
    return this.snapshot?.sidebar?.assets?.rewardPoints || 0;
  }

  public getSidePlotWallet(): SidePlotWallet {
    return new SidePlotWallet(this.snapshot?.sidebar?.assets?.sidePlotDetails);
  }

  public getLatestNarrativeText(): string {
    const narratives = this.snapshot?.narratives || [];
    return narratives.length > 0 ? narratives[narratives.length - 1].narrative : '';
  }

  public toSnapshot(): CampaignSnapshot {
    return this.snapshot ? JSON.parse(JSON.stringify(this.snapshot)) : ({} as any);
  }
}
