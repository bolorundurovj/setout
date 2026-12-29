import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ProjectRead } from '@setout/api-client';
import { ExpenseService } from '../expenses/expense.service';
import type { RequestStatus } from '../ui/request-status';
import { ProjectSummaryComponent } from './project-summary.component';

const project: ProjectRead = {
  id: 'p1',
  name: 'Jacaranda Close, Ewuru',
  currency_code: 'NGN',
  currency_exponent: 2,
  land_id: null,
  land_name: null,
  status: 'active',
  notes: null,
  budgeted_amount: 0,
  spent_amount: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  archived_at: null,
};

const summary = (budgeted: number, spent: number, uncategorised = 0, projectId = 'p1') => ({
  project_id: projectId,
  budgeted_amount: budgeted,
  spent_amount: spent,
  uncategorised_amount: uncategorised,
  uncategorised_count: uncategorised ? 1 : 0,
  archived_count: 0,
  variance_percent: null,
});

describe('ProjectSummaryComponent', () => {
  let fixture: ComponentFixture<ProjectSummaryComponent>;
  const status = signal<RequestStatus>('ready');

  function render(value: ReturnType<typeof summary> | null) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [ProjectSummaryComponent],
      providers: [
        provideRouter([]),
        { provide: ExpenseService, useValue: { summary: () => value, status } },
      ],
    });
    fixture = TestBed.createComponent(ProjectSummaryComponent);
    fixture.componentRef.setInput('project', project);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  afterEach(() => status.set('ready'));

  it('shows Over Budget in danger colours with the over segment on the meter', () => {
    const c = render(summary(215_000_000, 232_630_000, 6_100_000));
    expect(c.isOverBudget()).toBe(true);
    expect(text()).toContain('Over Budget');
    expect(text()).toContain('₦176,300');
    expect(text()).toContain('₦61,000');
    expect(text()).toContain('108.2% of budget used');
    expect(fixture.nativeElement.querySelector('.figure.over')).toBeTruthy();
    expect(c.bar().over).toBeGreaterThan(0);
  });

  it('shows what is left when under budget', () => {
    const c = render(summary(1_000_000, 250_000));
    expect(c.varianceLabel()).toBe('Left');
    expect(c.varianceAmount()).toBe(750_000);
    expect(text()).toContain('25% of budget used');
    expect(fixture.nativeElement.querySelector('.figure.over')).toBeNull();
  });

  it('invites a budget when none is set', () => {
    const c = render(summary(0, 50_000));
    expect(c.varianceAmount()).toBeNull();
    expect(text()).toContain('No budget set yet.');
    const link = fixture.nativeElement.querySelector('a.link') as HTMLAnchorElement;
    expect(link.textContent?.trim()).toBe('Set a Budget');
    expect(link.getAttribute('href')).toBe('/projects/p1/budget');
  });

  it('waits for the summary of this project', () => {
    render(summary(1000, 500, 0, 'other'));
    expect(text()).toContain('Loading the budget summary');
  });

  it('reports a summary that failed to load', () => {
    status.set('error');
    render(null);
    expect(text()).toContain('Could not load the budget summary.');
  });
});
