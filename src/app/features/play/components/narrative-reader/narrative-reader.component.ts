import { Component, ChangeDetectionStrategy, input, output, inject, ElementRef, ViewChild, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VoiceNarrationService } from '../../../../core/services/voice-narration.service';
import { SkeletonLoaderComponent } from '../../../../components/skeleton-loader/skeleton-loader';

@Component({
  selector: 'app-narrative-reader',
  imports: [CommonModule, FormsModule, SkeletonLoaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './narrative-reader.component.html',
  styleUrl: './narrative-reader.component.scss'
})
export class NarrativeReaderComponent {
  @ViewChild('scrollContainer') scrollContainer?: ElementRef<HTMLDivElement>;

  voiceService = inject(VoiceNarrationService);

  parsedNarratives = input<any[]>([]);
  currentPage = input<number>(1);
  totalPages = input<number>(1);
  isSubmitting = input<boolean>(false);
  
  editingNarrativeIndex = input<number | null>(null);
  editingNarrativeEventSeq = input<number | null>(null);
  editingNarrativeMode = input<'json' | 'form'>('json');
  editingPlayerAction = input<string>('');
  editingNarrativeText = input<string>('');
  editingNarrativeJson = input<string>('');
  editingJsonError = input<string | null>(null);
  narrativeJsonPlaceholder = input<string>('');
  isDevMode = input<boolean>(false);
  formatMarkdown = input<(text: string) => string>((text) => text);

  toggleVoiceNarration = output<{ text: string; narrativeId: string }>();
  startEditNarrative = output<number>();
  cancelEditNarrative = output<void>();
  saveEditNarrative = output<void>();
  setEditingMode = output<'json' | 'form'>();
  formatNarrativeJson = output<void>();
  openCodexEntry = output<any>();

  editingPlayerActionChange = output<string>();
  editingNarrativeTextChange = output<string>();
  editingNarrativeJsonChange = output<string>();

  constructor() {
    effect(() => {
      const list = this.parsedNarratives();
      const curPage = this.currentPage();
      const totalP = this.totalPages();
      if (list && list.length > 0) {
        // Scroll to bottom when on the last page, otherwise scroll to top
        if (curPage >= totalP) {
          setTimeout(() => this.scrollToBottom(), 60);
        } else {
          setTimeout(() => this.scrollToTop(), 60);
        }
      }
    });
  }

  scrollToBottom(smooth: boolean = true) {
    if (this.scrollContainer?.nativeElement) {
      const el = this.scrollContainer.nativeElement;
      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto'
      });
    }
  }

  scrollToTop(smooth: boolean = true) {
    if (this.scrollContainer?.nativeElement) {
      const el = this.scrollContainer.nativeElement;
      el.scrollTo({
        top: 0,
        behavior: smooth ? 'smooth' : 'auto'
      });
    }
  }

  onToggleVoiceNarration(text: string, narrativeId: string) {
    this.toggleVoiceNarration.emit({ text, narrativeId });
  }

  trackByEventSeq(_index: number, item: any): any {
    return item?.eventSeq ?? item?.id ?? _index;
  }

  trackByTokenIndex(index: number, _part: any): any {
    return index;
  }
}

