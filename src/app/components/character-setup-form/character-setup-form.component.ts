import { Component, Input, OnInit, signal, inject, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { validateItem } from '../../core/utils/character-validation.util';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { HostApiService } from '../../core/services/host-api.service';

@Component({
  selector: 'app-character-setup-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-setup-form.component.html',
  styleUrl: './character-setup-form.component.scss',
})
export class CharacterSetupFormComponent implements OnInit {
  @Input({ required: true }) form!: FormGroup;
  @Input() isGenerating = false;
  @Input() isSubmitting = false;
  @Input() sectionTitle = 'Hồ sơ Nhân vật chính';
  @Input() sectionBadge = '';

  @Output() showPopupMessage = new EventEmitter<string>();

  private prefs = inject(HostPreferencesService);
  private api = inject(HostApiService);

  readonly itemList = signal<string[]>([]);
  readonly showAddInput = signal(false);
  readonly newItemName = signal('');
  readonly isValidatingItem = signal(false);

  onNewItemInput(event: Event) {
    const target = event.target as HTMLInputElement | null;
    this.newItemName.set(target?.value || '');
  }

  ngOnInit() {
    if (this.form) {
      // Sync basicItems control changes with itemList signal
      const initialVal = this.form.get('basicItems')?.value || '';
      const initialItems = initialVal.split(',').map((s: string) => s.trim()).filter(Boolean);
      this.itemList.set(initialItems.slice(0, 5));

      this.form.get('basicItems')?.valueChanges.subscribe((val) => {
        const items = (val || '').split(',').map((s: string) => s.trim()).filter(Boolean);
        if (JSON.stringify(items.slice(0, 5)) !== JSON.stringify(this.itemList())) {
          this.itemList.set(items.slice(0, 5));
        }
      });
    }
  }

  toggleAddInput() {
    this.showAddInput.update((v) => !v);
    this.newItemName.set('');
  }

  async confirmAddItem() {
    const name = this.newItemName().trim();
    if (!name) return;

    if (this.itemList().length >= 5) {
      this.showPopupMessage.emit('Vật dụng mang theo bên mình tối đa 5 món.');
      return;
    }

    if (this.itemList().some((it) => it.toLowerCase() === name.toLowerCase())) {
      this.showPopupMessage.emit('Vật dụng này đã có trong danh sách.');
      return;
    }

    // Client local validation
    // const localCheck = validateItem(name);
    // if (!localCheck.valid) {
    //   this.showPopupMessage.emit(`❌ ${localCheck.reason}`);
    //   return;
    // }

    // AI validation if profile API key available
    // const profile = this.prefs.getActiveProfile();
    // if (profile && profile.apiKey) {
    //   this.isValidatingItem.set(true);
    //   try {
    //     const aiCheck = await this.api.validateItemAI(name, profile);
    //     if (!aiCheck.valid) {
    //       this.showPopupMessage.emit(`❌ ${aiCheck.reason}`);
    //       return;
    //     }
    //   } catch (err) {
    //     console.warn('[CharacterSetup] AI Item validation failed, passing local check:', err);
    //   } finally {
    //     this.isValidatingItem.set(false);
    //   }
    // }

    const updated = [...this.itemList(), name];
    this.itemList.set(updated);
    this.form.get('basicItems')?.setValue(updated.join(', '));
    this.showAddInput.set(false);
    this.newItemName.set('');
  }

  removeItem(index: number) {
    const updated = this.itemList().filter((_, i) => i !== index);
    this.itemList.set(updated);
    this.form.get('basicItems')?.setValue(updated.join(', '));
  }
}
