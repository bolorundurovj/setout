import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import type { ItemRead } from '@setout/api-client';
import { ToastService } from '../toast.service';
import { ItemService } from './item.service';

// The New Item and Edit Item form; the list and detail pages show it in place of their content.
@Component({
  selector: 'app-item-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './item-form.component.html',
  styleUrl: './item-form.component.scss',
})
export class ItemFormComponent {
  readonly items = inject(ItemService);
  private readonly toast = inject(ToastService);

  readonly item = input<ItemRead | null>(null);
  readonly saved = output<ItemRead>();
  readonly cancelled = output<void>();

  readonly name = signal('');
  readonly unit = signal('');
  readonly notes = signal('');
  readonly nameTouched = signal(false);
  readonly submitted = signal(false);
  readonly nameError = computed(() =>
    (this.nameTouched() || this.submitted()) && !this.isValid() ? 'Enter a name.' : '',
  );

  constructor() {
    effect(() => {
      const item = this.item();
      untracked(() => {
        this.name.set(item?.name ?? '');
        this.unit.set(item?.unit ?? '');
        this.notes.set(item?.notes ?? '');
      });
    });
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  isValid(): boolean {
    return this.name().trim().length > 0;
  }

  cancel(): void {
    this.cancelled.emit();
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    if (!this.isValid()) {
      return;
    }
    const body = {
      name: this.name().trim(),
      unit: this.unit().trim() || null,
      notes: this.notes().trim() || null,
    };
    const current = this.item();
    const result = current ? await this.items.update(current.id, body) : await this.items.add(body);
    if (!result) {
      this.toast.show(this.items.error() ?? 'Could not save the item.', 'error');
      return;
    }
    this.toast.show(current ? `${result.name} updated.` : `${result.name} saved.`);
    this.saved.emit(result);
  }
}
