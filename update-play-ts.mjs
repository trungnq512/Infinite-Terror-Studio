import fs from 'fs';
const content = fs.readFileSync('src/app/features/play/play.component.ts', 'utf8');

const newMethod = `
  async triggerStateAudit() {
    const camp = this.campaign();
    if (!camp) return;

    if (!confirm('Bạn có chắc muốn chạy AI Audit để rà soát lại Túi đồ và Nhiệm vụ? (Quá trình này có thể mất vài giây và tiêu tốn token)')) {
      return;
    }

    this.isSubmitting.set(true);
    this.statusMessage.set('Đang rà soát lại Trạng thái hệ thống qua AI...');
    
    try {
      const profile = this.prefs.getActiveProfile();
      const res = await this.api.auditState(camp, profile);
      
      if (res.codexEntries || res.missions) {
         const updatedCamp = {
           ...camp,
           codexEntries: res.codexEntries || camp.codexEntries,
           missions: res.missions || camp.missions,
           npcs: res.npcs || camp.npcs
         };
         this.storyMemory.saveCampaign(updatedCamp);
         this.campaign.set(updatedCamp);
         this.showPopup('✅ Rà soát thành công!\n\nTúi đồ, NPC và Nhiệm vụ đã được AI đồng bộ lại với diễn biến truyện.');
      }
    } catch (err: any) {
      console.error('Audit state failed:', err);
      this.showPopup(\`❌ [LỖI RÀ SOÁT TRẠNG THÁI]\\n\\n\${err.message || 'Lỗi kết nối'}\`);
    } finally {
      this.isSubmitting.set(false);
      this.statusMessage.set(null);
    }
  }

`;

const anchor = `async handleActionSubmit() {`;
const replaced = content.replace(anchor, newMethod + anchor);

fs.writeFileSync('src/app/features/play/play.component.ts', replaced);
