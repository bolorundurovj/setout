import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { LandRead } from '@setout/api-client';
import { debounce } from '../ui/debounce';
import { IconComponent } from '../ui/icon.component';
import { PaginationComponent } from '../ui/pagination.component';
import { PAGE_SIZE } from '../ui/paging';
import { ToggleComponent } from '../ui/toggle.component';
import { TopbarComponent } from '../ui/topbar.component';
import { LandService } from './land.service';
import {
  compactValuationLabel,
  fullAddressLabel,
  kindName,
  locationLabel,
  statedAreaLabel,
} from './land-labels';
import { THUMB_HEIGHT, THUMB_WIDTH, landThumb, type LandThumb } from './land-thumb';

@Component({
  selector: 'app-lands',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, PaginationComponent, RouterLink, ToggleComponent, TopbarComponent],
  templateUrl: './lands.component.html',
  styleUrl: './lands.component.scss',
})
export class LandsComponent {
  readonly lands = inject(LandService);

  readonly pageSize = PAGE_SIZE;
  readonly notSet = '—';
  readonly keyDocumentsNote =
    'Key documents are the Certificate of Occupancy, Survey Plan and Deed. Other documents can be stored but are not required.';
  readonly viewBox = `0 0 ${THUMB_WIDTH} ${THUMB_HEIGHT}`;

  readonly search = signal('');
  readonly includeArchived = signal(false);
  private readonly debouncedSearch = debounce<string>(
    (text) => void this.lands.load(text, this.includeArchived()),
  );

  constructor() {
    void this.lands.load();
    inject(DestroyRef).onDestroy(() => this.debouncedSearch.cancel());
  }

  value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  onSearch(event: Event): void {
    this.search.set(this.value(event));
    this.debouncedSearch.call(this.search());
  }

  async setIncludeArchived(on: boolean): Promise<void> {
    this.debouncedSearch.cancel();
    this.includeArchived.set(on);
    await this.lands.load(this.search(), on);
  }

  async goTo(page: number): Promise<void> {
    await this.lands.goTo(page);
  }

  thumb(land: LandRead): LandThumb | null {
    const pin =
      land.latitude !== null && land.longitude !== null
        ? { lat: Number(land.latitude), lon: Number(land.longitude) }
        : null;
    return landThumb(land.boundary, pin);
  }

  location(land: LandRead): string {
    return fullAddressLabel(land) || locationLabel(land) || 'No address';
  }

  valuation(land: LandRead): string {
    return compactValuationLabel(land) || this.notSet;
  }

  statedArea(land: LandRead): string {
    return statedAreaLabel(land) || this.notSet;
  }

  missingCountLabel(land: LandRead): string {
    const missing = land.missing_kinds;
    if (missing.length === 1) {
      return `${kindName(missing[0])} missing`;
    }
    return `${missing.length} key documents missing`;
  }

  missingDocumentsLabel(land: LandRead): string {
    if (land.missing_kinds.length === 0) {
      return 'All present';
    }
    return `Missing: ${land.missing_kinds.map(kindName).join(', ')}`;
  }

  documentsLabel(land: LandRead): string {
    const count = land.document_count;
    return `${count} ${count === 1 ? 'document' : 'documents'}`;
  }
}
