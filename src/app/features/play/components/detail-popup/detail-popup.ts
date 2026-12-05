import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule, Sword, Brain, Eye, Activity, Users, Shield, Zap, Settings, BookOpen, Heart, MessageSquare, Target, X, Layers, GitFork, Sparkles, ChevronRight } from 'lucide-angular';

export interface SkillBadge {
  label: string;
  color: string;
  icon: any;
}

@Component({
  selector: 'app-detail-popup',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detail-popup.html'
})
export class DetailPopupComponent {
  entry = input<any>(null);
  type = input<'item' | 'skill' | 'status' | 'specialty'>('item');
  icon = input<string>('📦');
  categoryLabel = input<string>('');

  close = output<void>();

  readonly Sword = Sword;
  readonly Brain = Brain;
  readonly Eye = Eye;
  readonly Activity = Activity;
  readonly Users = Users;
  readonly Shield = Shield;
  readonly Zap = Zap;
  readonly Settings = Settings;
  readonly BookOpen = BookOpen;
  readonly Heart = Heart;
  readonly MessageSquare = MessageSquare;
  readonly Target = Target;
  readonly X = X;
  readonly Layers = Layers;
  readonly GitFork = GitFork;
  readonly Sparkles = Sparkles;
  readonly ChevronRight = ChevronRight;

  badges = computed<SkillBadge[]>(() => {
    const s = this.entry();
    if (!s) return [];

    const badges: SkillBadge[] = [];
    const text = (s.description || '').toLowerCase() + (s.name || '').toLowerCase() + (s.category || '').toLowerCase() + (s.severity || '').toLowerCase();
    const tags = Array.isArray(s.tags) ? s.tags.map((t: string) => t.toLowerCase()) : [];

    if (text.includes('chiến đấu') || text.includes('vũ khí') || text.includes('bắn') || text.includes('martial') || text.includes('combat') || tags.includes('martial')) {
      badges.push({ label: 'Combat', color: 'bg-rose-500/10 text-rose-400 border-rose-500/20', icon: Sword });
    }
    if (text.includes('kỹ thuật') || text.includes('logic') || text.includes('phân tích') || text.includes('technical') || text.includes('cognitive') || tags.includes('technical') || tags.includes('cognitive') || text.includes('tinh thần') || text.includes('ý thức')) {
      badges.push({ label: 'Mental / Logic', color: 'bg-sky-500/10 text-sky-400 border-sky-500/20', icon: Brain });
    }
    if (text.includes('quan sát') || text.includes('thính giác') || text.includes('nhạy bén') || text.includes('sensory') || text.includes('perceptual') || tags.includes('sensory')) {
      badges.push({ label: 'Sensory', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', icon: Eye });
    }
    if (text.includes('thể chất') || text.includes('sức bền') || text.includes('chạy') || text.includes('physical') || text.includes('motor') || tags.includes('physical') || text.includes('cơ thể') || text.includes('khỏe')) {
      badges.push({ label: 'Physical', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20', icon: Activity });
    }
    if (text.includes('thuyết phục') || text.includes('lãnh đạo') || text.includes('xã hội') || text.includes('social') || text.includes('behavioral') || tags.includes('social')) {
      badges.push({ label: 'Social', color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20', icon: Users });
    }
    if (text.includes('phòng thủ') || text.includes('bảo vệ') || text.includes('giáp') || text.includes('huyết thống') || text.includes('gene') || text.includes('foundation')) {
      badges.push({ label: 'Defense / Gene', color: 'bg-purple-500/10 text-purple-400 border-purple-500/20', icon: Shield });
    }

    return badges;
  });

  formatDurability(durability: any): string {
    if (durability === undefined || durability === null) return '';
    if (typeof durability === 'number') return `${durability}%`;
    if (typeof durability === 'object') {
      const cur = durability.current ?? 100;
      const max = durability.max ?? 100;
      return `${cur}/${max}`;
    }
    return String(durability);
  }
}
