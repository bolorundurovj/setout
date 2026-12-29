import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import type { ProjectRead } from '@setout/api-client';
import { AdvancesComponent } from '../agreements/advances.component';
import { AgreementService } from '../agreements/agreement.service';
import { AgreementsComponent } from '../agreements/agreements.component';
import { DeliveriesComponent } from '../deliveries/deliveries.component';
import { DeliveryService } from '../deliveries/delivery.service';
import { ToggleComponent } from '../ui/toggle.component';

export type CommitmentFilter = 'all' | 'agreements' | 'advances' | 'deliveries';

interface FilterChip {
  readonly key: CommitmentFilter;
  readonly label: string;
  readonly count: number;
}

@Component({
  selector: 'app-commitments',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgreementsComponent, AdvancesComponent, DeliveriesComponent, ToggleComponent],
  template: `
    <div class="filters">
      <div class="chips" role="group" aria-label="Show commitments">
        @for (chip of chips(); track chip.key) {
          <button
            type="button"
            class="chip solid"
            [attr.aria-pressed]="filter() === chip.key"
            (click)="filter.set(chip.key)"
          >
            {{ chip.label }} <span class="count">{{ chip.count }}</span>
          </button>
        }
      </div>
      <app-toggle [checked]="includeArchived()" (toggled)="includeArchived.set($event)">
        Show Archived
      </app-toggle>
    </div>

    <app-agreements
      [class.gone]="!shows('agreements')"
      [project]="project()"
      [includeArchived]="includeArchived()"
      role="region"
      aria-labelledby="commitments-agreements"
    />
    <div class="pair">
      <app-advances
        [class.gone]="!shows('advances')"
        [project]="project()"
        [includeArchived]="includeArchived()"
        role="region"
        aria-labelledby="commitments-advances"
      />
      <app-deliveries
        [class.gone]="!shows('deliveries')"
        [project]="project()"
        [includeArchived]="includeArchived()"
        role="region"
        aria-labelledby="commitments-deliveries"
      />
    </div>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: 22px;
      }

      .filters {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }

      .chip.solid[aria-pressed='true'] {
        background: var(--ink);
        border-color: var(--ink);
        color: var(--surface);
      }

      .chip .count {
        opacity: 1;
      }

      .pair {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: 22px 24px;

        > * {
          flex: 1 1 420px;
        }
      }

      .gone {
        display: none;
      }
    `,
  ],
})
export class CommitmentsComponent {
  readonly project = input.required<ProjectRead>();

  private readonly agreements = inject(AgreementService);
  private readonly deliveries = inject(DeliveryService);

  readonly filter = signal<CommitmentFilter>('all');
  readonly includeArchived = signal(false);

  readonly chips = computed<FilterChip[]>(() => {
    const agreements = this.agreements.agreementTotal();
    const advances = this.agreements.balancesTotal();
    const deliveries = this.deliveries.outstanding(this.project().id).total;
    return [
      { key: 'all', label: 'All', count: agreements + advances + deliveries },
      { key: 'agreements', label: 'Agreements', count: agreements },
      { key: 'advances', label: 'Advances', count: advances },
      { key: 'deliveries', label: 'Deliveries', count: deliveries },
    ];
  });

  shows(section: Exclude<CommitmentFilter, 'all'>): boolean {
    return this.filter() === 'all' || this.filter() === section;
  }
}
