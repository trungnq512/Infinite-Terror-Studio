import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule, Sword, Brain, Eye, Activity, Users, Shield, Zap, Settings, BookOpen, Heart, MessageSquare, Target } from 'lucide-angular';

export interface SkillBadge {
  label: string;
  color: string;
  icon: any;
}

@Component({
  selector: 'app-skill-card',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './skill-card.html',
  host: {
    class: 'block h-full'
  }
})
export class SkillCardComponent {
  skill = input<any>(null);
  cardClick = output<any>();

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

  badges = computed<SkillBadge[]>(() => {
    const s = this.skill();
    if (!s) return [];

    const badges: SkillBadge[] = [];
    const text = (s.description || '').toLowerCase() + (s.name || '').toLowerCase() + (s.category || '').toLowerCase();
    const tags = Array.isArray(s.tags) ? s.tags.map((t: string) => t.toLowerCase()) : [];

    // Combat / Martial
    if (text.includes('chiến đấu') || text.includes('vũ khí') || text.includes('bắn') || text.includes('martial') || text.includes('combat') || tags.includes('martial')) {
      badges.push({ label: 'Combat', color: 'bg-rose-500/10 text-rose-400 border-rose-500/20', icon: Sword });
    }

    // Logic / Technical / Cognitive
    if (text.includes('kỹ thuật') || text.includes('logic') || text.includes('phân tích') || text.includes('technical') || text.includes('cognitive') || tags.includes('technical') || tags.includes('cognitive')) {
      badges.push({ label: 'Logic', color: 'bg-sky-500/10 text-sky-400 border-sky-500/20', icon: Brain });
    }

    // Sensory / Perceptual
    if (text.includes('quan sát') || text.includes('thính giác') || text.includes('nhạy bén') || text.includes('sensory') || text.includes('perceptual') || tags.includes('sensory')) {
      badges.push({ label: 'Sensory', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', icon: Eye });
    }

    // Physical / Motor
    if (text.includes('thể chất') || text.includes('sức bền') || text.includes('chạy') || text.includes('physical') || text.includes('motor') || tags.includes('physical')) {
      badges.push({ label: 'Physical', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20', icon: Activity });
    }

    // Social / Behavioral
    if (text.includes('thuyết phục') || text.includes('lãnh đạo') || text.includes('xã hội') || text.includes('social') || text.includes('behavioral') || tags.includes('social')) {
      badges.push({ label: 'Social', color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20', icon: Users });
    }

    return badges.slice(0, 3); // Max 3 badges
  });
}
