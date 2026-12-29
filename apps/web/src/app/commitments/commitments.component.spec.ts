import { Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ProjectRead } from '@setout/api-client';
import { AdvancesComponent } from '../agreements/advances.component';
import { AgreementService } from '../agreements/agreement.service';
import { AgreementsComponent } from '../agreements/agreements.component';
import { DeliveriesComponent } from '../deliveries/deliveries.component';
import { DeliveryService } from '../deliveries/delivery.service';
import { CommitmentsComponent } from './commitments.component';

@Component({ selector: 'app-agreements', template: '' })
class AgreementsStub {
  readonly project = input<ProjectRead>();
  readonly includeArchived = input(false);
}

@Component({ selector: 'app-advances', template: '' })
class AdvancesStub {
  readonly project = input<ProjectRead>();
  readonly includeArchived = input(false);
}

@Component({ selector: 'app-deliveries', template: '' })
class DeliveriesStub {
  readonly project = input<ProjectRead>();
  readonly includeArchived = input(false);
}

const project = { id: 'p1', name: 'Jacaranda Close, Ewuru' } as ProjectRead;

describe('CommitmentsComponent', () => {
  function render() {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [CommitmentsComponent],
      providers: [
        {
          provide: AgreementService,
          useValue: { agreementTotal: () => 1, balancesTotal: () => 2 },
        },
        { provide: DeliveryService, useValue: { outstanding: () => ({ total: 3 }) } },
      ],
    });
    TestBed.overrideComponent(CommitmentsComponent, {
      remove: { imports: [AgreementsComponent, AdvancesComponent, DeliveriesComponent] },
      add: { imports: [AgreementsStub, AdvancesStub, DeliveriesStub] },
    });
    const fixture = TestBed.createComponent(CommitmentsComponent);
    fixture.componentRef.setInput('project', project);
    fixture.detectChanges();
    return fixture;
  }

  it('counts each kind of commitment on its chip and totals them on All', () => {
    const fixture = render();
    const chips = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.chip'),
    ).map((chip) => chip.textContent?.replace(/\s+/g, ' ').trim());
    expect(chips).toEqual(['All 6', 'Agreements 1', 'Advances 2', 'Deliveries 3']);
  });

  it('shows only the chosen section and passes Show Archived down', () => {
    const fixture = render();
    const host = fixture.nativeElement as HTMLElement;
    host.querySelectorAll<HTMLButtonElement>('.chip')[3].click();
    host.querySelector<HTMLButtonElement>('[role="switch"]')!.click();
    fixture.detectChanges();

    expect(host.querySelector('app-agreements')!.classList).toContain('gone');
    expect(host.querySelector('app-advances')!.classList).toContain('gone');
    expect(host.querySelector('app-deliveries')!.classList).not.toContain('gone');
    expect(fixture.componentInstance.includeArchived()).toBe(true);
  });
});
