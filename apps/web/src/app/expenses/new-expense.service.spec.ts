import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NewExpenseService } from './new-expense.service';

describe('NewExpenseService', () => {
  let service: NewExpenseService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', children: [] }])],
    });
    service = TestBed.inject(NewExpenseService);
    router = TestBed.inject(Router);
  });

  it('opens the project sheet when given a project', async () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    service.open('p1');

    expect(navigate).toHaveBeenCalledWith(['/projects', 'p1', 'expenses'], {
      queryParams: { expense: 'new' },
    });
    expect(service.pickerOpen()).toBe(false);
  });

  it('uses the project in the current URL', async () => {
    await router.navigateByUrl('/projects/abc/budget');
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    service.open();

    expect(navigate).toHaveBeenCalledWith(['/projects', 'abc', 'expenses'], {
      queryParams: { expense: 'new' },
    });
  });

  it('asks for a project outside a project', async () => {
    await router.navigateByUrl('/vendors');
    const navigate = vi.spyOn(router, 'navigate');

    service.open();

    expect(navigate).not.toHaveBeenCalled();
    expect(service.pickerOpen()).toBe(true);

    service.close();
    expect(service.pickerOpen()).toBe(false);
  });
});
