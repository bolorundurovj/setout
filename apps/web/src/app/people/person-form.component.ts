import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '../toast.service';
import { PersonService } from './person.service';

@Component({
  selector: 'app-person-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './person-form.component.html',
  styleUrl: './person-form.component.scss',
})
export class PersonFormComponent {
  readonly personService = inject(PersonService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly pageTitle = inject(Title);

  readonly id = input('');

  readonly loading = signal(false);
  readonly name = signal('');
  readonly role = signal('');
  readonly phone = signal('');
  readonly notes = signal('');
  readonly nameTouched = signal(false);
  readonly submitted = signal(false);
  readonly nameError = computed(() =>
    (this.nameTouched() || this.submitted()) && this.name().trim().length === 0
      ? 'Enter a name.'
      : '',
  );

  constructor() {
    effect(() => {
      this.id();
      void this.load();
    });
    effect(() => {
      const name = this.name();
      if (this.isEdit() && name) {
        this.pageTitle.setTitle(`Edit ${name} · Setout`);
      }
    });
  }

  async load(): Promise<void> {
    if (!this.isEdit()) {
      return;
    }
    this.loading.set(true);
    const person = await this.personService.get(this.id());
    if (person) {
      this.name.set(person.name);
      this.role.set(person.role ?? '');
      this.phone.set(person.phone ?? '');
      this.notes.set(person.notes ?? '');
    }
    this.loading.set(false);
  }

  isEdit(): boolean {
    return this.id().length > 0;
  }

  title(): string {
    return this.isEdit() ? 'Edit Person' : 'New Person';
  }

  inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  isValid(): boolean {
    return this.name().trim().length > 0;
  }

  cancel(): void {
    void this.router.navigate(this.isEdit() ? ['/people', this.id()] : ['/people']);
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    if (!this.isValid()) {
      return;
    }
    const body = {
      name: this.name().trim(),
      role: this.role().trim() || null,
      phone: this.phone().trim() || null,
      notes: this.notes().trim() || null,
    };
    const saved = this.isEdit()
      ? await this.personService.edit(this.id(), body)
      : await this.personService.add(body);

    if (saved) {
      this.toast.show(this.isEdit() ? 'Person saved.' : `${saved.name} added.`);
      void this.router.navigate(['/people', saved.id]);
    } else {
      this.toast.show(this.personService.error() ?? 'Could not save the person.', 'error');
    }
  }
}
