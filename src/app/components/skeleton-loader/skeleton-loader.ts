import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-skeleton-loader',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- 1. TIMELINE SKELETON -->
    @if (type === 'timeline') {
      <div class="p-4 rounded-2xl bg-black/40 border border-emerald-500/15 shadow-[0_0_15px_rgba(16,185,129,0.03)] space-y-4 animate-pulse font-sans">
        <!-- Seq & Action Header -->
        <div class="flex items-center justify-between pb-3 border-b border-zinc-800/60">
          <div class="flex items-center gap-3">
            <div class="h-6 w-16 bg-emerald-950/70 border border-emerald-500/20 rounded-md"></div>
            <div class="h-4 w-40 bg-zinc-800 rounded-md"></div>
          </div>
          <div class="h-5 w-20 bg-zinc-800 rounded-md"></div>
        </div>

        <!-- System Prompt Box -->
        <div class="p-3.5 bg-black/60 border-l-2 border-emerald-500/40 rounded-r-xl space-y-2">
          <div class="flex items-center gap-2 mb-1.5">
            <div class="h-3 w-3 bg-emerald-500/40 rounded-full animate-ping"></div>
            <div class="h-4 w-28 bg-emerald-950/60 border border-emerald-500/20 rounded"></div>
          </div>
          <div class="h-3 w-5/6 bg-zinc-900 rounded"></div>
          <div class="h-3 w-3/4 bg-zinc-900 rounded"></div>
        </div>

        <!-- Narrative Prose Block -->
        <div class="space-y-3 pt-2">
          <div class="h-4 w-full bg-zinc-800 rounded"></div>
          <div class="h-4 w-11/12 bg-zinc-800 rounded"></div>
          <div class="h-4 w-5/6 bg-zinc-800/80 rounded"></div>
          <div class="h-4 w-full bg-zinc-800/70 rounded"></div>
          <div class="h-4 w-2/3 bg-zinc-800/60 rounded"></div>
        </div>

        <!-- Footer Separator / Dots -->
        <div class="flex justify-center gap-1.5 pt-2">
          <div class="h-1.5 w-1.5 bg-emerald-500/30 rounded-full"></div>
          <div class="h-1.5 w-1.5 bg-emerald-500/40 rounded-full animate-bounce"></div>
          <div class="h-1.5 w-1.5 bg-emerald-500/30 rounded-full"></div>
        </div>
      </div>
    }

    <!-- 2. METADATA SKELETON -->
    @if (type === 'metadata') {
      <div class="p-4 rounded-2xl bg-black/40 border border-emerald-500/15 shadow-[0_0_15px_rgba(16,185,129,0.03)] space-y-4 animate-pulse font-sans">
        <!-- Box Title -->
        <div class="flex items-center justify-between pb-2.5 border-b border-zinc-800/60">
          <div class="flex items-center gap-2">
            <div class="h-4 w-4 bg-emerald-500/30 rounded"></div>
            <div class="h-4 w-28 bg-zinc-800 rounded"></div>
          </div>
          <div class="h-3 w-10 bg-zinc-900 rounded"></div>
        </div>

        <!-- Stats Attributes List -->
        <div class="space-y-3">
          <!-- Row 1 -->
          <div class="flex items-center justify-between">
            <div class="h-3.5 w-24 bg-zinc-800 rounded"></div>
            <div class="flex items-center gap-2">
              <div class="h-3 w-8 bg-zinc-900 rounded"></div>
              <div class="h-4 w-12 bg-emerald-950/50 border border-emerald-500/20 rounded"></div>
            </div>
          </div>
          <!-- Row 2 -->
          <div class="flex items-center justify-between">
            <div class="h-3.5 w-20 bg-zinc-800 rounded"></div>
            <div class="flex items-center gap-2">
              <div class="h-3 w-8 bg-zinc-900 rounded"></div>
              <div class="h-4 w-12 bg-emerald-950/50 border border-emerald-500/20 rounded"></div>
            </div>
          </div>
          <!-- Row 3 -->
          <div class="flex items-center justify-between">
            <div class="h-3.5 w-28 bg-zinc-800 rounded"></div>
            <div class="flex items-center gap-2">
              <div class="h-3 w-8 bg-zinc-900 rounded"></div>
              <div class="h-4 w-12 bg-emerald-950/50 border border-emerald-500/20 rounded"></div>
            </div>
          </div>
        </div>

        <!-- Stamina Progress bar block -->
        <div class="space-y-2 pt-2 border-t border-zinc-800/40">
          <div class="flex items-center justify-between">
            <div class="h-3 w-16 bg-zinc-800 rounded"></div>
            <div class="h-3 w-10 bg-zinc-900 rounded"></div>
          </div>
          <div class="h-2 w-full bg-zinc-900 rounded-full overflow-hidden">
            <div class="h-full w-2/3 bg-emerald-500/30 rounded-full animate-[shimmer_2s_infinite]"></div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    @keyframes shimmer {
      0% { transform: translateX(-100%); }
      100% { transform: translateX(150%); }
    }
  `]
})
export class SkeletonLoaderComponent {
  @Input() type: 'timeline' | 'metadata' = 'timeline';
}
