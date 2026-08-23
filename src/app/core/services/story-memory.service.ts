import { Injectable, signal } from '@angular/core';
import { CampaignSnapshot } from '../../../types';

@Injectable({
  providedIn: 'root',
})
export class StoryMemoryService {
  private readonly STORAGE_PREFIX = 'it.story-rag.v1.campaign.';
  private readonly INDEX_KEY = 'it.story-rag.v1.campaigns.index';

  readonly campaigns = signal<CampaignSnapshot[]>([]);

  constructor() {
    this.refreshList();
  }

  refreshList(): CampaignSnapshot[] {
    const list: CampaignSnapshot[] = [];
    try {
      const rawIndex = localStorage.getItem(this.INDEX_KEY);
      const ids: string[] = rawIndex ? JSON.parse(rawIndex) : [];

      for (const id of ids) {
        const raw = localStorage.getItem(this.STORAGE_PREFIX + id);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.id) {
            list.push(parsed);
          }
        }
      }
    } catch {
      // ignore
    }

    list.sort((a, b) => (b.eventSeq || 0) - (a.eventSeq || 0));
    this.campaigns.set(list);
    return list;
  }

  getCampaign(id: string): CampaignSnapshot | null {
    try {
      const raw = localStorage.getItem(this.STORAGE_PREFIX + id);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch {
      // ignore
    }
    return null;
  }

  saveCampaign(campaign: CampaignSnapshot) {
    if (!campaign || !campaign.id) return;
    try {
      localStorage.setItem(this.STORAGE_PREFIX + campaign.id, JSON.stringify(campaign));

      const rawIndex = localStorage.getItem(this.INDEX_KEY);
      const ids: string[] = rawIndex ? JSON.parse(rawIndex) : [];
      if (!ids.includes(campaign.id)) {
        ids.push(campaign.id);
        localStorage.setItem(this.INDEX_KEY, JSON.stringify(ids));
      }

      this.refreshList();
    } catch {
      // ignore
    }
  }

  deleteCampaign(id: string) {
    try {
      localStorage.removeItem(this.STORAGE_PREFIX + id);
      const rawIndex = localStorage.getItem(this.INDEX_KEY);
      let ids: string[] = rawIndex ? JSON.parse(rawIndex) : [];
      ids = ids.filter((i) => i !== id);
      localStorage.setItem(this.INDEX_KEY, JSON.stringify(ids));

      this.refreshList();
    } catch {
      // ignore
    }
  }

  exportCampaignJson(campaign: CampaignSnapshot) {
    const savePayload = {
      format: 'infinite-terror-save',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      appVersion: '1.1.0',
      campaignSeed: {
        name: campaign.name,
        createdAt: campaign.narratives?.[0]?.createdAt || new Date().toISOString(),
      },
      campaign: {
        id: campaign.id,
        name: campaign.name,
        status: campaign.status,
        eventSeq: campaign.eventSeq,
      },
      runtimeState: campaign.sidebar,
      narrativeEntries: campaign.narratives || [],
      codexEntries: campaign.codexEntries || [],
      sidebarSnapshot: campaign.sidebar,
    };

    const blob = new Blob([JSON.stringify(savePayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `infinite-terror-save-${campaign.id}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
