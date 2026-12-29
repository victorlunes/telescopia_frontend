import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../shared/auth';
import { Login } from './login';

describe('Login onboarding', () => {
  it('saves the selected objective and study areas as stable identifiers', async () => {
    const saveProfile = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Auth,
          useValue: {
            user: signal({ name: 'Ana', email: 'ana@exemplo.com', profile: null }),
            saveProfile,
            ready: () => false,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const choose = (label: string) => {
      const option = [...root.querySelectorAll<HTMLLabelElement>('label.option')].find(
        (item) => item.textContent?.trim() === label,
      );
      expect(option).toBeDefined();
      option!.querySelector('input')!.click();
    };
    const submit = async () => {
      root
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await fixture.whenStable();
    };

    choose('Outro objetivo');
    await submit();
    choose('Tecnologia');
    choose('Outros');
    await submit();
    await submit();

    expect(saveProfile).toHaveBeenCalledWith({
      goal: 'outros',
      subjects: ['tecnologia', 'outros'],
    });
  });
});
