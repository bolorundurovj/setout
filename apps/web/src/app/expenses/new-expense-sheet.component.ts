import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DrawerComponent } from '../ui/drawer.component';
import { AddExpenseComponent } from './add-expense.component';
import { NewExpenseService } from './new-expense.service';

/** New Expense opened outside a project: the same form, with the project picked in it. */
@Component({
  selector: 'app-new-expense-sheet',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AddExpenseComponent, DrawerComponent],
  template: `
    <app-drawer
      [open]="sheet.pickerOpen()"
      title="New Expense"
      subtitle="Pick the project it belongs to"
      (closeRequested)="sheet.close()"
    >
      @if (sheet.pickerOpen()) {
        <app-add-expense [chooseProject]="true" (closed)="sheet.close()" />
      }
    </app-drawer>
  `,
})
export class NewExpenseSheetComponent {
  readonly sheet = inject(NewExpenseService);
}
