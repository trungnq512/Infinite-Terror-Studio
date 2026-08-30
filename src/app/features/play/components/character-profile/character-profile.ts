import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NPCModel, NPCUtil } from '../../../../core/models/NPC';

@Component({
  selector: 'app-character-profile',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *ngIf="npc() as character; else noCharacter" class="bg-[var(--surface-hover)] border border-[var(--border)] rounded-2xl p-5 space-y-5 shadow-sm">
      <!-- Profile Header -->
      <div class="flex items-start justify-between border-b border-[var(--border)] pb-4">
        <div class="flex gap-3 items-center">
          <!-- Avatar Icon Badge -->
          <div class="w-12 h-12 rounded-xl flex items-center justify-center border text-lg shrink-0 select-none shadow-sm"
               [ngClass]="character.npcType === 'squad_teammate' ? 'bg-emerald-950/30 text-emerald-300 border-emerald-500/20' : 'bg-sky-950/30 text-sky-300 border-sky-500/20'">
            <span>{{ character.npcType === 'squad_teammate' ? '🛡️' : '🎬' }}</span>
          </div>
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-base font-bold text-[var(--foreground)] font-serif tracking-tight leading-none">{{ character.npcName }}</h3>
              <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--accent)] font-semibold uppercase tracking-wider">
                {{ character.archetype || 'Nhân vật' }}
              </span>
            </div>
            <p class="text-[11px] text-[var(--muted)] font-mono flex items-center gap-2">
              <span>ID: {{ character.npcId }}</span>
              <span>•</span>
              <span>Thế hệ: {{ character.npcType === 'squad_teammate' ? 'Tiểu Đội Luân Hồi' : 'Cư Dân Bản Địa' }}</span>
            </p>
          </div>
        </div>

        <span class="text-xs font-mono px-2.5 py-1 rounded-full border uppercase font-bold shrink-0 shadow-sm"
              [ngClass]="{
                'bg-emerald-950/60 text-emerald-300 border-emerald-500/50 shadow-[0_0_10px_rgba(16,185,129,0.2)]': character.status === 'active',
                'bg-amber-950/60 text-amber-300 border-amber-500/50': character.status === 'injured',
                'bg-purple-950/60 text-purple-300 border-purple-500/50': character.status === 'separated',
                'bg-red-950/60 text-red-400 border-red-500/50 shadow-[0_0_10px_rgba(239,68,68,0.15)]': character.status === 'deceased'
              }">
          {{ character.status === 'active' ? 'Hoạt động' : character.status === 'injured' ? 'Bị thương' : character.status === 'separated' ? 'Thất lạc' : 'Tử vong' }}
        </span>
      </div>

      <!-- General Stats Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <!-- Tactical Vitals -->
        <div class="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-2.5">
          <span class="text-[10px] font-mono uppercase text-[var(--muted)] font-bold tracking-wider block">📊 Thông Số Sinh Mệnh &amp; Hành Vi</span>
          <div class="space-y-1.5 text-xs">
            <div class="flex justify-between items-center py-0.5 border-b border-[var(--border)]/30">
              <span class="text-[var(--muted)] font-medium">Trạng thái tâm lý:</span>
              <span class="font-bold text-[var(--foreground)]">{{ character.psychologicalState || 'Tỉnh táo' }}</span>
            </div>
            <div class="flex justify-between items-center py-0.5 border-b border-[var(--border)]/30" *ngIf="character.role">
              <span class="text-[var(--muted)] font-medium">Vai trò kịch bản:</span>
              <span class="font-semibold text-sky-400">{{ character.role }}</span>
            </div>
            <div class="flex justify-between items-center py-0.5" *ngIf="character.age">
              <span class="text-[var(--muted)] font-medium">Độ tuổi sinh học:</span>
              <span class="font-semibold text-[var(--foreground)]">{{ character.age }} tuổi</span>
            </div>
          </div>
        </div>

        <!-- Custom Relationship Meter Box -->
        <div class="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] flex flex-col justify-between">
          <!-- Squad Teammate: Loyalty & Trust -->
          <div *ngIf="character.npcType === 'squad_teammate'" class="space-y-2">
            <span class="text-[10px] font-mono uppercase text-[var(--muted)] font-bold tracking-wider block">🤝 Lòng Trung Thành &amp; Độ Tin Cậy</span>
            <div class="flex items-baseline justify-between">
              <span class="text-[11px] font-mono text-[var(--muted)]">Chỉ số Trust:</span>
              <span [class]="trustInfo().colorClass" class="font-bold text-sm">{{ character.trust }}%</span>
            </div>
            <!-- Progress Bar -->
            <div class="h-2.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/5 p-[1px] relative">
              <div class="h-full transition-all duration-700 rounded-full" [class]="trustInfo().barClass" [style.width.%]="character.trust"></div>
            </div>
            <span class="text-[10px] font-mono tracking-tight block" [class]="trustInfo().colorClass">
              ▶ {{ trustInfo().label }}
            </span>
          </div>

          <!-- Native NPC: Affection & Inter-relations -->
          <div *ngIf="character.npcType === 'native_npc'" class="space-y-2">
            <span class="text-[10px] font-mono uppercase text-[var(--muted)] font-bold tracking-wider block">🎬 Mức Độ Thiện Cảm (Phim Bản Địa)</span>
            <div class="flex items-baseline justify-between">
              <span class="text-[11px] font-mono text-[var(--muted)]">Chỉ số Affection:</span>
              <span [class]="affectionInfo().colorClass" class="font-bold text-sm">{{ character.affection }}%</span>
            </div>
            <!-- Progress Bar -->
            <div class="h-2.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/5 p-[1px] relative">
              <div class="h-full transition-all duration-700 rounded-full" [class]="affectionInfo().barClass" [style.width.%]="character.affection"></div>
            </div>
            <span class="text-[10px] font-mono tracking-tight block" [class]="affectionInfo().colorClass">
              ▶ {{ affectionInfo().label }}
            </span>
          </div>
        </div>
      </div>

      <!-- Spec Security Alert banner for Native NPCs -->
      <div *ngIf="character.npcType === 'native_npc'" class="p-3.5 bg-red-950/20 border border-red-500/20 rounded-xl text-xs space-y-1.5 shadow-sm">
        <div class="flex items-center gap-1.5 text-red-400 font-mono font-bold tracking-wider uppercase">
          <span>⚠️</span>
          <span>Quy Tắc Bảo Mật Thông Chi Tiết Chủ Thần</span>
        </div>
        <p class="text-[var(--muted)] leading-relaxed font-mono text-[10px]">
          Bảo mật tuyệt đối: Người bản địa không được phép biết về sự tồn tại của Chủ Thần, Không Gian Luân Hồi hay Điểm Thưởng. Bất kỳ hành vi nào cố tình hay vô ý tiết lộ bí mật này sẽ bị <strong class="text-red-400">Chủ Thần Xóa Sổ (Erasure) lập tức</strong>.
        </p>
      </div>

      <!-- Biography/Profile description -->
      <div class="space-y-1.5">
        <span class="text-[10px] font-mono uppercase text-[var(--muted)] font-bold tracking-wider block">📝 Tiểu Sử &amp; Bối Cảnh Thực Tế</span>
        <p class="text-xs text-[var(--foreground)] leading-relaxed bg-[var(--surface)] p-3.5 rounded-xl border border-[var(--border)] whitespace-pre-line leading-relaxed shadow-inner">
          {{ character.description || 'Chưa có thông tin ghi nhận tiểu sử chi tiết.' }}
        </p>
      </div>

      <!-- Capabilities & Inventory Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <!-- Skills -->
        <div class="space-y-2">
          <span class="text-[10px] font-mono uppercase text-[var(--muted)] font-bold tracking-wider block">⚡ Kỹ Năng &amp; Năng Lực Chuyên Môn</span>
          <div *ngIf="character.skills && character.skills.length > 0; else noSkills" class="flex flex-wrap gap-1.5">
            <span *ngFor="let sk of character.skills" class="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-sky-300 font-medium flex items-center gap-1 hover:border-sky-500/30 transition-all select-none">
              <span>⚡</span> {{ sk }}
            </span>
          </div>
          <ng-template #noSkills>
            <span class="text-xs text-[var(--muted)] italic block p-2.5 bg-[var(--surface)] border border-dashed border-[var(--border)] rounded-xl text-center">Không có kỹ năng đặc biệt</span>
          </ng-template>
        </div>

        <!-- Equipment -->
        <div class="space-y-2">
          <span class="text-[10px] font-mono uppercase text-[var(--muted)] font-bold tracking-wider block">🎒 Trang Bị &amp; Vật Phẩm Mang Theo</span>
          <div *ngIf="character.equipment && character.equipment.length > 0; else noEquip" class="flex flex-wrap gap-1.5">
            <span *ngFor="let eq of character.equipment" class="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-amber-300 font-medium flex items-center gap-1 hover:border-amber-500/30 transition-all select-none">
              <span>🎒</span> {{ eq }}
            </span>
          </div>
          <ng-template #noEquip>
            <span class="text-xs text-[var(--muted)] italic block p-2.5 bg-[var(--surface)] border border-dashed border-[var(--border)] rounded-xl text-center">Không mang trang bị đặc chủng</span>
          </ng-template>
        </div>
      </div>

      <!-- Last Action Summary -->
      <div *ngIf="character.lastActionSummary" class="p-3.5 rounded-xl bg-black/30 border border-[var(--border)] text-xs space-y-1 shadow-sm">
        <span class="text-[10px] font-mono uppercase text-emerald-400 font-bold tracking-wider block">👣 Hành Động &amp; Động Thái Gần Nhất:</span>
        <p class="text-[var(--foreground)] italic leading-relaxed">{{ character.lastActionSummary }}</p>
      </div>
    </div>

    <!-- Empty Template -->
    <ng-template #noCharacter>
      <div class="h-full min-h-[300px] flex items-center justify-center p-6 text-center text-[var(--muted)] text-sm border border-dashed border-[var(--border)] rounded-2xl bg-[var(--surface-hover)]/30">
        Chọn một nhân vật ở danh sách bên trái để xem hồ sơ chi tiết.
      </div>
    </ng-template>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }
  `]
})
export class CharacterProfile {
  npc = input<NPCModel | null>(null);

  trustInfo = computed(() => {
    const character = this.npc();
    if (!character) return { label: 'Không xác định', barClass: 'bg-slate-500', colorClass: 'text-slate-400' };
    return NPCUtil.getTrustStatus(character.trust);
  });

  affectionInfo = computed(() => {
    const character = this.npc();
    if (!character) return { label: 'Không xác định', barClass: 'bg-slate-500', colorClass: 'text-slate-400' };
    return NPCUtil.getAffectionStatus(character.affection);
  });
}
