import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class VoiceNarrationService {
  static readonly SPEEDS = [0.5, 0.75, 1, 1.5, 2, 3, 6] as const;
  readonly SPEEDS = VoiceNarrationService.SPEEDS;

  readonly isSpeaking = signal<boolean>(false);
  readonly isPaused = signal<boolean>(false);
  readonly currentNarrativeId = signal<string | null>(null);
  readonly isSupported = signal<boolean>(typeof window !== 'undefined' && 'speechSynthesis' in window);
  readonly speechRate = signal<number>(1.0);
  
  private synth: SpeechSynthesis | null = null;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private currentText: string | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      const savedRate = localStorage.getItem('infinite_terror_speech_rate');
      if (savedRate) {
        const parsed = parseFloat(savedRate);
        if (!isNaN(parsed) && parsed >= 0.5 && parsed <= 6.0) {
          this.speechRate.set(parsed);
        }
      }
    }
  }

  /**
   * Set speech rate and persist
   */
  setSpeechRate(rate: number): void {
    const clamped = Math.max(0.5, Math.min(6.0, Math.round(rate * 100) / 100));
    this.speechRate.set(clamped);
    if (typeof window !== 'undefined') {
      localStorage.setItem('infinite_terror_speech_rate', clamped.toString());
    }
  }

  /**
   * Quick cycle through speeds: 0.5 -> 0.75 -> 1 -> 1.5 -> 2 -> 3 -> 6
   */
  cycleRate(): void {
    const current = this.speechRate();
    let next: number = VoiceNarrationService.SPEEDS[0];
    for (let i = 0; i < VoiceNarrationService.SPEEDS.length; i++) {
      if (VoiceNarrationService.SPEEDS[i] > current + 0.05) {
        next = VoiceNarrationService.SPEEDS[i];
        break;
      }
    }
    this.setSpeechRate(next);
  }

  /**
   * Increase speed to next preset in [0.5, 0.75, 1, 1.5, 2, 3, 6]
   */
  increaseRate(): void {
    const current = this.speechRate();
    for (let i = 0; i < VoiceNarrationService.SPEEDS.length; i++) {
      if (VoiceNarrationService.SPEEDS[i] > current + 0.05) {
        this.setSpeechRate(VoiceNarrationService.SPEEDS[i]);
        return;
      }
    }
    this.setSpeechRate(VoiceNarrationService.SPEEDS[VoiceNarrationService.SPEEDS.length - 1]);
  }

  /**
   * Decrease speed to previous preset in [0.5, 0.75, 1, 1.5, 2, 3, 6]
   */
  decreaseRate(): void {
    const current = this.speechRate();
    for (let i = VoiceNarrationService.SPEEDS.length - 1; i >= 0; i--) {
      if (VoiceNarrationService.SPEEDS[i] < current - 0.05) {
        this.setSpeechRate(VoiceNarrationService.SPEEDS[i]);
        return;
      }
    }
    this.setSpeechRate(VoiceNarrationService.SPEEDS[0]);
  }

  /**
   * Speak narrative text in Vietnamese or fallback voice
   */
  speak(text: string, id: string): void {
    if (!this.synth) return;

    // If already speaking this item, toggle pause/resume
    if (this.currentNarrativeId() === id) {
      if (this.synth.speaking) {
        if (this.synth.paused) {
          this.synth.resume();
          this.isPaused.set(false);
          this.isSpeaking.set(true);
        } else {
          this.synth.pause();
          this.isPaused.set(true);
        }
        return;
      }
    }

    // Stop any ongoing speech
    this.stop();

    const cleanText = this.cleanTextForSpeech(text);
    if (!cleanText) return;

    this.currentText = text;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = this.speechRate();
    utterance.pitch = 0.95;

    // Try finding Vietnamese voice, or fallback
    const voices = this.synth.getVoices();
    const viVoice = voices.find(v => v.lang.startsWith('vi') || v.lang.includes('VIE'));
    if (viVoice) {
      utterance.voice = viVoice;
      utterance.lang = viVoice.lang;
    } else {
      utterance.lang = 'vi-VN';
    }

    utterance.onstart = () => {
      this.isSpeaking.set(true);
      this.isPaused.set(false);
      this.currentNarrativeId.set(id);
    };

    utterance.onend = () => {
      this.isSpeaking.set(false);
      this.isPaused.set(false);
      this.currentNarrativeId.set(null);
      this.currentUtterance = null;
    };

    utterance.onerror = (e) => {
      // Ignore canceled error if intentional
      this.isSpeaking.set(false);
      this.isPaused.set(false);
      this.currentNarrativeId.set(null);
      this.currentUtterance = null;
    };

    this.currentUtterance = utterance;
    this.synth.speak(utterance);
  }

  stop(): void {
    if (!this.synth) return;
    try {
      this.synth.cancel();
    } catch {
      // ignore
    }
    this.isSpeaking.set(false);
    this.isPaused.set(false);
    this.currentNarrativeId.set(null);
    this.currentUtterance = null;
  }

  private cleanTextForSpeech(text: string): string {
    if (!text) return '';
    return text
      .replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]/g, '') // remove timestamps
      .replace(/\[Thông báo Chủ Thần:[^\]]+\]/g, '') // remove bracketed system notices
      .replace(/\[Nhiệm vụ[^\]]+\]/g, '')
      .replace(/[#*`_~]/g, '') // remove markdown symbols
      .replace(/\s+/g, ' ')
      .trim();
  }
}
