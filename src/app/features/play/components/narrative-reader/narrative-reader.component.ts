import { Component, ChangeDetectionStrategy, input, output, inject, ElementRef, ViewChild, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VoiceNarrationService } from '../../../../core/services/voice-narration.service';

@Component({
  selector: 'app-narrative-reader',
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './narrative-reader.component.html',
  styleUrl: './narrative-reader.component.scss'
})
export class NarrativeReaderComponent {
  @ViewChild('scrollContainer') scrollContainer?: ElementRef<HTMLDivElement>;

  voiceService = inject(VoiceNarrationService);

  parsedNarratives = input<any[]>([]);
  editingNarrativeIndex = input<number | null>(null);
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
      if (list && list.length > 0) {
        setTimeout(() => this.scrollToBottom(), 60);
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

  onToggleVoiceNarration(text: string, narrativeId: string) {
    this.toggleVoiceNarration.emit({ text, narrativeId });
  }
}
