import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { PersonCurrencyTotal, PersonRead } from '@setout/api-client';
import { formatMoney } from '../budget/money';
import { debounce } from '../ui/debounce';
import { IconComponent } from '../ui/icon.component';
import { PaginationComponent } from '../ui/pagination.component';
import { PAGE_SIZE } from '../ui/paging';
import { type CurrencyFigure, byCurrency, figureMoney } from '../vendors/record-expenses';
import { ToggleComponent } from '../ui/toggle.component';
import { TopbarComponent } from '../ui/topbar.component';
import { PersonService, type PersonProjectBalance } from './person.service';

@Component({
  selector: 'app-people',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, PaginationComponent, RouterLink, ToggleComponent, TopbarComponent],
  templateUrl: './people.component.html',
  styleUrl: './people.component.scss',
})
export class PeopleComponent {
  readonly personService = inject(PersonService);
  private readonly router = inject(Router);

  readonly notSet = '—';
  readonly pageSize = PAGE_SIZE;
  readonly balances = signal<Map<string, PersonProjectBalance[]> | null>(null);

  readonly search = signal('');
  readonly includeArchived = signal(false);
  private readonly debouncedSearch = debounce<string>(
    (text) => void this.personService.load(text, this.includeArchived()),
  );

  constructor() {
    void this.personService.load();
    void this.personService.allBalances().then((balances) => this.balances.set(balances));
    inject(DestroyRef).onDestroy(() => this.debouncedSearch.cancel());
  }

  inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  onSearch(event: Event): void {
    this.search.set(this.inputValue(event));
    this.debouncedSearch.call(this.search());
  }

  async setIncludeArchived(on: boolean): Promise<void> {
    this.debouncedSearch.cancel();
    this.includeArchived.set(on);
    await this.personService.load(this.search(), on);
  }

  async goTo(page: number): Promise<void> {
    await this.personService.goTo(page);
  }

  open(personId: string): void {
    void this.router.navigate(['/people', personId]);
  }

  newPerson(): void {
    void this.router.navigate(['/people/new']);
  }

  /** Advance still held per currency; a person owed money holds nothing. */
  heldBy(personId: string): CurrencyFigure[] {
    const rows = (this.balances()?.get(personId) ?? []).filter((row) => row.balance_amount > 0);
    return byCurrency(
      rows.map((row) => ({
        currency_code: row.currency_code,
        currency_exponent: row.currency_exponent,
        amount: row.balance_amount,
      })),
    );
  }

  subtitle(person: PersonRead): string {
    const parts: string[] = [];
    if (person.role) {
      parts.push(person.role);
    }
    const rows = this.balances()?.get(person.id) ?? [];
    const holding = rows.filter((row) => row.balance_amount > 0).map((row) => row.project_name);
    const owed = rows.filter((row) => row.balance_amount < 0).map((row) => row.project_name);
    if (holding.length > 0) {
      parts.push(`Holds an advance on ${holding.join(', ')}`);
    }
    if (owed.length > 0) {
      parts.push(`Is owed money on ${owed.join(', ')}`);
    }
    if (person.archived_at) {
      parts.push('Archived');
    }
    return parts.join(' · ');
  }

  money(figure: CurrencyFigure): string {
    return figureMoney(figure);
  }

  formatSpent(total: PersonCurrencyTotal): string {
    return formatMoney(total.spent_amount, total.currency_code, total.currency_exponent);
  }
}
