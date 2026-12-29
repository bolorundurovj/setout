import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { focusTab, tabKeyTarget, type Tab } from '../ui/tabs.component';

// Segmented Location Pin / Boundary switch. Floating sits over the map; inset sits in a card head.
@Component({
  selector: 'app-land-map-switch',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="switch" [class.floating]="floating()" role="tablist" [attr.aria-label]="label()">
      @for (tab of tabs(); track tab.value; let i = $index) {
        <button
          type="button"
          class="option"
          role="tab"
          [id]="tab.value + '-tab'"
          [attr.aria-selected]="tab.value === value()"
          [attr.aria-controls]="tab.value + '-panel'"
          [attr.tabindex]="tab.value === value() ? 0 : -1"
          (click)="valueChange.emit(tab.value)"
          (keydown)="onKey($event, i)"
        >
          {{ tab.label }}
        </button>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }

      .switch {
        display: flex;
        gap: 4px;
        padding: 4px;
        border-radius: var(--radius-control);
        background: var(--canvas);
      }

      .switch.floating {
        background: var(--surface);
        box-shadow: 0 2px 8px rgb(23 24 28 / 12%);
      }

      .option {
        height: 36px;
        padding: 0 12px;
        border: 0;
        border-radius: 99px;
        background: none;
        font: 500 13px/1 var(--font-text);
        color: var(--ink-2);
        white-space: nowrap;
        cursor: pointer;

        &:hover {
          color: var(--ink);
        }

        &[aria-selected='true'] {
          background: var(--surface);
          color: var(--ink);
          box-shadow: 0 1px 3px rgb(23 24 28 / 12%);
        }
      }

      .floating .option[aria-selected='true'] {
        background: var(--ink);
        color: var(--surface);
        box-shadow: none;
      }
    `,
  ],
})
export class LandMapSwitchComponent {
  readonly tabs = input<Tab[]>([]);
  readonly value = input('');
  readonly label = input('Location Pin or Boundary');
  readonly floating = input(false);

  readonly valueChange = output<string>();

  onKey(event: KeyboardEvent, index: number): void {
    const tabs = this.tabs();
    const to = tabKeyTarget(event.key, index, tabs.length);
    if (to < 0) {
      return;
    }
    event.preventDefault();
    this.valueChange.emit(tabs[to].value);
    focusTab(event, to);
  }
}
